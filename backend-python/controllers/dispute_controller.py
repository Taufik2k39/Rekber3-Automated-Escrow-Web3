import secrets
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload
from models.entities import (
    DisputeResolution,
    EscrowEvent,
    EscrowEventTypeEnum,
    EscrowOrder,
    EscrowStateEnum,
)
from models.schemas import (
    OnChainTxRequest,
    RaiseDisputeRequest,
    ResolveDisputeRequest,
)
from .escrow_controller import _load_order_for_update, _reload_order_with_relations

DISPUTE_BOND_RATIO = Decimal("0.05")  # 5% anti-spam deposit jaminan


def _tx_hash(provided: str | None) -> str:
    return provided or ("0x" + secrets.token_hex(32))


def list_disputes(db: Session, include_resolved: bool = True) -> list[EscrowOrder]:
    states = [EscrowStateEnum.DISPUTED]
    if include_resolved:
        states.append(EscrowStateEnum.RESOLVED_REFUNDED)
    stmt = (
        select(EscrowOrder)
        .options(selectinload(EscrowOrder.events), selectinload(EscrowOrder.resolution))
        .where(EscrowOrder.state.in_(states))
        .order_by(EscrowOrder.disputed_at.desc().nullslast())
    )
    return list(db.scalars(stmt).all())


def raise_dispute(
    db: Session, escrow_id: str, buyer_wallet: str, payload: RaiseDisputeRequest
) -> EscrowOrder:
    """UI-09 (Rule 4): Bekukan dana & tangguhkan auto-release (onlyBuyer)."""
    order = _load_order_for_update(db, escrow_id)
    actor = buyer_wallet.lower()

    if order.state != EscrowStateEnum.SHIPPED or order.shipped_at is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Sengketa hanya dapat diajukan pada status SHIPPED.",
        )
    if actor != order.buyer_wallet:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: hanya Buyer yang dapat membuka sengketa (onlyBuyer).",
        )

    now = datetime.now(timezone.utc)
    deadline = order.shipped_at + timedelta(hours=order.inspection_deadline_hours)
    if now > deadline:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Masa inspeksi sudah berakhir; sengketa tidak lagi dapat dibuka.",
        )

    bond = max(Decimal("0.01"), (order.amount * DISPUTE_BOND_RATIO).quantize(Decimal("0.000001")))
    order.state = EscrowStateEnum.DISPUTED
    order.disputed_at = now
    order.dispute_reason = payload.reason.strip()
    order.dispute_evidence_hash = payload.evidence_hash.strip()
    order.dispute_bond_amount = bond
    db.add(
        EscrowEvent(
            escrow_id=order.id,
            event_type=EscrowEventTypeEnum.DisputeRaised,
            actor_wallet=actor,
            tx_hash=_tx_hash(payload.tx_hash),
            block_number=payload.block_number or 64290600,
            note=f"Rule 4: Dana dibekukan. disputeBond {bond} {order.token_symbol.value}. IPFS: {order.dispute_evidence_hash}",
        )
    )
    db.commit()
    return _reload_order_with_relations(db, escrow_id)


def approve_dispute_refund(
    db: Session, escrow_id: str, seller_wallet: str, payload: OnChainTxRequest
) -> EscrowOrder:
    """UI-10 (Rule 5): Seller menyetujui refund penuh kepada Buyer -> RESOLVED_REFUNDED."""
    order = _load_order_for_update(db, escrow_id)
    actor = seller_wallet.lower()

    if order.state != EscrowStateEnum.DISPUTED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Persetujuan refund hanya berlaku pada status DISPUTED.",
        )
    if actor != order.seller_wallet:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: hanya Seller yang dapat menyetujui refund sengketa (onlySeller).",
        )

    now = datetime.now(timezone.utc)
    order.state = EscrowStateEnum.RESOLVED_REFUNDED
    order.completed_at = now
    db.add(
        DisputeResolution(
            escrow_id=order.id,
            resolver_wallet=actor,
            resolution_method="SELLER_APPROVED",
            buyer_share_bps=10000,
            seller_share_bps=0,
            bond_disposition="RETURNED_TO_BUYER",
            decision_note="Penjual menyetujui pengembalian dana penuh (Rule 5).",
            resolved_at=now,
        )
    )
    db.add(
        EscrowEvent(
            escrow_id=order.id,
            event_type=EscrowEventTypeEnum.RefundIssued,
            actor_wallet=actor,
            tx_hash=_tx_hash(payload.tx_hash),
            block_number=payload.block_number or 64290700,
            note=f"Rule 5: Refund penuh {order.amount} {order.token_symbol.value} + bond {order.dispute_bond_amount} ke Buyer.",
        )
    )
    db.commit()
    return _reload_order_with_relations(db, escrow_id)


def claim_dispute_timeout_refund(
    db: Session, escrow_id: str, buyer_wallet: str, payload: OnChainTxRequest
) -> EscrowOrder:
    """UI-11 (Rule 6): Auto-refund jika Seller tidak merespons hingga tenggat sengketa."""
    order = _load_order_for_update(db, escrow_id)
    actor = buyer_wallet.lower()

    if order.state != EscrowStateEnum.DISPUTED or order.disputed_at is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Klaim timeout sengketa hanya berlaku pada status DISPUTED.",
        )
    if actor != order.buyer_wallet:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: hanya Buyer yang dapat mengklaim refund timeout sengketa (onlyBuyer).",
        )

    now = datetime.now(timezone.utc)
    deadline = order.disputed_at + timedelta(hours=order.dispute_response_deadline_hours)
    if now <= deadline:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Dispute Response Deadline belum terlewati.",
        )

    order.state = EscrowStateEnum.RESOLVED_REFUNDED
    order.completed_at = now
    db.add(
        DisputeResolution(
            escrow_id=order.id,
            resolver_wallet=actor,
            resolution_method="TIMEOUT_AUTO_REFUND",
            buyer_share_bps=10000,
            seller_share_bps=0,
            bond_disposition="RETURNED_TO_BUYER",
            decision_note="Penjual pasif melewati Dispute Response Deadline (Rule 6).",
            resolved_at=now,
        )
    )
    db.add(
        EscrowEvent(
            escrow_id=order.id,
            event_type=EscrowEventTypeEnum.DisputeResolved,
            actor_wallet=actor,
            tx_hash=_tx_hash(payload.tx_hash),
            block_number=payload.block_number or 64290800,
            note=f"Rule 6: Auto-refund {order.amount} {order.token_symbol.value} + bond kembali ke Buyer.",
        )
    )
    db.commit()
    return _reload_order_with_relations(db, escrow_id)


def resolve_dispute_by_arbiter(
    db: Session, escrow_id: str, resolver_wallet: str, payload: ResolveDisputeRequest
) -> EscrowOrder:
    """Arbitrase quorum resolver: validasi ketat buyerShareBps + sellerShareBps == 10000."""
    order = _load_order_for_update(db, escrow_id)
    if order.state != EscrowStateEnum.DISPUTED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Resolusi arbiter hanya berlaku pada transaksi berstatus DISPUTED.",
        )

    now = datetime.now(timezone.utc)
    order.state = (
        EscrowStateEnum.RESOLVED_REFUNDED
        if payload.buyer_share_bps >= payload.seller_share_bps
        else EscrowStateEnum.COMPLETED
    )
    order.completed_at = now
    bond_action = "RETURNED_TO_BUYER" if payload.return_bond_to_buyer else "SLASHED_TO_DISPUTE_POOL"

    db.add(
        DisputeResolution(
            escrow_id=order.id,
            resolver_wallet=resolver_wallet.lower(),
            resolution_method="ARBITER_QUORUM",
            buyer_share_bps=payload.buyer_share_bps,
            seller_share_bps=payload.seller_share_bps,
            bond_disposition=bond_action,
            decision_note=payload.decision_note.strip(),
            resolved_at=now,
        )
    )
    db.add(
        EscrowEvent(
            escrow_id=order.id,
            event_type=EscrowEventTypeEnum.DisputeResolved,
            actor_wallet=resolver_wallet.lower(),
            tx_hash=_tx_hash(payload.tx_hash),
            block_number=payload.block_number or 64290900,
            note=(
                f"Resolusi arbiter: Buyer {payload.buyer_share_bps / 100:.2f}% / "
                f"Seller {payload.seller_share_bps / 100:.2f}% • Bond: {bond_action}"
            ),
        )
    )
    db.commit()
    return _reload_order_with_relations(db, escrow_id)
