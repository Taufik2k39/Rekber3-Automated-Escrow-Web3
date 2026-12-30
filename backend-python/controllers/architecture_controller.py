from sqlalchemy import select
from sqlalchemy.orm import Session
from models.entities import EscrowEvent

RKB3_TOKENOMICS_ALLOCATION = [
    {"category": "Ecosystem, Rewards & Dispute Pool", "percent": 35, "amount": 35_000_000},
    {"category": "Treasury & Protocol Development", "percent": 25, "amount": 25_000_000},
    {"category": "Team & Core Contributors", "percent": 20, "amount": 20_000_000},
    {"category": "Community, Airdrop & Liquidity", "percent": 12, "amount": 12_000_000},
    {"category": "Advisors & Strategic Partners", "percent": 8, "amount": 8_000_000},
]

ARCHITECTURE_LAYERS = [
    {"layer": 1, "name": "Client & Wallet Layer", "component": "Browser + Non-Custodial Signer"},
    {"layer": 2, "name": "Presentation & Application Layer", "component": "React + Tailwind Web3 dApp"},
    {"layer": 3, "name": "Connectivity & Indexing Layer", "component": "Polygon RPC + Indexer / PostgreSQL"},
    {"layer": 4, "name": "Off-Chain Storage & Verification Layer", "component": "IPFS + Oracle Verification"},
    {"layer": 5, "name": "On-Chain Settlement Layer", "component": "Rekber3Escrow Smart Contracts (Polygon L2)"},
]


def get_system_overview() -> dict:
    return {
        "protocol": "Rekber3 — Automated Escrow Web3",
        "network": "Polygon L2 (Amoy 80002 / PoS 137)",
        "total_supply_rkb3": 100_000_000,
        "layers": ARCHITECTURE_LAYERS,
        "tokenomics": RKB3_TOKENOMICS_ALLOCATION,
    }


def list_recent_events(db: Session, limit: int = 25) -> list[EscrowEvent]:
    stmt = (
        select(EscrowEvent)
        .order_by(EscrowEvent.timestamp.desc())
        .limit(min(max(limit, 1), 100))
    )
    return list(db.scalars(stmt).all())
