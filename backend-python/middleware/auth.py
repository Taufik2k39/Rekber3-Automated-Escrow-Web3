import os
import secrets
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session
from models.database import get_db
from models.entities import User

_bearer_scheme = HTTPBearer(auto_error=False)

# Gunakan JWT_SECRET dari env; bila belum diset, bangkitkan secret acak per proses (tidak pernah hardcoded).
_JWT_SECRET = os.getenv("JWT_SECRET") or secrets.token_urlsafe(48)
_JWT_ALGORITHM = "HS256"
_JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "12"))


def create_access_token(wallet_address: str, chain_id: int) -> str:
    """Buat token Bearer JWT ter-sign untuk sesi wallet non-kustodian."""
    now = datetime.now(timezone.utc)
    payload = {
        "sub": wallet_address.lower(),
        "chain_id": chain_id,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=_JWT_EXPIRE_HOURS)).timestamp()),
    }
    return jwt.encode(payload, _JWT_SECRET, algorithm=_JWT_ALGORITHM)


def verify_evm_signature(message: str, signature: str, expected_wallet: str) -> bool:
    """
    Verifikasi tanda tangan EIP-191 menggunakan eth-account.
    Catatan: Wajib memasang paket `eth-account` di lingkungan produksi.
    """
    try:
        from eth_account import Account
        from eth_account.messages import encode_defunct
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Modul verifikasi tanda tangan Web3 (eth-account) belum terpasang di server.",
        ) from exc

    try:
        encoded = encode_defunct(text=message)
        recovered = Account.recover_message(encoded, signature=signature)
        return recovered.lower() == expected_wallet.lower()
    except Exception:
        return False


def get_current_wallet(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
) -> str:
    """Dependency FastAPI untuk memvalidasi Bearer JWT dan mengekstrak alamat wallet."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token autentikasi wallet tidak ditemukan.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        payload = jwt.decode(
            credentials.credentials,
            _JWT_SECRET,
            algorithms=[_JWT_ALGORITHM],
            options={"require": ["sub", "exp"]},
        )
        wallet = str(payload["sub"]).lower()
        if not wallet.startswith("0x") or len(wallet) != 42:
            raise ValueError("Invalid wallet claim")
        return wallet
    except (jwt.InvalidTokenError, KeyError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Sesi wallet tidak valid atau sudah kedaluwarsa.",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc


def require_authorized_resolver(
    wallet: str = Depends(get_current_wallet),
    db: Session = Depends(get_db),
) -> str:
    """Guard hanya untuk resolver / arbiter terotorisasi yang memiliki stake RKB3."""
    user = db.scalar(select(User).where(User.wallet_address == wallet))
    if user is None or not user.is_authorized_resolver:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: hanya Resolver / Arbiter terotorisasi (onlyAuthorizedResolver).",
        )
    return wallet
