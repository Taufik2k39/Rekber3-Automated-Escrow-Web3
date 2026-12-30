import type {
  CreateEscrowInput,
  EscrowEvent,
  EscrowOrder,
  EscrowState,
  TokenSymbol,
  UserProfile,
  UserRole,
} from "@/src/types/escrow";

// Backend DTO shapes matching backend-python/models/schemas.py (snake_case)
export interface BackendUserDTO {
  wallet_address: string;
  display_name: string;
  email: string | null;
  bio: string | null;
  preferred_role: UserRole;
  rkb3_staked: string | number;
  reputation_score: number;
  is_authorized_resolver: boolean;
  created_at: string;
  updated_at: string;
}

export interface BackendEscrowEventDTO {
  id: number;
  escrow_id: string;
  event_type: EscrowEvent["type"];
  actor_wallet: string;
  tx_hash: string;
  block_number: number;
  note: string;
  timestamp: string;
}

export interface BackendEscrowOrderDTO {
  id: string;
  title: string;
  description: string;
  category: EscrowOrder["category"];
  seller_wallet: string;
  buyer_wallet: string;
  token_symbol: TokenSymbol;
  token_address: string | null;
  amount: string | number;
  protocol_fee_bps: number;
  state: EscrowState;
  chain_id: number;
  contract_address: string;
  shipping_deadline_hours: number;
  inspection_deadline_hours: number;
  dispute_response_deadline_hours: number;
  created_at: string;
  funded_at: string | null;
  shipped_at: string | null;
  disputed_at: string | null;
  completed_at: string | null;
  tracking_number: string | null;
  shipment_evidence_hash: string | null;
  dispute_reason: string | null;
  dispute_evidence_hash: string | null;
  dispute_bond_amount: string | number;
  events: BackendEscrowEventDTO[];
}

export interface BackendNonceDTO {
  wallet_address: string;
  nonce: string;
  message: string;
  expires_at: string;
}

export interface BackendAuthTokenDTO {
  access_token: string;
  token_type: string;
  is_new_user: boolean;
  user: BackendUserDTO | null;
}

export interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  status?: number;
}

// Token disimpan hanya di memori JS (bukan localStorage/sessionStorage) sesuai praktik keamanan.
let inMemoryAccessToken: string | null = null;

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function resolveApiBaseUrl(rawOverride?: string): string {
  const fromEnv =
    rawOverride ??
    (typeof import.meta !== "undefined" && import.meta.env
      ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
      : undefined);
  const cleaned = (fromEnv ?? "").trim().replace(/\/+$/, "");
  if (!cleaned) return "/api/v1";
  if (cleaned.endsWith("/api/v1")) return cleaned;
  return `${cleaned}/api/v1`;
}

function parseIsoMs(value: string | null): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function mapBackendUser(dto: BackendUserDTO): UserProfile {
  return {
    walletAddress: dto.wallet_address,
    displayName: dto.display_name,
    email: dto.email ?? "",
    bio: dto.bio ?? "",
    preferredRole: dto.preferred_role,
    rkb3Staked: Number(dto.rkb3_staked) || 0,
    reputationScore: dto.reputation_score,
    registeredAt: parseIsoMs(dto.created_at) ?? Date.now(),
  };
}

export function mapBackendEvent(dto: BackendEscrowEventDTO): EscrowEvent {
  return {
    id: `evt-db-${dto.id}`,
    escrowId: dto.escrow_id,
    type: dto.event_type,
    actor: dto.actor_wallet,
    txHash: dto.tx_hash,
    blockNumber: dto.block_number,
    timestamp: parseIsoMs(dto.timestamp) ?? Date.now(),
    note: dto.note,
  };
}

export function mapBackendOrder(dto: BackendEscrowOrderDTO): EscrowOrder {
  return {
    id: dto.id,
    title: dto.title,
    description: dto.description,
    category: dto.category,
    sellerAddress: dto.seller_wallet,
    buyerAddress: dto.buyer_wallet,
    token: dto.token_symbol,
    amount: Number(dto.amount),
    protocolFeeBps: dto.protocol_fee_bps,
    state: dto.state,
    createdAt: parseIsoMs(dto.created_at) ?? Date.now(),
    fundedAt: parseIsoMs(dto.funded_at),
    shippedAt: parseIsoMs(dto.shipped_at),
    disputedAt: parseIsoMs(dto.disputed_at),
    completedAt: parseIsoMs(dto.completed_at),
    shippingDeadlineHours: dto.shipping_deadline_hours,
    inspectionDeadlineHours: dto.inspection_deadline_hours,
    disputeResponseDeadlineHours: dto.dispute_response_deadline_hours,
    trackingNumber: dto.tracking_number,
    shipmentEvidenceHash: dto.shipment_evidence_hash,
    disputeReason: dto.dispute_reason,
    disputeEvidenceHash: dto.dispute_evidence_hash,
    disputeBondAmount: Number(dto.dispute_bond_amount) || 0,
    contractAddress: dto.contract_address,
    events: Array.isArray(dto.events) ? dto.events.map(mapBackendEvent) : [],
  };
}

export function toCreateEscrowPayload(
  input: Omit<CreateEscrowInput, "sellerAddress" | "rkb3Staked">,
  chainId: number
) {
  return {
    title: input.title,
    description: input.description,
    category: input.category,
    buyer_wallet: input.buyerAddress,
    token_symbol: input.token,
    amount: input.amount,
    shipping_deadline_hours: input.shippingDeadlineHours,
    inspection_deadline_hours: input.inspectionDeadlineHours,
    dispute_response_deadline_hours: input.disputeResponseDeadlineHours,
    chain_id: chainId,
  };
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 6000
): Promise<ApiResult<T>> {
  const baseUrl = resolveApiBaseUrl();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (inMemoryAccessToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${inMemoryAccessToken}`);
  }

  try {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });
    const text = await res.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    if (!res.ok) {
      const detail =
        json && typeof json === "object" && "detail" in json
          ? String((json as { detail: unknown }).detail)
          : `HTTP ${res.status}`;
      return { ok: false, error: detail, status: res.status };
    }
    return { ok: true, data: json as T, status: res.status };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === "AbortError"
        ? "Koneksi ke backend-python timeout."
        : "Server backend-python tidak terjangkau.";
    return { ok: false, error: msg };
  } finally {
    window.clearTimeout(timer);
  }
}

export const rekberApi = {
  async checkHealth(): Promise<boolean> {
    const res = await apiFetch<{ status: string; service: string }>(
      "/system/health",
      { method: "GET" },
      1200
    );
    return res.ok && res.data?.service === "rekber3-backend-python";
  },

  async requestNonce(walletAddress: string) {
    return apiFetch<BackendNonceDTO>("/auth/nonce", {
      method: "POST",
      body: JSON.stringify({ wallet_address: walletAddress }),
    });
  },

  async loginWithSignature(payload: {
    wallet_address: string;
    nonce: string;
    signature: string;
    chain_id: number;
  }) {
    const res = await apiFetch<BackendAuthTokenDTO>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (res.ok && res.data?.access_token) {
      setAccessToken(res.data.access_token);
    }
    return res;
  },

  async getProfile() {
    const res = await apiFetch<BackendUserDTO>("/auth/profile", { method: "GET" });
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendUser(res.data) };
  },

  async upsertProfile(input: {
    displayName: string;
    email: string;
    bio: string;
    preferredRole: UserRole;
  }) {
    const res = await apiFetch<BackendUserDTO>("/auth/profile", {
      method: "PUT",
      body: JSON.stringify({
        display_name: input.displayName,
        email: input.email || null,
        bio: input.bio || null,
        preferred_role: input.preferredRole,
      }),
    });
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendUser(res.data) };
  },

  async listEscrows() {
    const res = await apiFetch<BackendEscrowOrderDTO[]>("/escrows", { method: "GET" });
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: res.data.map(mapBackendOrder) };
  },

  async createEscrow(
    input: Omit<CreateEscrowInput, "sellerAddress" | "rkb3Staked">,
    chainId: number
  ) {
    const res = await apiFetch<BackendEscrowOrderDTO>("/escrows", {
      method: "POST",
      body: JSON.stringify(toCreateEscrowPayload(input, chainId)),
    });
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendOrder(res.data) };
  },

  async fundEscrow(escrowId: string) {
    const res = await apiFetch<BackendEscrowOrderDTO>(`/escrows/${escrowId}/fund`, {
      method: "POST",
      body: JSON.stringify({}),
    });
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendOrder(res.data) };
  },

  async claimShippingTimeoutRefund(escrowId: string) {
    const res = await apiFetch<BackendEscrowOrderDTO>(
      `/escrows/${escrowId}/shipping-timeout-refund`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendOrder(res.data) };
  },

  async confirmShipment(escrowId: string, trackingNumber: string) {
    const res = await apiFetch<BackendEscrowOrderDTO>(`/escrows/${escrowId}/ship`, {
      method: "POST",
      body: JSON.stringify({ tracking_number: trackingNumber }),
    });
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendOrder(res.data) };
  },

  async confirmReceipt(escrowId: string) {
    const res = await apiFetch<BackendEscrowOrderDTO>(
      `/escrows/${escrowId}/confirm-receipt`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendOrder(res.data) };
  },

  async claimAutoRelease(escrowId: string) {
    const res = await apiFetch<BackendEscrowOrderDTO>(
      `/escrows/${escrowId}/auto-release`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendOrder(res.data) };
  },

  async raiseDispute(escrowId: string, reason: string, evidenceHash: string) {
    const res = await apiFetch<BackendEscrowOrderDTO>(`/disputes/${escrowId}/raise`, {
      method: "POST",
      body: JSON.stringify({ reason, evidence_hash: evidenceHash }),
    });
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendOrder(res.data) };
  },

  async approveDisputeRefund(escrowId: string) {
    const res = await apiFetch<BackendEscrowOrderDTO>(
      `/disputes/${escrowId}/approve-refund`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendOrder(res.data) };
  },

  async claimDisputeTimeoutRefund(escrowId: string) {
    const res = await apiFetch<BackendEscrowOrderDTO>(
      `/disputes/${escrowId}/timeout-refund`,
      { method: "POST", body: JSON.stringify({}) }
    );
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendOrder(res.data) };
  },

  async resolveDisputeByArbiter(
    escrowId: string,
    payload: {
      buyerShareBps: number;
      sellerShareBps: number;
      decisionNote: string;
      returnBondToBuyer: boolean;
    }
  ) {
    const res = await apiFetch<BackendEscrowOrderDTO>(`/disputes/${escrowId}/resolve`, {
      method: "POST",
      body: JSON.stringify({
        buyer_share_bps: payload.buyerShareBps,
        seller_share_bps: payload.sellerShareBps,
        decision_note: payload.decisionNote,
        return_bond_to_buyer: payload.returnBondToBuyer,
      }),
    });
    if (!res.ok || !res.data) return { ok: false as const, error: res.error, status: res.status };
    return { ok: true as const, data: mapBackendOrder(res.data) };
  },
};
