-- Skema PostgreSQL Rekber3 — Automated Escrow Smart Contract (Polygon L2)
-- Selaras dengan whitepaper UI-01 s/d UI-11, Rules 1-6, dan Tokenomics RKB3.

CREATE TYPE user_role_enum AS ENUM ('BUYER', 'SELLER', 'ARBITER');
CREATE TYPE escrow_category_enum AS ENUM ('NFT_DIGITAL', 'HARDWARE_TECH', 'FREELANCE_SERVICE', 'DOMAIN_CODE');
CREATE TYPE token_symbol_enum AS ENUM ('POL', 'USDC', 'USDT', 'RKB3');
CREATE TYPE escrow_state_enum AS ENUM (
  'CREATED',
  'FUNDED',
  'SHIPPED',
  'COMPLETED',
  'REFUNDED',
  'DISPUTED',
  'RESOLVED_REFUNDED'
);
CREATE TYPE escrow_event_type_enum AS ENUM (
  'OrderCreated',
  'FundsLocked',
  'ItemShipped',
  'FundsReleased',
  'RefundIssued',
  'DisputeRaised',
  'DisputeResolved'
);

CREATE TABLE IF NOT EXISTS users (
  wallet_address VARCHAR(42) PRIMARY KEY,
  display_name VARCHAR(120) NOT NULL,
  email VARCHAR(160),
  bio TEXT,
  preferred_role user_role_enum NOT NULL DEFAULT 'BUYER',
  rkb3_staked NUMERIC(20, 4) NOT NULL DEFAULT 0,
  reputation_score INTEGER NOT NULL DEFAULT 95,
  is_authorized_resolver BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_nonces (
  nonce VARCHAR(96) PRIMARY KEY,
  wallet_address VARCHAR(42) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_auth_nonces_wallet ON auth_nonces (wallet_address);

CREATE TABLE IF NOT EXISTS escrow_orders (
  id VARCHAR(24) PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  category escrow_category_enum NOT NULL,
  seller_wallet VARCHAR(42) NOT NULL REFERENCES users(wallet_address),
  buyer_wallet VARCHAR(42) NOT NULL REFERENCES users(wallet_address),
  token_symbol token_symbol_enum NOT NULL,
  token_address VARCHAR(42),
  amount NUMERIC(24, 6) NOT NULL CHECK (amount > 0),
  protocol_fee_bps INTEGER NOT NULL DEFAULT 100 CHECK (protocol_fee_bps BETWEEN 0 AND 1000),
  state escrow_state_enum NOT NULL DEFAULT 'CREATED',
  chain_id INTEGER NOT NULL DEFAULT 80002,
  contract_address VARCHAR(42) NOT NULL,
  shipping_deadline_hours INTEGER NOT NULL DEFAULT 24 CHECK (shipping_deadline_hours >= 1),
  inspection_deadline_hours INTEGER NOT NULL DEFAULT 48 CHECK (inspection_deadline_hours >= 1),
  dispute_response_deadline_hours INTEGER NOT NULL DEFAULT 24 CHECK (dispute_response_deadline_hours >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  funded_at TIMESTAMPTZ,
  shipped_at TIMESTAMPTZ,
  disputed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  tracking_number VARCHAR(160),
  shipment_evidence_hash VARCHAR(128),
  dispute_reason TEXT,
  dispute_evidence_hash VARCHAR(128),
  dispute_bond_amount NUMERIC(24, 6) NOT NULL DEFAULT 0,
  CONSTRAINT ck_seller_buyer_distinct CHECK (seller_wallet <> buyer_wallet)
);
CREATE INDEX IF NOT EXISTS ix_escrow_seller ON escrow_orders (seller_wallet);
CREATE INDEX IF NOT EXISTS ix_escrow_buyer ON escrow_orders (buyer_wallet);
CREATE INDEX IF NOT EXISTS ix_escrow_state_created ON escrow_orders (state, created_at DESC);

CREATE TABLE IF NOT EXISTS escrow_events (
  id BIGSERIAL PRIMARY KEY,
  escrow_id VARCHAR(24) NOT NULL REFERENCES escrow_orders(id) ON DELETE CASCADE,
  event_type escrow_event_type_enum NOT NULL,
  actor_wallet VARCHAR(42) NOT NULL,
  tx_hash VARCHAR(66) NOT NULL UNIQUE,
  block_number BIGINT NOT NULL,
  note TEXT NOT NULL,
  payload_json JSONB,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS ix_escrow_events_order ON escrow_events (escrow_id, timestamp ASC);

CREATE TABLE IF NOT EXISTS dispute_resolutions (
  id BIGSERIAL PRIMARY KEY,
  escrow_id VARCHAR(24) NOT NULL UNIQUE REFERENCES escrow_orders(id) ON DELETE CASCADE,
  resolver_wallet VARCHAR(42) NOT NULL,
  resolution_method VARCHAR(40) NOT NULL,
  buyer_share_bps INTEGER NOT NULL CHECK (buyer_share_bps >= 0),
  seller_share_bps INTEGER NOT NULL CHECK (seller_share_bps >= 0),
  bond_disposition VARCHAR(60) NOT NULL,
  decision_note TEXT NOT NULL,
  resolved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT ck_bps_sum_10000 CHECK (buyer_share_bps + seller_share_bps = 10000)
);
