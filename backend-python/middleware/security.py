import logging
import os
import time
from collections import defaultdict, deque
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger("rekber3.backend")


def get_allowed_origins() -> list[str]:
    """Ambil allowlist CORS dari env ALLOWED_ORIGINS (tanpa wildcard '*' saat kredensial aktif)."""
    raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Menambahkan header keamanan dasar pada seluruh respons API."""

    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["X-XSS-Protection"] = "0"
        return response


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Rate limiter sederhana per IP untuk endpoint mutasi (POST/PUT/PATCH/DELETE)."""

    def __init__(self, app, max_requests: int = 60, window_seconds: int = 60):
        super().__init__(app)
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        if request.method in {"POST", "PUT", "PATCH", "DELETE"}:
            client_ip = request.client.host if request.client else "unknown"
            now = time.monotonic()
            bucket = self._hits[client_ip]
            cutoff = now - self.window_seconds
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                return JSONResponse(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    content={"detail": "Terlalu banyak permintaan. Coba kembali beberapa saat lagi."},
                )
            bucket.append(now)
        return await call_next(request)


def register_exception_handlers(app: FastAPI) -> None:
    """Menyaring error SQL/internal agar detail koneksi & nama tabel tidak bocor ke client."""

    @app.exception_handler(SQLAlchemyError)
    async def handle_db_error(_request: Request, exc: SQLAlchemyError):
        logger.exception("Database operation failed: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Terjadi gangguan pada layanan database. Silakan coba kembali."},
        )

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, exc: Exception):
        logger.exception("Unhandled backend error: %s", exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={"detail": "Terjadi kesalahan internal server."},
        )
