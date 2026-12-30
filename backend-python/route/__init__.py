from .auth_routes import router as auth_router
from .dispute_routes import router as dispute_router
from .escrow_routes import router as escrow_router
from .system_routes import router as system_router

__all__ = [
    "auth_router",
    "escrow_router",
    "dispute_router",
    "system_router",
]
