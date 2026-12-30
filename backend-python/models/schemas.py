import re
from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from .entities import (
    EscrowCategoryEnum,
    EscrowEventTypeEnum,
    EscrowStateEnum,
    TokenSymbolEnum,
    UserRoleEnum,
)

EVM_ADDRESS_RE = re.compile(r"^0x[a-fA-F0-9]{40}$")
TX_HASH_RE = re.compile(r"^0x[a-fA-F0-9]{64}$")


def validate_evm_address(value: str) -> str:
    cleaned = value.strip()
    if not EVM_ADDRESS_RE.match(cleaned):
        raise ValueError("Alamat EVM tidak valid (harus format 0x diikuti 40 karakter hex).")
    return cleaned.lower()


# ---------- Auth & Profile (UI-01 & UI-02) ----------

class NonceRequest(BaseModel):
    wallet_address: str

    @field_validator("wallet_address")
    @classmethod
    def _check_addr(cls, v: str) -> str:
        return validate_evm_address(v)


class NonceResponse(BaseModel):
    wallet_address: str
    nonce: str
    message: str
    expires_at: datetime


class WalletLoginRequest(BaseModel):
    wallet_address: str
    nonce: str = Field(min_length=12, max_length=96)
    signature: str = Field(min_length=10, max_length=256)
    chain_id: int = Field(default=80002)

    @field_validator("wallet_address")
    @classmethod
    def _check_addr(cls, v: str) -> str:
        return validate_evm_address(v)


class ProfileUpsertRequest(BaseModel):
    display_name: str = Field(min_length=2, max_length=120)
    email: str | None = Field(default=None, max_length=160)
    bio: str | None = Field(default=None, max_length=1000)
    preferred_role: UserRoleEnum = UserRoleEnum.BUYER


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    wallet_address: str
    display_name: str
    email: str | None
    bio: str | None
    preferred_role: UserRoleEnum
    rkb3_staked: Decimal
    reputation_score: int
    is_authorized_resolver: bool
    created_at: datetime
    updated_at: datetime


class AuthTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    is_new_user: bool
    user: UserResponse | None = None


# ---------- Escrow & State Machine (UI-03 s/d UI-11) ----------

class CreateEscrowRequest(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    description: str = Field(default="", max_length=2000)
    category: EscrowCategoryEnum = EscrowCategoryEnum.NFT_DIGITAL
    buyer_wallet: str
    token_symbol: TokenSymbolEnum = TokenSymbolEnum.POL
    token_address: str | None = None
    amount: Decimal = Field(gt=0)
    shipping_deadline_hours: int = Field(default=24, ge=1, le=720)
    inspection_deadline_hours: int = Field(default=48, ge=1, le=720)
    dispute_response_deadline_hours: int = Field(default=24, ge=1, le=720)
    chain_id: int = Field(default=80002)

    @field_validator("buyer_wallet")
    @classmethod
    def _check_buyer(cls, v: str) -> str:
        return validate_evm_address(v)

    @field_validator("token_address")
    @classmethod
    def _check_token_addr(cls, v: str | None) -> str | None:
        return validate_evm_address(v) if v else None


class OnChainTxRequest(BaseModel):
    tx_hash: str | None = None
    block_number: int | None = Field(default=None, ge=0)

    @field_validator("tx_hash")
    @classmethod
    def _check_tx_hash(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not TX_HASH_RE.match(cleaned):
            raise ValueError("Format tx_hash tidak valid (harus 0x + 64 karakter hex).")
        return cleaned


class ConfirmShipmentRequest(OnChainTxRequest):
    tracking_number: str = Field(min_length=2, max_length=160)
    shipment_evidence_hash: str | None = Field(default=None, max_length=128)


class RaiseDisputeRequest(OnChainTxRequest):
    reason: str = Field(min_length=5, max_length=1500)
    evidence_hash: str = Field(min_length=6, max_length=128)


class ResolveDisputeRequest(OnChainTxRequest):
    buyer_share_bps: int = Field(ge=0, le=10000)
    seller_share_bps: int = Field(ge=0, le=10000)
    decision_note: str = Field(min_length=5, max_length=1500)
    return_bond_to_buyer: bool = True

    @model_validator(mode="after")
    def _check_bps_sum(self) -> "ResolveDisputeRequest":
        if self.buyer_share_bps + self.seller_share_bps != 10000:
            raise ValueError("Validasi kontrak gagal: buyer_share_bps + seller_share_bps wajib == 10000.")
        return self


class EscrowEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    escrow_id: str
    event_type: EscrowEventTypeEnum
    actor_wallet: str
    tx_hash: str
    block_number: int
    note: str
    timestamp: datetime


class DisputeResolutionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    resolver_wallet: str
    resolution_method: str
    buyer_share_bps: int
    seller_share_bps: int
    bond_disposition: str
    decision_note: str
    resolved_at: datetime


class EscrowOrderResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    description: str
    category: EscrowCategoryEnum
    seller_wallet: str
    buyer_wallet: str
    token_symbol: TokenSymbolEnum
    token_address: str | None
    amount: Decimal
    protocol_fee_bps: int
    state: EscrowStateEnum
    chain_id: int
    contract_address: str
    shipping_deadline_hours: int
    inspection_deadline_hours: int
    dispute_response_deadline_hours: int
    created_at: datetime
    funded_at: datetime | None
    shipped_at: datetime | None
    disputed_at: datetime | None
    completed_at: datetime | None
    tracking_number: str | None
    shipment_evidence_hash: str | None
    dispute_reason: str | None
    dispute_evidence_hash: str | None
    dispute_bond_amount: Decimal
    events: list[EscrowEventResponse] = []
    resolution: DisputeResolutionResponse | None = None
