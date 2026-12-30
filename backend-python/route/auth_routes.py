from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from controllers import auth_controller
from middleware.auth import get_current_wallet
from models.database import get_db
from models.schemas import (
    AuthTokenResponse,
    NonceRequest,
    NonceResponse,
    ProfileUpsertRequest,
    UserResponse,
    WalletLoginRequest,
)

router = APIRouter(prefix="/api/v1/auth", tags=["Auth & Profile (UI-01 / UI-02)"])


@router.post("/nonce", response_model=NonceResponse)
def request_login_nonce(payload: NonceRequest, db: Session = Depends(get_db)):
    """UI-01: Minta challenge nonce untuk ditandatangani wallet non-kustodian."""
    return auth_controller.issue_nonce(db, payload)


@router.post("/login", response_model=AuthTokenResponse)
def login_with_wallet(payload: WalletLoginRequest, db: Session = Depends(get_db)):
    """UI-01: Verifikasi tanda tangan EIP-191 dan terbitkan Bearer JWT."""
    return auth_controller.verify_wallet_login(db, payload)


@router.get("/profile", response_model=UserResponse)
def read_my_profile(
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """Ambil profil pengguna yang terikat ke wallet aktif."""
    return auth_controller.get_profile(db, wallet)


@router.put("/profile", response_model=UserResponse)
def save_my_profile(
    payload: ProfileUpsertRequest,
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
):
    """UI-02: Daftarkan atau perbarui profil pengguna aktif."""
    return auth_controller.upsert_profile(db, wallet, payload)
