from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from controllers import dispute_controller
from middleware.auth import get_current_wallet, require_authorized_resolver
from models.database import get_db
from models.schemas import (
    EscrowOrderResponse,
    OnChainTxRequest,
    RaiseDisputeRequest,
    ResolveDisputeRequest,
)

router = APIRouter(prefix="/api/v1/disputes", tags=["Dispute Automation (UI-09 s/d UI-11)"])


@router.get("", response_model=list[EscrowOrderResponse])
def list_disputes(
    include_resolved: bool = Query(default=True),
    db: Session = Depends(get_db),
):
    """Daftar transaksi sengketa aktif dan yang sudah diselesaikan."""
    return dispute_controller.list_disputes(db, include_resolved)


@router.post("/{escrow_id}/raise", response_model=EscrowOrderResponse)
def raise_dispute(
    escrow_id: str,
    payload: RaiseDisputeRequest,
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """UI-09 (Rule 4): Pembeli membuka sengketa dengan disputeBond 5% & evidenceHash IPFS."""
    return dispute_controller.raise_dispute(db, escrow_id, wallet, payload)


@router.post("/{escrow_id}/approve-refund", response_model=EscrowOrderResponse)
def approve_dispute_refund(
    escrow_id: str,
    payload: OnChainTxRequest,
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """UI-10 (Rule 5): Penjual menyetujui pengembalian dana penuh ke Pembeli."""
    return dispute_controller.approve_dispute_refund(db, escrow_id, wallet, payload)


@router.post("/{escrow_id}/timeout-refund", response_model=EscrowOrderResponse)
def claim_dispute_timeout_refund(
    escrow_id: str,
    payload: OnChainTxRequest,
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """UI-11 (Rule 6): Klaim refund otomatis jika Penjual pasif melewati batas respons."""
    return dispute_controller.claim_dispute_timeout_refund(db, escrow_id, wallet, payload)


@router.post("/{escrow_id}/resolve", response_model=EscrowOrderResponse)
def resolve_dispute_quorum(
    escrow_id: str,
    payload: ResolveDisputeRequest,
    resolver_wallet: str = Depends(require_authorized_resolver),
    db: Session = Depends(get_db),
):
    """Resolusi kuorum arbiter (onlyAuthorizedResolver, buyerShareBps + sellerShareBps == 10000)."""
    return dispute_controller.resolve_dispute_by_arbiter(db, escrow_id, resolver_wallet, payload)
