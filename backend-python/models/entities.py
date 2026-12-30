import enum
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    Enum as SqlEnum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship
from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UserRoleEnum(str, enum.Enum):
    BUYER = "BUYER"
    SELLER = "SELLER"
    ARBITER = "ARBITER"


class EscrowStateEnum(str, enum.Enum):
    CREATED = "CREATED"
    FUNDED = "FUNDED"
    SHIPPED = "SHIPPED"
    COMPLETED = "COMPLETED"
    REFUNDED = "REFUNDED"
    DISPUTED = "DISPUTED"
    RESOLVED_REFUNDED = "RESOLVED_REFUNDED"


class EscrowCategoryEnum(str, enum.Enum):
    NFT_DIGITAL = "NFT_DIGITAL"
    HARDWARE_TECH = "HARDWARE_TECH"
    FREELANCE_SERVICE = "FREELANCE_SERVICE"
    DOMAIN_CODE = "DOMAIN_CODE"


class TokenSymbolEnum(str, enum.Enum):
    POL = "POL"
    USDC = "USDC"
    USDT = "USDT"
    RKB3 = "RKB3"


class EscrowEventTypeEnum(str, enum.Enum):
    OrderCreated = "OrderCreated"
    FundsLocked = "FundsLocked"
    ItemShipped = "ItemShipped"
    FundsReleased = "FundsReleased"
    RefundIssued = "RefundIssued"
    DisputeRaised = "DisputeRaised"
    DisputeResolved = "DisputeResolved"


class User(Base):
    """Profil pengguna terikat ke alamat wallet non-kustodian (UI-01 & UI-02)."""

    __tablename__ = "users"

    wallet_address: Mapped[str] = mapped_column(String(42), primary_key=True)
    display_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str | None] = mapped_column(String(160), nullable=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    preferred_role: Mapped[UserRoleEnum] = mapped_column(
        SqlEnum(UserRoleEnum, name="user_role_enum"),
        nullable=False,
        default=UserRoleEnum.BUYER,
    )
    rkb3_staked: Mapped[Decimal] = mapped_column(
        Numeric(20, 4), nullable=False, default=Decimal("0")
    )
    reputation_score: Mapped[int] = mapped_column(Integer, nullable=False, default=95)
    is_authorized_resolver: Mapped[bool] = mapped_column(nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )


class AuthNonce(Base):
    """Challenge nonce EIP-191 sekali pakai untuk autentikasi wallet (UI-01)."""

    __tablename__ = "auth_nonces"

    nonce: Mapped[str] = mapped_column(String(96), primary_key=True)
    wallet_address: Mapped[str] = mapped_column(String(42), nullable=False, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )


class EscrowOrder(Base):
    """Representasi state machine off-chain index dari kontrak Rekber3Escrow."""

    __tablename__ = "escrow_orders"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_escrow_amount_positive"),
        CheckConstraint("protocol_fee_bps >= 0 AND protocol_fee_bps <= 1000", name="ck_escrow_fee_bps"),
        CheckConstraint("shipping_deadline_hours >= 1", name="ck_shipping_deadline_positive"),
        CheckConstraint("inspection_deadline_hours >= 1", name="ck_inspection_deadline_positive"),
        CheckConstraint("dispute_response_deadline_hours >= 1", name="ck_dispute_deadline_positive"),
        CheckConstraint("seller_wallet <> buyer_wallet", name="ck_seller_buyer_distinct"),
        Index("ix_escrow_state_created", "state", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(24), primary_key=True)  # e.g. RKB-0001
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[EscrowCategoryEnum] = mapped_column(
        SqlEnum(EscrowCategoryEnum, name="escrow_category_enum"), nullable=False
    )
    seller_wallet: Mapped[str] = mapped_column(
        String(42), ForeignKey("users.wallet_address"), nullable=False, index=True
    )
    buyer_wallet: Mapped[str] = mapped_column(
        String(42), ForeignKey("users.wallet_address"), nullable=False, index=True
    )
    token_symbol: Mapped[TokenSymbolEnum] = mapped_column(
        SqlEnum(TokenSymbolEnum, name="token_symbol_enum"), nullable=False
    )
    token_address: Mapped[str | None] = mapped_column(String(42), nullable=True)
    amount: Mapped[Decimal] = mapped_column(Numeric(24, 6), nullable=False)
    protocol_fee_bps: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    state: Mapped[EscrowStateEnum] = mapped_column(
        SqlEnum(EscrowStateEnum, name="escrow_state_enum"),
        nullable=False,
        default=EscrowStateEnum.CREATED,
    )
    chain_id: Mapped[int] = mapped_column(Integer, nullable=False, default=80002)
    contract_address: Mapped[str] = mapped_column(String(42), nullable=False)

    # Timelock deadlines (jam)
    shipping_deadline_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=24)
    inspection_deadline_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=48)
    dispute_response_deadline_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=24)

    # Timestamp tiap fase on-chain
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )
    funded_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    shipped_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    disputed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # Referensi off-chain IPFS / pengiriman / sengketa
    tracking_number: Mapped[str | None] = mapped_column(String(160), nullable=True)
    shipment_evidence_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)
    dispute_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    dispute_evidence_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)
    dispute_bond_amount: Mapped[Decimal] = mapped_column(
        Numeric(24, 6), nullable=False, default=Decimal("0")
    )

    events: Mapped[list["EscrowEvent"]] = relationship(
        back_populates="escrow",
        cascade="all, delete-orphan",
        order_by="EscrowEvent.timestamp.asc()",
    )
    resolution: Mapped["DisputeResolution | None"] = relationship(
        back_populates="escrow", uselist=False, cascade="all, delete-orphan"
    )


class EscrowEvent(Base):
    """Audit trail immutable hasil listener / indexer event smart contract."""

    __tablename__ = "escrow_events"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    escrow_id: Mapped[str] = mapped_column(
        String(24), ForeignKey("escrow_orders.id", ondelete="CASCADE"), nullable=False, index=True
    )
    event_type: Mapped[EscrowEventTypeEnum] = mapped_column(
        SqlEnum(EscrowEventTypeEnum, name="escrow_event_type_enum"), nullable=False
    )
    actor_wallet: Mapped[str] = mapped_column(String(42), nullable=False)
    tx_hash: Mapped[str] = mapped_column(String(66), nullable=False, unique=True)
    block_number: Mapped[int] = mapped_column(BigInteger, nullable=False)
    note: Mapped[str] = mapped_column(Text, nullable=False)
    payload_json: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )

    escrow: Mapped["EscrowOrder"] = relationship(back_populates="events")


class DisputeResolution(Base):
    """Catatan keputusan arbitrase / auto-refund sengketa (Rule 5, Rule 6, resolveDispute)."""

    __tablename__ = "dispute_resolutions"
    __table_args__ = (
        CheckConstraint(
            "buyer_share_bps + seller_share_bps = 10000",
            name="ck_bps_sum_10000",
        ),
        CheckConstraint("buyer_share_bps >= 0 AND seller_share_bps >= 0", name="ck_bps_non_negative"),
    )

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    escrow_id: Mapped[str] = mapped_column(
        String(24), ForeignKey("escrow_orders.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    resolver_wallet: Mapped[str] = mapped_column(String(42), nullable=False)
    resolution_method: Mapped[str] = mapped_column(
        String(40), nullable=False
    )  # SELLER_APPROVED | TIMEOUT_AUTO_REFUND | ARBITER_QUORUM
    buyer_share_bps: Mapped[int] = mapped_column(Integer, nullable=False)
    seller_share_bps: Mapped[int] = mapped_column(Integer, nullable=False)
    bond_disposition: Mapped[str] = mapped_column(String(60), nullable=False)
    decision_note: Mapped[str] = mapped_column(Text, nullable=False)
    resolved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow
    )

    escrow: Mapped["EscrowOrder"] = relationship(back_populates="resolution")
