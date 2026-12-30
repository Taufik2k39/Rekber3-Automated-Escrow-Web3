import test from "node:test";
import assert from "node:assert/strict";
import {
  mapBackendOrder,
  mapBackendUser,
  resolveApiBaseUrl,
  toCreateEscrowPayload,
  type BackendEscrowOrderDTO,
  type BackendUserDTO,
} from "./api-client";

test("resolveApiBaseUrl normalizes empty and explicit backend hosts", () => {
  assert.equal(resolveApiBaseUrl(""), "/api/v1");
  assert.equal(resolveApiBaseUrl("http://localhost:8000"), "http://localhost:8000/api/v1");
  assert.equal(resolveApiBaseUrl("http://localhost:8000/api/v1/"), "http://localhost:8000/api/v1");
});

test("mapBackendUser maps FastAPI snake_case DTO into UserProfile", () => {
  const dto: BackendUserDTO = {
    wallet_address: "0x71c7656ec7ab88b098defb751b7401b5f6d8976f",
    display_name: "Taufik Ismail",
    email: "t.ismail@students.amikom.ac.id",
    bio: "Core builder",
    preferred_role: "SELLER",
    rkb3_staked: "18500.0000",
    reputation_score: 98,
    is_authorized_resolver: false,
    created_at: "2026-12-01T10:00:00Z",
    updated_at: "2026-12-02T10:00:00Z",
  };
  const profile = mapBackendUser(dto);
  assert.equal(profile.walletAddress, dto.wallet_address);
  assert.equal(profile.displayName, "Taufik Ismail");
  assert.equal(profile.rkb3Staked, 18500);
  assert.equal(profile.reputationScore, 98);
});

test("mapBackendOrder and toCreateEscrowPayload preserve state machine fields", () => {
  const dto: BackendEscrowOrderDTO = {
    id: "RKB-0010",
    title: "NFT Sample",
    description: "Desc",
    category: "NFT_DIGITAL",
    seller_wallet: "0x71c7656ec7ab88b098defb751b7401b5f6d8976f",
    buyer_wallet: "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc",
    token_symbol: "POL",
    token_address: null,
    amount: "500.500000",
    protocol_fee_bps: 60,
    state: "DISPUTED",
    chain_id: 80002,
    contract_address: "0x0000000000000000000000000000000000000001",
    shipping_deadline_hours: 24,
    inspection_deadline_hours: 48,
    dispute_response_deadline_hours: 24,
    created_at: "2026-12-29T00:00:00Z",
    funded_at: "2026-12-29T01:00:00Z",
    shipped_at: "2026-12-29T05:00:00Z",
    disputed_at: "2026-12-29T08:00:00Z",
    completed_at: null,
    tracking_number: "TRK-10",
    shipment_evidence_hash: "QmRkb3abc",
    dispute_reason: "Resolusi tidak sesuai",
    dispute_evidence_hash: "QmRkb3def",
    dispute_bond_amount: "25.025000",
    events: [
      {
        id: 7,
        escrow_id: "RKB-0010",
        event_type: "DisputeRaised",
        actor_wallet: "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc",
        tx_hash: "0x" + "a".repeat(64),
        block_number: 64290007,
        note: "Dispute raised",
        timestamp: "2026-12-29T08:00:00Z",
      },
    ],
  };

  const order = mapBackendOrder(dto);
  assert.equal(order.id, "RKB-0010");
  assert.equal(order.amount, 500.5);
  assert.equal(order.disputeBondAmount, 25.025);
  assert.equal(order.events.length, 1);
  assert.equal(order.events[0].type, "DisputeRaised");

  const payload = toCreateEscrowPayload(
    {
      title: "NFT Sample",
      description: "Desc",
      category: "NFT_DIGITAL",
      buyerAddress: dto.buyer_wallet,
      token: "POL",
      amount: 500.5,
      shippingDeadlineHours: 24,
      inspectionDeadlineHours: 48,
      disputeResponseDeadlineHours: 24,
    },
    80002
  );
  assert.equal(payload.buyer_wallet, dto.buyer_wallet);
  assert.equal(payload.token_symbol, "POL");
  assert.equal(payload.chain_id, 80002);
});
