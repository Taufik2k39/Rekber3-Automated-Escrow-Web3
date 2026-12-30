from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from controllers import architecture_controller
from models.database import get_db
from models.schemas import EscrowEventResponse

router = APIRouter(prefix="/api/v1/system", tags=["Architecture, Tokenomics & Indexer"])


@router.get("/health")
def health_check():
    """Health endpoint ringan tanpa probe database berulang."""
    return {"status": "ok", "service": "rekber3-backend-python"}


@router.get("/overview")
def system_overview():
    """Ringkasan 5 Lapisan Arsitektur Utama & distribusi Tokenomics RKB3."""
    return architecture_controller.get_system_overview()


@router.get("/events", response_model=list[EscrowEventResponse])
def recent_events(
    limit: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
):
    """Aliran event immutable hasil indexing smart contract Rekber3Escrow."""
    return architecture_controller.list_recent_events(db, limit)
