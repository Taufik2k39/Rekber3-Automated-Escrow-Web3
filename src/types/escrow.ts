export type EscrowState =
  | "CREATED"
  | "FUNDED"
  | "SHIPPED"
  | "COMPLETED"
  | "REFUNDED"
  | "DISPUTED"
  | "RESOLVED_REFUNDED";

export type TokenSymbol = "POL" | "USDC" | "USDT" | "RKB3";

export type NetworkId = "polygon-mainnet" | "polygon-amoy" | "ethereum-mainnet";

export type UserRole = "BUYER" | "SELLER" | "ARBITER";

export type EscrowEventType =
  | "OrderCreated"
  | "FundsLocked"
  | "ItemShipped"
  | "FundsReleased"
  | "RefundIssued"
  | "DisputeRaised"
  | "DisputeResolved";

export interface EscrowEvent {
  id: string;
  escrowId: string;
  type: EscrowEventType;
  actor: string;
  txHash: string;
  blockNumber: number;
  timestamp: number;
  note: string;
}

export interface EscrowOrder {
  id: string;
  title: string;
  description: string;
  category: "NFT_DIGITAL" | "HARDWARE_TECH" | "FREELANCE_SERVICE" | "DOMAIN_CODE";
  sellerAddress: string;
  buyerAddress: string;
  token: TokenSymbol;
  amount: number;
  protocolFeeBps: number; // e.g., 100 = 1.00%
  state: EscrowState;
  createdAt: number; // unix ms
  fundedAt: number | null;
  shippedAt: number | null;
  disputedAt: number | null;
  completedAt: number | null;
  // Deadlines in hours (from previous stage timestamp)
  shippingDeadlineHours: number;
  inspectionDeadlineHours: number;
  disputeResponseDeadlineHours: number;
  // Off-chain / IPFS proof references
  trackingNumber: string | null;
  shipmentEvidenceHash: string | null;
  disputeReason: string | null;
  disputeEvidenceHash: string | null;
  disputeBondAmount: number;
  contractAddress: string;
  events: EscrowEvent[];
}

export interface WalletAccount {
  address: string;
  label: string;
  defaultRole: UserRole;
  balances: Record<TokenSymbol, number>;
}

export interface UserProfile {
  walletAddress: string;
  displayName: string;
  email: string;
  bio: string;
  preferredRole: UserRole;
  rkb3Staked: number;
  reputationScore: number;
  registeredAt: number;
}

export interface CreateEscrowInput {
  title: string;
  description: string;
  category: EscrowOrder["category"];
  sellerAddress: string;
  buyerAddress: string;
  token: TokenSymbol;
  amount: number;
  shippingDeadlineHours: number;
  inspectionDeadlineHours: number;
  disputeResponseDeadlineHours: number;
  rkb3Staked?: number;
}

export interface TransitionResult {
  ok: boolean;
  error?: string;
  order?: EscrowOrder;
  event?: EscrowEvent;
}
