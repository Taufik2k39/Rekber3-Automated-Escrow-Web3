import hashlib
import os
import secrets
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload
from models.entities import (
    EscrowEvent,
    EscrowEventTypeEnum,
    EscrowOrder,
    EscrowStateEnum,
    User,
)
from models.schemas import (
    ConfirmShipmentRequest,
    CreateEscrowRequest,
    OnChainTxRequest,
)


def calculate_protocol_fee_bps(rkb3_staked: Decimal) -> int:
    """Hitung diskon protocol fee berdasarkan jumlah staking RKB3."""
    if rkb3_staked >= Decimal("25000"):
        return 40  # 0.40%
    if rkb3_staked >= Decimal("10000"):
        return 60  # 0.60%
    if rkb3_staked >= Decimal("2500"):
        return 80  # 0.80%
    return 100  # 1.00% standar


def calculate_payout(amount: Decimal, fee_bps: int) -> tuple[Decimal, Decimal]:
    fee_amount = (amount * Decimal(fee_bps) / Decimal(10000)).quantize(Decimal("0.000001"))
    return fee_amount, (amount - fee_amount).quantize(Decimal("0.000001"))


def _default_tx_hash(provided: str | None) -> str:
    if provided:
        return provided
    return "0x" + secrets.token_hex(32)


def _deterministic_ipfs_cid(seed: str) -> str:
    digest = hashlib.sha256(seed.encode("utf-8")).hexdigest()[:32]
    return f"QmRkb3{digest}"


def _load_order_for_update(db: Session, escrow_id: str) -> EscrowOrder:
    """Row-level lock (SELECT ... FOR UPDATE) untuk mencegah double-release / double-refund."""
    order = db.scalar(
        select(EscrowOrder)
        .where(EscrowOrder.id == escrow_id)
        .with_for_update()
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transaksi escrow {escrow_id} tidak ditemukan.",
        )
    return order


def _reload_order_with_relations(db: Session, escrow_id: str) -> EscrowOrder:
    order = db.scalar(
        select(EscrowOrder)
        .options(selectinload(EscrowOrder.events), selectinload(EscrowOrder.resolution))
        .where(EscrowOrder.id == escrow_id)
    )
    assert order is not None
    return order


def list_escrows(
    db: Session,
    state_filter: EscrowStateEnum | None = None,
    wallet_filter: str | None = None,
    search: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[EscrowOrder]:
    stmt = (
        select(EscrowOrder)
        .options(selectinload(EscrowOrder.events), selectinload(EscrowOrder.resolution))
        .order_by(EscrowOrder.created_at.desc())
        .limit(min(limit, 200))
        .offset(max(offset, 0))
    )
    if state_filter is not None:
        stmt = stmt.where(EscrowOrder.state == state_filter)
    if wallet_filter:
        wf = wallet_filter.lower()
        stmt = stmt.where(
            or_(EscrowOrder.seller_wallet == wf, EscrowOrder.buyer_wallet == wf)
        )
    if search:
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(EscrowOrder.id.ilike(pattern), EscrowOrder.title.ilike(pattern))
        )
    return list(db.scalars(stmt).all())


def get_escrow_by_id(db: Session, escrow_id: str) -> EscrowOrder:
    order = db.scalar(
        select(EscrowOrder)
        .options(selectinload(EscrowOrder.events), selectinload(EscrowOrder.resolution))
        .where(EscrowOrder.id == escrow_id)
    )
    if order is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Transaksi escrow {escrow_id} tidak ditemukan.",
        )
    return order


def create_escrow(
    db: Session, seller_wallet: str, payload: CreateEscrowRequest
) -> EscrowOrder:
    """UI-03: Buat transaksi escrow baru (Seller) -> CREATED."""
    seller = seller_wallet.lower()
    buyer = payload.buyer_wallet.lower()
    if seller == buyer:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Alamat penjual dan pembeli tidak boleh sama.",
        )

    seller_user = db.scalar(select(User).where(User.wallet_address == seller))
    if seller_user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Profil penjual belum terdaftar. Selesaikan UI-02 terlebih dahulu.",
        )

    # Pastikan record buyer tersedia agar foreign key selalu terjaga
    buyer_user = db.scalar(select(User).where(User.wallet_address == buyer))
    if buyer_user is None:
        buyer_user = User(wallet_address=buyer, display_name=f"Wallet {buyer[:6]}…{buyer[-4:]}")
        db.add(buyer_user)
        db.flush()

    total_rows = db.scalar(select(func.count(EscrowOrder.id))) or 0
    escrow_id = f"RKB-{total_rows + 1:04d}"
    fee_bps = calculate_protocol_fee_bps(seller_user.rkb3_staked)
    contract_addr = os.getenv(
        "ESCROW_CONTRACT_ADDRESS", "0x" + hashlib.sha256(escrow_id.encode()).hexdigest()[:40]
    )

    order = EscrowOrder(
        id=escrow_id,
        title=payload.title.strip(),
        description=payload.description.strip() or "Transaksi terproteksi smart contract Rekber3.",
        category=payload.category,
        seller_wallet=seller,
        buyer_wallet=buyer,
        token_symbol=payload.token_symbol,
        token_address=payload.token_address,
        amount=payload.amount,
        protocol_fee_bps=fee_bps,
        state=EscrowStateEnum.CREATED,
        chain_id=payload.chain_id,
        contract_address=contract_addr,
        shipping_deadline_hours=payload.shipping_deadline_hours,
        inspection_deadline_hours=payload.inspection_deadline_hours,
        dispute_response_deadline_hours=payload.dispute_response_deadline_hours,
    )
    db.add(order)
    db.flush()

    db.add(
        EscrowEvent(
            escrow_id=escrow_id,
            event_type=EscrowEventTypeEnum.OrderCreated,
            actor_wallet=seller,
            tx_hash=_default_tx_hash(None),
            block_number=64290000 + total_rows,
            note=f"Kontrak escrow dibuat: {payload.amount} {payload.token_symbol.value} (fee {fee_bps / 100:.2f}%).",
        )
    )
    db.commit()
    return _reload_order_with_relations(db, escrow_id)


def fund_escrow(
    db: Session, escrow_id: str, buyer_wallet: str, payload: OnChainTxRequest
) -> EscrowOrder:
    """UI-04: Kunci dana ke smart contract (onlyBuyer) -> CREATED => FUNDED."""
    order = _load_order_for_update(db, escrow_id)
    actor = buyer_wallet.lower()

    if order.state != EscrowStateEnum.CREATED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Dana hanya dapat dikunci pada status CREATED (saat ini: {order.state.value}).",
        )
    if actor != order.buyer_wallet:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: hanya Buyer terdaftar yang dapat mendanai escrow (onlyBuyer).",
        )

    now = datetime.now(timezone.utc)
    order.state = EscrowStateEnum.FUNDED
    order.funded_at = now
    db.add(
        EscrowEvent(
            escrow_id=order.id,
            event_type=EscrowEventTypeEnum.FundsLocked,
            actor_wallet=actor,
            tx_hash=_default_tx_hash(payload.tx_hash),
            block_number=payload.block_number or 64290100,
            note=f"Dana {order.amount} {order.token_symbol.value} terkunci non-custodial di kontrak.",
        )
    )
    db.commit()
    return _reload_order_with_relations(db, escrow_id)


def claim_shipping_timeout_refund(
    db: Session, escrow_id: str, buyer_wallet: str, payload: OnChainTxRequest
) -> EscrowOrder:
    """UI-05 (Rule 1): Auto-refund jika Seller melewati Shipping Deadline -> REFUNDED."""
    order = _load_order_for_update(db, escrow_id)
    actor = buyer_wallet.lower()

    if order.state != EscrowStateEnum.FUNDED or order.funded_at is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Klaim timeout pengiriman hanya berlaku pada status FUNDED.",
        )
    if actor != order.buyer_wallet:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: hanya Buyer yang dapat mengklaim auto-refund (onlyBuyer).",
        )

    now = datetime.now(timezone.utc)
    deadline = order.funded_at + timedelta(hours=order.shipping_deadline_hours)
    if now <= deadline:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Shipping Deadline belum terlewati.",
        )

    order.state = EscrowStateEnum.REFUNDED
    order.completed_at = now
    db.add(
        EscrowEvent(
            escrow_id=order.id,
            event_type=EscrowEventTypeEnum.RefundIssued,
            actor_wallet=actor,
            tx_hash=_default_tx_hash(payload.tx_hash),
            block_number=payload.block_number or 64290200,
            note=f"Rule 1: Auto-refund {order.amount} {order.token_symbol.value} kembali penuh ke Buyer.",
        )
    )
    db.commit()
    return _reload_order_with_relations(db, escrow_id)


def confirm_shipment(
    db: Session, escrow_id: str, seller_wallet: str, payload: ConfirmShipmentRequest
) -> EscrowOrder:
    """UI-06: Konfirmasi pengiriman & mulai timelock inspeksi (onlySeller) -> SHIPPED."""
    order = _load_order_for_update(db, escrow_id)
    actor = seller_wallet.lower()

    if order.state != EscrowStateEnum.FUNDED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Pengiriman hanya dapat dikonfirmasi pada status FUNDED (saat ini: {order.state.value}).",
        )
    if actor != order.seller_wallet:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: hanya Seller yang dapat mengonfirmasi pengiriman (onlySeller).",
        )

    now = datetime.now(timezone.utc)
    evidence_cid = (
        payload.shipment_evidence_hash
        or _deterministic_ipfs_cid(f"{order.id}-{payload.tracking_number}-{now.isoformat()}")
    )
    order.state = EscrowStateEnum.SHIPPED
    order.shipped_at = now
    order.tracking_number = payload.tracking_number.strip()
    order.shipment_evidence_hash = evidence_cid
    db.add(
        EscrowEvent(
            escrow_id=order.id,
            event_type=EscrowEventTypeEnum.ItemShipped,
            actor_wallet=actor,
            tx_hash=_default_tx_hash(payload.tx_hash),
            block_number=payload.block_number or 64290300,
            note=f"Bukti kirim ({order.tracking_number}) tercatat. Timelock inspeksi {order.inspection_deadline_hours}j dimulai.",
        )
    )
    db.commit()
    return _reload_order_with_relations(db, escrow_id)


def confirm_receipt(
    db: Session, escrow_id: str, buyer_wallet: str, payload: OnChainTxRequest
) -> EscrowOrder:
    """UI-07 (Rule 2): Buyer mengonfirmasi penerimaan -> dana dilepas ke Seller (COMPLETED)."""
    order = _load_order_for_update(db, escrow_id)
    actor = buyer_wallet.lower()

    if order.state != EscrowStateEnum.SHIPPED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Konfirmasi penerimaan hanya berlaku pada status SHIPPED.",
        )
    if actor != order.buyer_wallet:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: hanya Buyer yang dapat mengonfirmasi penerimaan (onlyBuyer).",
        )

    now = datetime.now(timezone.utc)
    fee, net_seller = calculate_payout(order.amount, order.protocol_fee_bps)
    order.state = EscrowStateEnum.COMPLETED
    order.completed_at = now
    db.add(
        EscrowEvent(
            escrow_id=order.id,
            event_type=EscrowEventTypeEnum.FundsReleased,
            actor_wallet=actor,
            tx_hash=_default_tx_hash(payload.tx_hash),
            block_number=payload.block_number or 64290400,
            note=f"Rule 2: {net_seller} {order.token_symbol.value} dilepas ke Seller (fee: {fee}).",
        )
    )
    db.commit()
    return _reload_order_with_relations(db, escrow_id)


def claim_auto_release(
    db: Session, escrow_id: str, actor_wallet: str, payload: OnChainTxRequest
) -> EscrowOrder:
    """UI-08 (Rule 3): Auto-release ke Seller setelah Inspection Deadline berakhir."""
    order = _load_order_for_update(db, escrow_id)
    actor = actor_wallet.lower()

    if order.state != EscrowStateEnum.SHIPPED or order.shipped_at is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Auto-release hanya berlaku pada status SHIPPED.",
        )
    if actor not in {order.buyer_wallet, order.seller_wallet}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: hanya pihak transaksi yang dapat memicu auto-release.",
        )

    now = datetime.now(timezone.utc)
    deadline = order.shipped_at + timedelta(hours=order.inspection_deadline_hours)
    if now <= deadline:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Inspection Deadline belum terlewati.",
        )

    fee, net_seller = calculate_payout(order.amount, order.protocol_fee_bps)
    order.state = EscrowStateEnum.COMPLETED
    order.completed_at = now
    db.add(
        EscrowEvent(
            escrow_id=order.id,
            event_type=EscrowEventTypeEnum.FundsReleased,
            actor_wallet=actor,
            tx_hash=_default_tx_hash(payload.tx_hash),
            block_number=payload.block_number or 64290500,
            note=f"Rule 3 (Auto-Release): {net_seller} {order.token_symbol.value} dikirim ke Seller (fee: {fee}).",
        )
    )
    db.commit()
    return _reload_order_with_relations(db, escrow_id)
