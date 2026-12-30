from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session
from controllers import escrow_controller
from middleware.auth import get_current_wallet
from models.database import get_db
from models.entities import EscrowStateEnum
from models.schemas import (
    ConfirmShipmentRequest,
    CreateEscrowRequest,
    EscrowOrderResponse,
    OnChainTxRequest,
)

router = APIRouter(prefix="/api/v1/escrows", tags=["Escrow State Machine (UI-03 s/d UI-08)"])


@router.get("", response_model=list[EscrowOrderResponse])
def list_escrow_orders(
    state: EscrowStateEnum | None = Query(default=None),
    wallet: str | None = Query(default=None),
    search: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    """Daftar transaksi escrow dengan filter status, wallet, atau kata kunci."""
    return escrow_controller.list_escrows(db, state, wallet, search, limit, offset)


@router.get("/{escrow_id}", response_model=EscrowOrderResponse)
def get_escrow_detail(escrow_id: str, db: Session = Depends(get_db)):
    """Detail transaksi escrow beserta riwayat event immutable."""
    return escrow_controller.get_escrow_by_id(db, escrow_id)


@router.post("", response_model=EscrowOrderResponse, status_code=status.HTTP_201_CREATED)
def create_escrow_order(
    payload: CreateEscrowRequest,
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """UI-03: Buat order escrow baru oleh Penjual (Seller)."""
    return escrow_controller.create_escrow(db, wallet, payload)


@router.post("/{escrow_id}/fund", response_model=EscrowOrderResponse)
def fund_escrow_order(
    escrow_id: str,
    payload: OnChainTxRequest,
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """UI-04: Kunci dana ke smart contract (onlyBuyer)."""
    return escrow_controller.fund_escrow(db, escrow_id, wallet, payload)


@router.post("/{escrow_id}/shipping-timeout-refund", response_model=EscrowOrderResponse)
def claim_shipping_timeout_refund(
    escrow_id: str,
    payload: OnChainTxRequest,
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """UI-05 (Rule 1): Klaim auto-refund jika Penjual melewati batas pengiriman."""
    return escrow_controller.claim_shipping_timeout_refund(db, escrow_id, wallet, payload)


@router.post("/{escrow_id}/ship", response_model=EscrowOrderResponse)
def confirm_shipment(
    escrow_id: str,
    payload: ConfirmShipmentRequest,
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """UI-06: Konfirmasi pengiriman barang/aset oleh Penjual (onlySeller)."""
    return escrow_controller.confirm_shipment(db, escrow_id, wallet, payload)


@router.post("/{escrow_id}/confirm-receipt", response_model=EscrowOrderResponse)
def confirm_receipt(
    escrow_id: str,
    payload: OnChainTxRequest,
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """UI-07 (Rule 2): Konfirmasi penerimaan oleh Pembeli -> dana dilepas ke Penjual."""
    return escrow_controller.confirm_receipt(db, escrow_id, wallet, payload)


@router.post("/{escrow_id}/auto-release", response_model=EscrowOrderResponse)
def claim_auto_release(
    escrow_id: str,
    payload: OnChainTxRequest,
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """UI-08 (Rule 3): Klaim pelepasan otomatis setelah masa inspeksi berakhir."""
    return escrow_controller.claim_auto_release(db, escrow_id, wallet, payload)
