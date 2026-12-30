import type {
  CreateEscrowInput,
  EscrowEvent,
  EscrowOrder,
  EscrowState,
  NetworkId,
  TokenSymbol,
  TransitionResult,
  UserProfile,
  WalletAccount,
} from "@/src/types/escrow";

export const HOUR_MS = 3600 * 1000;
export const BASE_PROTOCOL_FEE_BPS = 100; // 1.00%
export const DISPUTE_BOND_RATIO = 0.05; // 5% anti-spam dispute bond

export const SUPPORTED_NETWORKS: Record<
  NetworkId,
  { name: string; chainId: number; isSupported: boolean; gasAvgGwei: string; ttfSec: string; rpcLabel: string }
> = {
  "polygon-amoy": {
    name: "Polygon Amoy Testnet",
    chainId: 80002,
    isSupported: true,
    gasAvgGwei: "26.58 Gwei",
    ttfSec: "1.1s",
    rpcLabel: "Alchemy / Polygon RPC",
  },
  "polygon-mainnet": {
    name: "Polygon PoS Mainnet",
    chainId: 137,
    isSupported: true,
    gasAvgGwei: "28.40 Gwei",
    ttfSec: "1.8s",
    rpcLabel: "Infura / QuickNode",
  },
  "ethereum-mainnet": {
    name: "Ethereum L1 (Tidak Didukung)",
    chainId: 1,
    isSupported: false,
    gasAvgGwei: "18.20 Gwei (L1 Tinggi)",
    ttfSec: "12.0s",
    rpcLabel: "L1 Fallback",
  },
};

export const DEMO_WALLETS: WalletAccount[] = [
  {
    address: "0x71C7656EC7ab88b098defB751B7401B5f6d8976F",
    label: "Taufik (Seller Utama)",
    defaultRole: "SELLER",
    balances: { POL: 4850, USDC: 2400, USDT: 1500, RKB3: 18500 },
  },
  {
    address: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC",
    label: "Fransiskus (Buyer Utama)",
    defaultRole: "BUYER",
    balances: { POL: 6200, USDC: 5100, USDT: 3200, RKB3: 6500 },
  },
  {
    address: "0x90F79bf6EB2c4f870365E785982E1f101E93b906",
    label: "Gigih (Arbiter / Resolver)",
    defaultRole: "ARBITER",
    balances: { POL: 1920, USDC: 890, USDT: 640, RKB3: 45000 },
  },
];

export const RKB3_TOKENOMICS = [
  {
    category: "Ecosystem, Rewards & Dispute Pool",
    percent: 35,
    amount: "35.000.000 RKB3",
    vesting: "Rilis bertahap selama 48 bulan untuk insentif resolusi sengketa, program likuiditas, dan pertumbuhan ekosistem.",
  },
  {
    category: "Treasury & Protocol Development",
    percent: 25,
    amount: "25.000.000 RKB3",
    vesting: "Dikunci dan dirilis bertahap sesuai milestone pengembangan, audit keamanan, dan dana cadangan protokol.",
  },
  {
    category: "Team & Core Contributors",
    percent: 20,
    amount: "20.000.000 RKB3",
    vesting: "Cliff 12 bulan, lalu vesting linear 36 bulan untuk menyelaraskan komitmen jangka panjang.",
  },
  {
    category: "Community, Airdrop & Liquidity",
    percent: 12,
    amount: "12.000.000 RKB3",
    vesting: "Likuiditas awal DEX dan insentif partisipasi komunitas terverifikasi.",
  },
  {
    category: "Advisors & Strategic Partners",
    percent: 8,
    amount: "8.000.000 RKB3",
    vesting: "Cliff 6 bulan, lalu vesting linear 24 bulan.",
  },
];

export function shortAddress(address: string): string {
  if (!address || address.length < 10) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function isValidEvmAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address.trim());
}

export function normalizeAddress(address: string): string {
  return address.trim().toLowerCase();
}

export function computeDeterministicHash(seed: string): string {
  let h1 = 0xdeadbeef ^ seed.length;
  let h2 = 0x41c6ce57 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  const part1 = ((h1 >>> 0).toString(16)).padStart(8, "0");
  const part2 = ((h2 >>> 0).toString(16)).padStart(8, "0");
  const part3 = (((h1 ^ h2) >>> 0).toString(16)).padStart(8, "0");
  const part4 = (((h1 + h2) >>> 0).toString(16)).padStart(8, "0");
  return `0x${part1}${part2}${part3}${part4}${part1}${part2}`;
}

export function computeIpfsCid(label: string): string {
  const hex = computeDeterministicHash(label).slice(2, 34);
  return `QmRkb3${hex}`;
}

/**
 * Menghitung Protocol Fee berdasarkan stake RKB3 (Fee Rebate Utility).
 */
export function calculateProtocolFeeBps(rkb3Staked: number): number {
  if (rkb3Staked >= 25000) return 40; // 0.40% (60% rebate)
  if (rkb3Staked >= 10000) return 60; // 0.60% (40% rebate)
  if (rkb3Staked >= 2500) return 80; // 0.80% (20% rebate)
  return BASE_PROTOCOL_FEE_BPS; // 1.00% standard
}

export function calculatePayoutBreakdown(amount: number, protocolFeeBps: number) {
  const safeAmount = Math.max(0, amount);
  const feeAmount = Number(((safeAmount * protocolFeeBps) / 10000).toFixed(4));
  const netSellerAmount = Number((safeAmount - feeAmount).toFixed(4));
  return { feeAmount, netSellerAmount };
}

export function calculateDisputeBond(amount: number): number {
  return Number(Math.max(0.01, amount * DISPUTE_BOND_RATIO).toFixed(4));
}

export function getDeadlineTimestamp(order: EscrowOrder): {
  label: string;
  targetMs: number | null;
} {
  if (order.state === "FUNDED" && order.fundedAt !== null) {
    return {
      label: "Batas Konfirmasi Pengiriman (Shipping Deadline)",
      targetMs: order.fundedAt + order.shippingDeadlineHours * HOUR_MS,
    };
  }
  if (order.state === "SHIPPED" && order.shippedAt !== null) {
    return {
      label: "Batas Inspeksi Pembeli (Inspection Deadline)",
      targetMs: order.shippedAt + order.inspectionDeadlineHours * HOUR_MS,
    };
  }
  if (order.state === "DISPUTED" && order.disputedAt !== null) {
    return {
      label: "Batas Respons Penjual (Dispute Response Deadline)",
      targetMs: order.disputedAt + order.disputeResponseDeadlineHours * HOUR_MS,
    };
  }
  return { label: "Tidak ada timelock aktif", targetMs: null };
}

export function formatRemainingDuration(targetMs: number | null, nowMs: number): {
  text: string;
  isExpired: boolean;
} {
  if (targetMs === null) return { text: "—", isExpired: false };
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    const overHours = Math.floor(Math.abs(diff) / HOUR_MS);
    const overMins = Math.floor((Math.abs(diff) % HOUR_MS) / 60000);
    return {
      text: overHours > 0 ? `Lewat ${overHours}j ${overMins}m` : `Lewat ${overMins}m`,
      isExpired: true,
    };
  }
  const hours = Math.floor(diff / HOUR_MS);
  const mins = Math.floor((diff % HOUR_MS) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return { text: `${days}h ${remHours}j ${mins}m`, isExpired: false };
  }
  return { text: `${hours}j ${mins}m ${secs}d`, isExpired: false };
}

export function getEscrowPermissions(order: EscrowOrder, actorAddress: string, nowMs: number) {
  const actor = normalizeAddress(actorAddress);
  const isSeller = actor === normalizeAddress(order.sellerAddress);
  const isBuyer = actor === normalizeAddress(order.buyerAddress);
  const isArbiter = DEMO_WALLETS.some(
    (w) => w.defaultRole === "ARBITER" && normalizeAddress(w.address) === actor
  );

  const shippingExpired =
    order.state === "FUNDED" &&
    order.fundedAt !== null &&
    nowMs > order.fundedAt + order.shippingDeadlineHours * HOUR_MS;

  const inspectionActive =
    order.state === "SHIPPED" &&
    order.shippedAt !== null &&
    nowMs <= order.shippedAt + order.inspectionDeadlineHours * HOUR_MS;

  const inspectionExpired =
    order.state === "SHIPPED" &&
    order.shippedAt !== null &&
    nowMs > order.shippedAt + order.inspectionDeadlineHours * HOUR_MS;

  const disputeResponseExpired =
    order.state === "DISPUTED" &&
    order.disputedAt !== null &&
    nowMs > order.disputedAt + order.disputeResponseDeadlineHours * HOUR_MS;

  return {
    isSeller,
    isBuyer,
    isArbiter,
    canFund: isBuyer && order.state === "CREATED", // UI-04
    canClaimShippingTimeoutRefund: isBuyer && shippingExpired, // UI-05 (Rule 1)
    canConfirmShipment: isSeller && order.state === "FUNDED", // UI-06
    canConfirmReceipt: isBuyer && order.state === "SHIPPED", // UI-07 (Rule 2)
    canClaimAutoRelease: (isBuyer || isSeller) && inspectionExpired, // UI-08 (Rule 3)
    canRaiseDispute: isBuyer && inspectionActive, // UI-09 (Rule 4)
    canApproveRefund: isSeller && order.state === "DISPUTED", // UI-10 (Rule 5)
    canClaimDisputeTimeoutRefund: isBuyer && disputeResponseExpired, // UI-11 (Rule 6)
    canResolveDispute: isArbiter && order.state === "DISPUTED", // backend resolveDispute
  };
}

function makeEvent(
  escrowId: string,
  type: EscrowEvent["type"],
  actor: string,
  timestamp: number,
  note: string,
  blockOffset = 1
): EscrowEvent {
  const id = `evt-${escrowId}-${type}-${timestamp}`;
  return {
    id,
    escrowId,
    type,
    actor,
    timestamp,
    txHash: computeDeterministicHash(id),
    blockNumber: 64289100 + blockOffset,
    note,
  };
}

/**
 * UI-03: Buat Transaksi Escrow (Seller) -> state CREATED
 */
export function createEscrowOrder(
  input: CreateEscrowInput,
  nowMs: number,
  nextIndex: number
): TransitionResult {
  if (!input.title.trim()) return { ok: false, error: "Judul barang/jasa wajib diisi." };
  if (!isValidEvmAddress(input.sellerAddress)) {
    return { ok: false, error: "Alamat wallet penjual tidak valid (harus 0x + 40 hex)." };
  }
  if (!isValidEvmAddress(input.buyerAddress)) {
    return { ok: false, error: "Alamat wallet pembeli tidak valid (harus 0x + 40 hex)." };
  }
  if (normalizeAddress(input.sellerAddress) === normalizeAddress(input.buyerAddress)) {
    return { ok: false, error: "Alamat pembeli dan penjual tidak boleh sama." };
  }
  if (!(input.amount > 0)) {
    return { ok: false, error: "Nominal harga escrow harus lebih besar dari 0." };
  }
  if (
    input.shippingDeadlineHours < 1 ||
    input.inspectionDeadlineHours < 1 ||
    input.disputeResponseDeadlineHours < 1
  ) {
    return { ok: false, error: "Durasi setiap deadline minimal 1 jam." };
  }

  const id = `RKB-${String(nextIndex).padStart(4, "0")}`;
  const protocolFeeBps = calculateProtocolFeeBps(input.rkb3Staked ?? 0);
  const event = makeEvent(
    id,
    "OrderCreated",
    input.sellerAddress,
    nowMs,
    `Kontrak escrow dibuat: ${input.amount} ${input.token} (Fee ${(protocolFeeBps / 100).toFixed(2)}%)`,
    nextIndex * 11
  );

  const order: EscrowOrder = {
    id,
    title: input.title.trim(),
    description: input.description.trim() || "Transaksi aset digital terproteksi smart contract Rekber3.",
    category: input.category,
    sellerAddress: input.sellerAddress.trim(),
    buyerAddress: input.buyerAddress.trim(),
    token: input.token,
    amount: Number(input.amount),
    protocolFeeBps,
    state: "CREATED",
    createdAt: nowMs,
    fundedAt: null,
    shippedAt: null,
    disputedAt: null,
    completedAt: null,
    shippingDeadlineHours: Math.round(input.shippingDeadlineHours),
    inspectionDeadlineHours: Math.round(input.inspectionDeadlineHours),
    disputeResponseDeadlineHours: Math.round(input.disputeResponseDeadlineHours),
    trackingNumber: null,
    shipmentEvidenceHash: null,
    disputeReason: null,
    disputeEvidenceHash: null,
    disputeBondAmount: 0,
    contractAddress: computeDeterministicHash(`contract-${id}`).slice(0, 42),
    events: [event],
  };

  return { ok: true, order, event };
}

/**
 * UI-04: Pendanaan / Kunci Dana (Buyer) -> CREATED => FUNDED
 */
export function fundEscrowOrder(order: EscrowOrder, actor: string, nowMs: number): TransitionResult {
  if (order.state !== "CREATED") {
    return { ok: false, error: `Dana hanya dapat dikunci saat status CREATED (saat ini: ${order.state}).` };
  }
  if (normalizeAddress(actor) !== normalizeAddress(order.buyerAddress)) {
    return { ok: false, error: "Akses ditolak: hanya Buyer terdaftar yang dapat mendanai escrow (onlyBuyer)." };
  }
  const event = makeEvent(
    order.id,
    "FundsLocked",
    actor,
    nowMs,
    `Dana ${order.amount} ${order.token} terkunci non-custodial di smart contract.`,
    order.events.length * 9 + 5
  );
  return {
    ok: true,
    event,
    order: {
      ...order,
      state: "FUNDED",
      fundedAt: nowMs,
      events: [...order.events, event],
    },
  };
}

/**
 * UI-05: Klaim Refund Timeout Pengiriman (Rule 1 - Buyer) -> FUNDED => REFUNDED
 */
export function claimShippingTimeoutRefund(
  order: EscrowOrder,
  actor: string,
  nowMs: number
): TransitionResult {
  if (order.state !== "FUNDED" || order.fundedAt === null) {
    return { ok: false, error: "Refund timeout pengiriman hanya berlaku pada status FUNDED." };
  }
  if (normalizeAddress(actor) !== normalizeAddress(order.buyerAddress)) {
    return { ok: false, error: "Akses ditolak: hanya Buyer yang dapat mengklaim auto-refund (onlyBuyer)." };
  }
  const deadline = order.fundedAt + order.shippingDeadlineHours * HOUR_MS;
  if (nowMs <= deadline) {
    return { ok: false, error: "Shipping Deadline belum terlewati." };
  }
  const event = makeEvent(
    order.id,
    "RefundIssued",
    actor,
    nowMs,
    `Auto-refund Rule 1: Penjual melewati batas kirim. ${order.amount} ${order.token} dikembalikan penuh ke Buyer.`,
    order.events.length * 9 + 12
  );
  return {
    ok: true,
    event,
    order: {
      ...order,
      state: "REFUNDED",
      completedAt: nowMs,
      events: [...order.events, event],
    },
  };
}

/**
 * UI-06: Konfirmasi Pengiriman (Seller) -> FUNDED => SHIPPED
 */
export function confirmShipmentOrder(
  order: EscrowOrder,
  actor: string,
  trackingNumber: string,
  nowMs: number
): TransitionResult {
  if (order.state !== "FUNDED") {
    return { ok: false, error: `Pengiriman hanya dapat dikonfirmasi saat status FUNDED (saat ini: ${order.state}).` };
  }
  if (normalizeAddress(actor) !== normalizeAddress(order.sellerAddress)) {
    return { ok: false, error: "Akses ditolak: hanya Seller yang dapat mengonfirmasi pengiriman (onlySeller)." };
  }
  const trimmedTracking = trackingNumber.trim() || `ONCHAIN-PROOF-${order.id}`;
  const evidenceHash = computeIpfsCid(`${order.id}-${trimmedTracking}-${nowMs}`);
  const event = makeEvent(
    order.id,
    "ItemShipped",
    actor,
    nowMs,
    `Bukti kirim dicatat (${trimmedTracking}). Timelock inspeksi ${order.inspectionDeadlineHours} jam dimulai.`,
    order.events.length * 9 + 15
  );
  return {
    ok: true,
    event,
    order: {
      ...order,
      state: "SHIPPED",
      shippedAt: nowMs,
      trackingNumber: trimmedTracking,
      shipmentEvidenceHash: evidenceHash,
      events: [...order.events, event],
    },
  };
}

/**
 * UI-07: Konfirmasi Penerimaan (Rule 2 - Buyer) -> SHIPPED => COMPLETED
 */
export function confirmReceiptOrder(
  order: EscrowOrder,
  actor: string,
  nowMs: number
): TransitionResult {
  if (order.state !== "SHIPPED") {
    return { ok: false, error: "Konfirmasi penerimaan hanya berlaku saat status SHIPPED." };
  }
  if (normalizeAddress(actor) !== normalizeAddress(order.buyerAddress)) {
    return { ok: false, error: "Akses ditolak: hanya Buyer yang dapat mengonfirmasi penerimaan (onlyBuyer)." };
  }
  const { feeAmount, netSellerAmount } = calculatePayoutBreakdown(order.amount, order.protocolFeeBps);
  const event = makeEvent(
    order.id,
    "FundsReleased",
    actor,
    nowMs,
    `Rule 2 terpenuhi: ${netSellerAmount} ${order.token} dilepas ke Seller (fee protokol: ${feeAmount} ${order.token}).`,
    order.events.length * 9 + 21
  );
  return {
    ok: true,
    event,
    order: {
      ...order,
      state: "COMPLETED",
      completedAt: nowMs,
      events: [...order.events, event],
    },
  };
}

/**
 * UI-08: Klaim Auto-Release Timeout (Rule 3 - Buyer / Seller) -> SHIPPED => COMPLETED
 */
export function claimAutoReleaseOrder(
  order: EscrowOrder,
  actor: string,
  nowMs: number
): TransitionResult {
  if (order.state !== "SHIPPED" || order.shippedAt === null) {
    return { ok: false, error: "Auto-release hanya berlaku saat status SHIPPED." };
  }
  const isParticipant =
    normalizeAddress(actor) === normalizeAddress(order.buyerAddress) ||
    normalizeAddress(actor) === normalizeAddress(order.sellerAddress);
  if (!isParticipant) {
    return { ok: false, error: "Hanya pihak transaksi (Buyer/Seller) yang dapat memicu auto-release." };
  }
  const deadline = order.shippedAt + order.inspectionDeadlineHours * HOUR_MS;
  if (nowMs <= deadline) {
    return { ok: false, error: "Inspection Deadline belum terlewati." };
  }
  const { feeAmount, netSellerAmount } = calculatePayoutBreakdown(order.amount, order.protocolFeeBps);
  const event = makeEvent(
    order.id,
    "FundsReleased",
    actor,
    nowMs,
    `Auto-release Rule 3: Masa inspeksi berakhir tanpa sengketa. ${netSellerAmount} ${order.token} dikirim ke Seller (fee: ${feeAmount}).`,
    order.events.length * 9 + 25
  );
  return {
    ok: true,
    event,
    order: {
      ...order,
      state: "COMPLETED",
      completedAt: nowMs,
      events: [...order.events, event],
    },
  };
}

/**
 * UI-09: Ajukan Sengketa / Dispute (Rule 4 - Buyer) -> SHIPPED => DISPUTED
 */
export function raiseDisputeOrder(
  order: EscrowOrder,
  actor: string,
  reason: string,
  evidenceLabel: string,
  nowMs: number
): TransitionResult {
  if (order.state !== "SHIPPED" || order.shippedAt === null) {
    return { ok: false, error: "Sengketa hanya dapat diajukan saat status SHIPPED." };
  }
  if (normalizeAddress(actor) !== normalizeAddress(order.buyerAddress)) {
    return { ok: false, error: "Akses ditolak: hanya Buyer yang dapat membuka sengketa (onlyBuyer)." };
  }
  const deadline = order.shippedAt + order.inspectionDeadlineHours * HOUR_MS;
  if (nowMs > deadline) {
    return { ok: false, error: "Masa inspeksi sudah berakhir; sengketa tidak dapat diajukan." };
  }
  if (!reason.trim()) {
    return { ok: false, error: "Alasan ketidaksesuaian barang/jasa wajib dijelaskan." };
  }
  const evidenceHash = computeIpfsCid(evidenceLabel.trim() || `${order.id}-${reason}-${nowMs}`);
  const disputeBondAmount = calculateDisputeBond(order.amount);
  const event = makeEvent(
    order.id,
    "DisputeRaised",
    actor,
    nowMs,
    `Rule 4: Transaksi dibekukan & auto-release ditangguhkan. Bond: ${disputeBondAmount} ${order.token}. Bukti IPFS: ${evidenceHash.slice(0, 14)}…`,
    order.events.length * 9 + 30
  );
  return {
    ok: true,
    event,
    order: {
      ...order,
      state: "DISPUTED",
      disputedAt: nowMs,
      disputeReason: reason.trim(),
      disputeEvidenceHash: evidenceHash,
      disputeBondAmount,
      events: [...order.events, event],
    },
  };
}

/**
 * UI-10: Persetujuan Refund Sengketa (Rule 5 - Seller) -> DISPUTED => RESOLVED_REFUNDED
 */
export function approveDisputeRefundOrder(
  order: EscrowOrder,
  actor: string,
  nowMs: number
): TransitionResult {
  if (order.state !== "DISPUTED") {
    return { ok: false, error: "Persetujuan refund sengketa hanya berlaku saat status DISPUTED." };
  }
  if (normalizeAddress(actor) !== normalizeAddress(order.sellerAddress)) {
    return { ok: false, error: "Akses ditolak: hanya Seller yang dapat menyetujui refund sengketa (onlySeller)." };
  }
  const event = makeEvent(
    order.id,
    "RefundIssued",
    actor,
    nowMs,
    `Rule 5: Penjual menyetujui refund sengketa. Dana penuh ${order.amount} ${order.token} + disputeBond (${order.disputeBondAmount}) dikembalikan ke Buyer.`,
    order.events.length * 9 + 35
  );
  return {
    ok: true,
    event,
    order: {
      ...order,
      state: "RESOLVED_REFUNDED",
      completedAt: nowMs,
      events: [...order.events, event],
    },
  };
}

/**
 * UI-11: Klaim Refund Timeout Sengketa (Rule 6 - Buyer) -> DISPUTED => RESOLVED_REFUNDED
 */
export function claimDisputeTimeoutRefundOrder(
  order: EscrowOrder,
  actor: string,
  nowMs: number
): TransitionResult {
  if (order.state !== "DISPUTED" || order.disputedAt === null) {
    return { ok: false, error: "Klaim timeout sengketa hanya berlaku saat status DISPUTED." };
  }
  if (normalizeAddress(actor) !== normalizeAddress(order.buyerAddress)) {
    return { ok: false, error: "Akses ditolak: hanya Buyer yang dapat mengklaim refund timeout sengketa (onlyBuyer)." };
  }
  const deadline = order.disputedAt + order.disputeResponseDeadlineHours * HOUR_MS;
  if (nowMs <= deadline) {
    return { ok: false, error: "Dispute Response Deadline belum terlewati." };
  }
  const event = makeEvent(
    order.id,
    "DisputeResolved",
    actor,
    nowMs,
    `Rule 6: Penjual tidak merespons hingga tenggat habis. ${order.amount} ${order.token} + disputeBond dikembalikan otomatis ke Buyer.`,
    order.events.length * 9 + 40
  );
  return {
    ok: true,
    event,
    order: {
      ...order,
      state: "RESOLVED_REFUNDED",
      completedAt: nowMs,
      events: [...order.events, event],
    },
  };
}

/**
 * Resolusi kuorum arbiter (onlyAuthorizedResolver): buyerShareBps + sellerShareBps == 10000
 */
export function resolveDisputeByArbiterOrder(
  order: EscrowOrder,
  actor: string,
  buyerShareBps: number,
  sellerShareBps: number,
  decisionNote: string,
  returnBondToBuyer: boolean,
  nowMs: number
): TransitionResult {
  if (order.state !== "DISPUTED") {
    return { ok: false, error: "Resolusi arbiter hanya berlaku saat status DISPUTED." };
  }
  const isArbiter = DEMO_WALLETS.some(
    (w) => w.defaultRole === "ARBITER" && normalizeAddress(w.address) === normalizeAddress(actor)
  );
  if (!isArbiter) {
    return { ok: false, error: "Akses ditolak: hanya Resolver / Arbiter terotorisasi (onlyAuthorizedResolver)." };
  }
  if (buyerShareBps < 0 || sellerShareBps < 0 || buyerShareBps + sellerShareBps !== 10000) {
    return { ok: false, error: "Validasi gagal: buyerShareBps + sellerShareBps wajib == 10000." };
  }
  if (!decisionNote.trim()) {
    return { ok: false, error: "Catatan keputusan arbiter wajib diisi." };
  }
  const nextState: EscrowState = buyerShareBps >= sellerShareBps ? "RESOLVED_REFUNDED" : "COMPLETED";
  const bondAction = returnBondToBuyer ? "dikembalikan ke Buyer" : "dipotong ke Dispute Pool";
  const event = makeEvent(
    order.id,
    "DisputeResolved",
    actor,
    nowMs,
    `Resolusi Arbiter: Buyer ${(buyerShareBps / 100).toFixed(0)}% / Seller ${(sellerShareBps / 100).toFixed(0)}% • Bond ${bondAction}. ${decisionNote.trim()}`,
    order.events.length * 9 + 45
  );
  return {
    ok: true,
    event,
    order: {
      ...order,
      state: nextState,
      completedAt: nowMs,
      events: [...order.events, event],
    },
  };
}

export function getStateMeta(state: EscrowState): {
  label: string;
  shortLabel: string;
  tone: string;
  dotColor: string;
} {
  switch (state) {
    case "CREATED":
      return {
        label: "CREATED (Menunggu Dana)",
        shortLabel: "CREATED",
        tone: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
        dotColor: "bg-indigo-500",
      };
    case "FUNDED":
      return {
        label: "LOCKED / FUNDED",
        shortLabel: "FUNDED",
        tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
        dotColor: "bg-emerald-500",
      };
    case "SHIPPED":
      return {
        label: "SHIPPED (Masa Inspeksi)",
        shortLabel: "SHIPPED",
        tone: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
        dotColor: "bg-amber-500",
      };
    case "COMPLETED":
      return {
        label: "COMPLETED (Dana Dilepas)",
        shortLabel: "COMPLETED",
        tone: "bg-teal-500/15 text-teal-800 dark:text-teal-300 border-teal-500/30",
        dotColor: "bg-teal-500",
      };
    case "REFUNDED":
      return {
        label: "REFUNDED (Timeout Kirim)",
        shortLabel: "REFUNDED",
        tone: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
        dotColor: "bg-rose-500",
      };
    case "DISPUTED":
      return {
        label: "DISPUTED (Dibekukan)",
        shortLabel: "DISPUTED",
        tone: "bg-orange-500/15 text-orange-800 dark:text-orange-300 border-orange-500/30",
        dotColor: "bg-orange-500",
      };
    case "RESOLVED_REFUNDED":
      return {
        label: "RESOLVED - REFUNDED",
        shortLabel: "RESOLVED",
        tone: "bg-fuchsia-500/15 text-fuchsia-800 dark:text-fuchsia-300 border-fuchsia-500/30",
        dotColor: "bg-fuchsia-500",
      };
  }
}

export function formatTokenAmount(amount: number, token: TokenSymbol): string {
  return `${amount.toLocaleString("id-ID", { maximumFractionDigits: 4 })} ${token}`;
}

export function createSeedOrders(baseNowMs: number): EscrowOrder[] {
  const seller = DEMO_WALLETS[0].address;
  const buyer = DEMO_WALLETS[1].address;

  const order1: EscrowOrder = {
    id: "RKB-0001",
    title: "Koleksi NFT Genesis Garuda #042 (ERC-721)",
    description:
      "Transfer kepemilikan aset NFT edisi terbatas beserta file master high-res dan sertifikat keaslian metadata IPFS.",
    category: "NFT_DIGITAL",
    sellerAddress: seller,
    buyerAddress: buyer,
    token: "POL",
    amount: 1250,
    protocolFeeBps: 60,
    state: "SHIPPED",
    createdAt: baseNowMs - 30 * HOUR_MS,
    fundedAt: baseNowMs - 26 * HOUR_MS,
    shippedAt: baseNowMs - 10 * HOUR_MS,
    disputedAt: null,
    completedAt: null,
    shippingDeadlineHours: 24,
    inspectionDeadlineHours: 48,
    disputeResponseDeadlineHours: 24,
    trackingNumber: "TX-ERC721-0x9A81F…C2E4",
    shipmentEvidenceHash: computeIpfsCid("genesis-garuda-042-shipment"),
    disputeReason: null,
    disputeEvidenceHash: null,
    disputeBondAmount: 0,
    contractAddress: computeDeterministicHash("contract-RKB-0001").slice(0, 42),
    events: [
      makeEvent("RKB-0001", "OrderCreated", seller, baseNowMs - 30 * HOUR_MS, "Kontrak escrow NFT dibuat: 1.250 POL.", 1),
      makeEvent("RKB-0001", "FundsLocked", buyer, baseNowMs - 26 * HOUR_MS, "Dana 1.250 POL terkunci aman di kontrak.", 4),
      makeEvent("RKB-0001", "ItemShipped", seller, baseNowMs - 10 * HOUR_MS, "Bukti transfer NFT dicatat on-chain. Timelock inspeksi 48j aktif.", 8),
    ],
  };

  const order2: EscrowOrder = {
    id: "RKB-0002",
    title: "Audit Keamanan Smart Contract Solidity v0.8.24",
    description:
      "Paket audit ReentrancyGuard, Checks-Effects-Interactions, gas profiling, dan laporan PDF lengkap di Polygon Amoy.",
    category: "FREELANCE_SERVICE",
    sellerAddress: seller,
    buyerAddress: buyer,
    token: "USDC",
    amount: 650,
    protocolFeeBps: 60,
    state: "CREATED",
    createdAt: baseNowMs - 4 * HOUR_MS,
    fundedAt: null,
    shippedAt: null,
    disputedAt: null,
    completedAt: null,
    shippingDeadlineHours: 24,
    inspectionDeadlineHours: 48,
    disputeResponseDeadlineHours: 24,
    trackingNumber: null,
    shipmentEvidenceHash: null,
    disputeReason: null,
    disputeEvidenceHash: null,
    disputeBondAmount: 0,
    contractAddress: computeDeterministicHash("contract-RKB-0002").slice(0, 42),
    events: [
      makeEvent("RKB-0002", "OrderCreated", seller, baseNowMs - 4 * HOUR_MS, "Order jasa audit dibuat: 650 USDC menunggu pendanaan Buyer.", 12),
    ],
  };

  const order3: EscrowOrder = {
    id: "RKB-0003",
    title: "Source Code Marketplace Web3 + Subgraph Indexer",
    description:
      "Repositori frontend & skema The Graph untuk indexing event EscrowCreated, FundsLocked, dan DisputeRaised.",
    category: "DOMAIN_CODE",
    sellerAddress: seller,
    buyerAddress: buyer,
    token: "USDT",
    amount: 420,
    protocolFeeBps: 100,
    state: "FUNDED",
    createdAt: baseNowMs - 20 * HOUR_MS,
    fundedAt: baseNowMs - 18 * HOUR_MS,
    shippedAt: null,
    disputedAt: null,
    completedAt: null,
    shippingDeadlineHours: 24,
    inspectionDeadlineHours: 36,
    disputeResponseDeadlineHours: 24,
    trackingNumber: null,
    shipmentEvidenceHash: null,
    disputeReason: null,
    disputeEvidenceHash: null,
    disputeBondAmount: 0,
    contractAddress: computeDeterministicHash("contract-RKB-0003").slice(0, 42),
    events: [
      makeEvent("RKB-0003", "OrderCreated", seller, baseNowMs - 20 * HOUR_MS, "Order source code dibuat: 420 USDT.", 17),
      makeEvent("RKB-0003", "FundsLocked", buyer, baseNowMs - 18 * HOUR_MS, "Dana 420 USDT terkunci. Menunggu konfirmasi pengiriman Seller.", 20),
    ],
  };

  const order4: EscrowOrder = {
    id: "RKB-0004",
    title: "Lisensi Dataset Digital & Metadata Koleksi 3D",
    description:
      "Paket 100 model GLB terkompresi beserta JSON metadata ERC-1155. Pembeli melaporkan ketidaksesuaian resolusi tekstur.",
    category: "NFT_DIGITAL",
    sellerAddress: seller,
    buyerAddress: buyer,
    token: "POL",
    amount: 800,
    protocolFeeBps: 80,
    state: "DISPUTED",
    createdAt: baseNowMs - 55 * HOUR_MS,
    fundedAt: baseNowMs - 50 * HOUR_MS,
    shippedAt: baseNowMs - 32 * HOUR_MS,
    disputedAt: baseNowMs - 16 * HOUR_MS,
    completedAt: null,
    shippingDeadlineHours: 24,
    inspectionDeadlineHours: 48,
    disputeResponseDeadlineHours: 24,
    trackingNumber: "IPFS-PACK-GLB-8812",
    shipmentEvidenceHash: computeIpfsCid("dataset-3d-glb-pack"),
    disputeReason:
      "24 dari 100 file tekstur memiliki resolusi 512px (tidak sesuai kesepakatan 4K PBR pada deskripsi order).",
    disputeEvidenceHash: computeIpfsCid("dispute-screenshot-comparison-004"),
    disputeBondAmount: calculateDisputeBond(800),
    contractAddress: computeDeterministicHash("contract-RKB-0004").slice(0, 42),
    events: [
      makeEvent("RKB-0004", "OrderCreated", seller, baseNowMs - 55 * HOUR_MS, "Order lisensi dataset dibuat: 800 POL.", 22),
      makeEvent("RKB-0004", "FundsLocked", buyer, baseNowMs - 50 * HOUR_MS, "Dana 800 POL terkunci.", 25),
      makeEvent("RKB-0004", "ItemShipped", seller, baseNowMs - 32 * HOUR_MS, "Link paket IPFS dikirimkan.", 29),
      makeEvent("RKB-0004", "DisputeRaised", buyer, baseNowMs - 16 * HOUR_MS, "Buyer membuka sengketa dengan disputeBond 40 POL & evidenceHash IPFS.", 34),
    ],
  };

  const order5: EscrowOrder = {
    id: "RKB-0005",
    title: "Domain Premium rekberweb3.eth (ENS Record)",
    description: "Transfer kepemilikan penuh ENS name beserta konfigurasi resolver utama ke wallet pembeli.",
    category: "DOMAIN_CODE",
    sellerAddress: seller,
    buyerAddress: buyer,
    token: "USDC",
    amount: 320,
    protocolFeeBps: 60,
    state: "COMPLETED",
    createdAt: baseNowMs - 120 * HOUR_MS,
    fundedAt: baseNowMs - 118 * HOUR_MS,
    shippedAt: baseNowMs - 102 * HOUR_MS,
    disputedAt: null,
    completedAt: baseNowMs - 90 * HOUR_MS,
    shippingDeadlineHours: 24,
    inspectionDeadlineHours: 48,
    disputeResponseDeadlineHours: 24,
    trackingNumber: "ENS-TX-0x41D2…88B1",
    shipmentEvidenceHash: computeIpfsCid("ens-transfer-rekberweb3"),
    disputeReason: null,
    disputeEvidenceHash: null,
    disputeBondAmount: 0,
    contractAddress: computeDeterministicHash("contract-RKB-0005").slice(0, 42),
    events: [
      makeEvent("RKB-0005", "OrderCreated", seller, baseNowMs - 120 * HOUR_MS, "Order transfer ENS dibuat: 320 USDC.", 36),
      makeEvent("RKB-0005", "FundsLocked", buyer, baseNowMs - 118 * HOUR_MS, "Dana 320 USDC terkunci.", 39),
      makeEvent("RKB-0005", "ItemShipped", seller, baseNowMs - 102 * HOUR_MS, "Ownership ENS ditransfer ke Buyer.", 42),
      makeEvent("RKB-0005", "FundsReleased", buyer, baseNowMs - 90 * HOUR_MS, "Rule 2 selesai: 318.08 USDC dilepas ke Seller (fee: 1.92 USDC).", 46),
    ],
  };

  return [order1, order2, order3, order4, order5];
}

export function createSeedProfiles(baseNowMs: number): Record<string, UserProfile> {
  return {
    [normalizeAddress(DEMO_WALLETS[0].address)]: {
      walletAddress: DEMO_WALLETS[0].address,
      displayName: "Taufik Ismail",
      email: "t.ismail@students.amikom.ac.id",
      bio: "Core Builder & Seller terverifikasi di ekosistem escrow Polygon Layer 2 Rekber3.",
      preferredRole: "SELLER",
      rkb3Staked: 18500,
      reputationScore: 98,
      registeredAt: baseNowMs - 720 * HOUR_MS,
    },
    [normalizeAddress(DEMO_WALLETS[2].address)]: {
      walletAddress: DEMO_WALLETS[2].address,
      displayName: "Gigih Putra Handika",
      email: "arbiter@rekber3.io",
      bio: "Resolver sengketa independen dengan stake RKB3 aktif di Dispute Pool.",
      preferredRole: "ARBITER",
      rkb3Staked: 45000,
      reputationScore: 99,
      registeredAt: baseNowMs - 600 * HOUR_MS,
    },
  };
}
