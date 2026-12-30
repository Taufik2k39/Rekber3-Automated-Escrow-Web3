import secrets
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session
from middleware.auth import create_access_token, verify_evm_signature
from models.entities import AuthNonce, User
from models.schemas import (
    AuthTokenResponse,
    NonceRequest,
    NonceResponse,
    ProfileUpsertRequest,
    WalletLoginRequest,
)

SUPPORTED_CHAIN_IDS = {80002, 137}  # Polygon Amoy & Polygon PoS
NONCE_TTL_MINUTES = 5


def _build_login_message(wallet_address: str, nonce: str) -> str:
    return (
        "Rekber3 Automated Escrow Web3 Sign-In\n"
        f"Wallet: {wallet_address.lower()}\n"
        f"Nonce: {nonce}\n"
        "Tanda tangan ini tidak mengirimkan transaksi atau biaya gas."
    )


def issue_nonce(db: Session, payload: NonceRequest) -> NonceResponse:
    """UI-01 (Langkah 1): Terbitkan challenge nonce EIP-191 sekali pakai."""
    wallet = payload.wallet_address.lower()
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=NONCE_TTL_MINUTES)
    nonce = secrets.token_hex(24)

    record = AuthNonce(
        nonce=nonce,
        wallet_address=wallet,
        expires_at=expires_at,
        used_at=None,
    )
    db.add(record)
    db.commit()

    return NonceResponse(
        wallet_address=wallet,
        nonce=nonce,
        message=_build_login_message(wallet, nonce),
        expires_at=expires_at,
    )


def verify_wallet_login(db: Session, payload: WalletLoginRequest) -> AuthTokenResponse:
    """UI-01 (Langkah 2): Verifikasi tanda tangan wallet & terbitkan sesi JWT."""
    if payload.chain_id not in SUPPORTED_CHAIN_IDS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Jaringan tidak didukung. Gunakan Polygon Amoy (80002) atau Polygon PoS (137).",
        )

    wallet = payload.wallet_address.lower()
    now = datetime.now(timezone.utc)

    nonce_row = db.scalar(
        select(AuthNonce)
        .where(AuthNonce.nonce == payload.nonce)
        .with_for_update()
    )
    if (
        nonce_row is None
        or nonce_row.wallet_address != wallet
        or nonce_row.used_at is not None
        or nonce_row.expires_at < now
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Nonce tidak valid, sudah digunakan, atau kedaluwarsa.",
        )

    expected_message = _build_login_message(wallet, nonce_row.nonce)
    if not verify_evm_signature(expected_message, payload.signature, wallet):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Verifikasi tanda tangan wallet gagal.",
        )

    nonce_row.used_at = now
    user = db.scalar(select(User).where(User.wallet_address == wallet))
    db.commit()

    token = create_access_token(wallet, payload.chain_id)
    return AuthTokenResponse(
        access_token=token,
        is_new_user=user is None,
        user=user,
    )


def get_profile(db: Session, wallet_address: str) -> User:
    """Ambil profil pengguna aktif berdasarkan wallet JWT."""
    user = db.scalar(select(User).where(User.wallet_address == wallet_address.lower()))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profil pengguna belum terdaftar (lanjutkan UI-02).",
        )
    return user


def upsert_profile(
    db: Session, wallet_address: str, payload: ProfileUpsertRequest
) -> User:
    """UI-02: Simpan atau perbarui profil terikat alamat wallet publik."""
    wallet = wallet_address.lower()
    user = db.scalar(select(User).where(User.wallet_address == wallet))
    if user is None:
        user = User(
            wallet_address=wallet,
            display_name=payload.display_name.strip(),
            email=payload.email.strip() if payload.email else None,
            bio=payload.bio.strip() if payload.bio else None,
            preferred_role=payload.preferred_role,
        )
        db.add(user)
    else:
        user.display_name = payload.display_name.strip()
        user.email = payload.email.strip() if payload.email else None
        user.bio = payload.bio.strip() if payload.bio else None
        user.preferred_role = payload.preferred_role

    db.commit()
    db.refresh(user)
    return user
