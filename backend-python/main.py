from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from middleware import (
    RateLimitMiddleware,
    SecurityHeadersMiddleware,
    get_allowed_origins,
    register_exception_handlers,
)
from route import auth_router, dispute_router, escrow_router, system_router

app = FastAPI(
    title="Rekber3 Backend API (Python + PostgreSQL)",
    description=(
        "Backend REST API untuk Automated Escrow Smart Contract Web3 (Polygon L2) "
        "selaras dengan whitepaper Rekber3 (UI-01 s/d UI-11, Rules 1-6, dan RKB3 Tokenomics)."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware, max_requests=60, window_seconds=60)

register_exception_handlers(app)

app.include_router(system_router)
app.include_router(auth_router)
app.include_router(escrow_router)
app.include_router(dispute_router)
