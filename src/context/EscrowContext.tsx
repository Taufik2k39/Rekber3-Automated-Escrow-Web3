import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { rekberApi, setAccessToken } from "@/src/lib/api-client";
import {
  DEMO_WALLETS,
  HOUR_MS,
  SUPPORTED_NETWORKS,
  approveDisputeRefundOrder,
  claimAutoReleaseOrder,
  claimDisputeTimeoutRefundOrder,
  claimShippingTimeoutRefund,
  confirmReceiptOrder,
  confirmShipmentOrder,
  createEscrowOrder,
  createSeedOrders,
  createSeedProfiles,
  fundEscrowOrder,
  normalizeAddress,
  raiseDisputeOrder,
  resolveDisputeByArbiterOrder,
} from "@/src/lib/escrow-engine";
import type {
  CreateEscrowInput,
  EscrowOrder,
  NetworkId,
  TransitionResult,
  UserProfile,
  UserRole,
  WalletAccount,
} from "@/src/types/escrow";

const STORAGE_KEY = "rekber3_frontend_state_v1";

interface PersistedState {
  connectedWallet: string | null;
  networkId: NetworkId;
  timeOffsetHours: number;
  orders: EscrowOrder[];
  profiles: Record<string, UserProfile>;
}

interface ToastMessage {
  id: number;
  kind: "success" | "error" | "info";
  title: string;
  detail?: string;
}

interface EscrowContextValue {
  backendMode: "api-live" | "local-demo";
  wallets: WalletAccount[];
  connectedWallet: string | null;
  activeWalletAccount: WalletAccount | null;
  activeProfile: UserProfile | null;
  isRegistered: boolean;
  networkId: NetworkId;
  networkInfo: (typeof SUPPORTED_NETWORKS)[NetworkId];
  timeOffsetHours: number;
  simulatedNowMs: number;
  orders: EscrowOrder[];
  profiles: Record<string, UserProfile>;
  toast: ToastMessage | null;
  dismissToast: () => void;
  notify: (kind: ToastMessage["kind"], title: string, detail?: string) => void;
  refreshFromBackend: () => Promise<void>;
  // UI-01: Wallet connection & network switch
  connectWallet: (walletAddress: string, network?: NetworkId) => { isNewUser: boolean };
  disconnectWallet: () => void;
  switchNetwork: (network: NetworkId) => void;
  // UI-02: Profile registration / update
  saveProfile: (input: {
    displayName: string;
    email: string;
    bio: string;
    preferredRole: UserRole;
  }) => { ok: boolean; error?: string };
  // Time simulation for verifying Rule 1, Rule 3, Rule 6 timelocks
  advanceChainTime: (hours: number) => void;
  resetChainTime: () => void;
  resetDemoData: () => void;
  // UI-03 s/d UI-11 + Arbiter resolve actions
  createOrder: (input: Omit<CreateEscrowInput, "sellerAddress" | "rkb3Staked">) => TransitionResult;
  fundOrder: (orderId: string) => TransitionResult;
  claimShippingTimeout: (orderId: string) => TransitionResult;
  confirmShipment: (orderId: string, trackingNumber: string) => TransitionResult;
  confirmReceipt: (orderId: string) => TransitionResult;
  claimAutoRelease: (orderId: string) => TransitionResult;
  raiseDispute: (orderId: string, reason: string, evidenceLabel: string) => TransitionResult;
  approveDisputeRefund: (orderId: string) => TransitionResult;
  claimDisputeTimeoutRefund: (orderId: string) => TransitionResult;
  resolveDisputeByArbiter: (
    orderId: string,
    buyerShareBps: number,
    sellerShareBps: number,
    decisionNote: string,
    returnBondToBuyer: boolean
  ) => TransitionResult;
}

const EscrowContext = createContext<EscrowContextValue | null>(null);

function loadInitialState(): PersistedState {
  const now = Date.now();
  const fallback: PersistedState = {
    connectedWallet: null,
    networkId: "polygon-amoy",
    timeOffsetHours: 0,
    orders: createSeedOrders(now),
    profiles: createSeedProfiles(now),
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!Array.isArray(parsed.orders) || parsed.orders.length === 0) return fallback;
    return {
      connectedWallet: parsed.connectedWallet ?? null,
      networkId:
        parsed.networkId && parsed.networkId in SUPPORTED_NETWORKS
          ? parsed.networkId
          : "polygon-amoy",
      timeOffsetHours: typeof parsed.timeOffsetHours === "number" ? parsed.timeOffsetHours : 0,
      orders: parsed.orders,
      profiles: parsed.profiles ?? createSeedProfiles(now),
    };
  } catch {
    return fallback;
  }
}

export function EscrowProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [backendMode, setBackendMode] = useState<"api-live" | "local-demo">("local-demo");
  const [tickNow, setTickNow] = useState<number>(() => Date.now());
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const refreshFromBackend = useCallback(async () => {
    const res = await rekberApi.listEscrows();
    if (res.ok && res.data) {
      setState((prev) => ({
        ...prev,
        orders: res.data!.length > 0 ? res.data! : prev.orders,
      }));
    }
  }, []);

  // Probe backend-python /api/v1/system/health hanya jika VITE_API_BASE_URL dikonfigurasi (menghindari 401 noise di preview)
  useEffect(() => {
    const configuredUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
    if (!configuredUrl) return;
    let cancelled = false;
    void (async () => {
      const online = await rekberApi.checkHealth();
      if (cancelled || !online) return;
      setBackendMode("api-live");
      await refreshFromBackend();
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshFromBackend]);

  useEffect(() => {
    const interval = window.setInterval(() => setTickNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const notify = useCallback((kind: ToastMessage["kind"], title: string, detail?: string) => {
    setToast({ id: Date.now(), kind, title, detail });
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const simulatedNowMs = tickNow + state.timeOffsetHours * HOUR_MS;

  const activeWalletAccount = useMemo(() => {
    if (!state.connectedWallet) return null;
    return (
      DEMO_WALLETS.find(
        (w) => normalizeAddress(w.address) === normalizeAddress(state.connectedWallet!)
      ) ?? {
        address: state.connectedWallet,
        label: "Wallet Eksternal",
        defaultRole: "BUYER" as UserRole,
        balances: { POL: 1000, USDC: 500, USDT: 250, RKB3: 0 },
      }
    );
  }, [state.connectedWallet]);

  const activeProfile = useMemo(() => {
    if (!state.connectedWallet) return null;
    return state.profiles[normalizeAddress(state.connectedWallet)] ?? null;
  }, [state.connectedWallet, state.profiles]);

  const isRegistered = Boolean(activeProfile);
  const networkInfo = SUPPORTED_NETWORKS[state.networkId];

  const syncWithApiOrder = useCallback(
    (orderId: string, apiCall: () => Promise<{ ok: boolean; data?: EscrowOrder; error?: string }>, successTitle: string) => {
      if (backendMode !== "api-live") return;
      void apiCall().then((apiRes) => {
        if (apiRes.ok && apiRes.data) {
          setState((prev) => ({
            ...prev,
            orders: prev.orders.map((o) => (o.id === orderId ? apiRes.data! : o)),
          }));
          notify("success", `${successTitle} (PostgreSQL)`, `Disinkronkan ke backend-python • ${orderId}`);
        }
      });
    },
    [backendMode, notify]
  );

  const connectWallet = useCallback(
    (walletAddress: string, network?: NetworkId) => {
      const targetNet = network ?? state.networkId;
      const isExisting = Boolean(state.profiles[normalizeAddress(walletAddress)]);
      setState((prev) => ({
        ...prev,
        connectedWallet: walletAddress,
        networkId: targetNet,
      }));
      notify(
        "success",
        "Wallet Terhubung",
        `${walletAddress.slice(0, 6)}…${walletAddress.slice(-4)} aktif di ${SUPPORTED_NETWORKS[targetNet].name}`
      );
      return { isNewUser: !isExisting };
    },
    [notify, state.networkId, state.profiles]
  );

  const disconnectWallet = useCallback(() => {
    setAccessToken(null);
    setState((prev) => ({ ...prev, connectedWallet: null }));
    notify("info", "Sesi Web3 Diakhiri", "Wallet non-kustodian telah diputuskan.");
  }, [notify]);

  const switchNetwork = useCallback(
    (network: NetworkId) => {
      setState((prev) => ({ ...prev, networkId: network }));
      const info = SUPPORTED_NETWORKS[network];
      notify(
        info.isSupported ? "success" : "error",
        info.isSupported ? `Beralih ke ${info.name}` : "Jaringan Tidak Didukung",
        info.isSupported
          ? `Chain ID ${info.chainId} • TTF ${info.ttfSec}`
          : "Silakan beralih ke Polygon Amoy atau Polygon PoS untuk transaksi escrow."
      );
    },
    [notify]
  );

  const saveProfile = useCallback(
    (input: { displayName: string; email: string; bio: string; preferredRole: UserRole }) => {
      if (!state.connectedWallet) {
        return { ok: false, error: "Hubungkan wallet terlebih dahulu." };
      }
      if (!input.displayName.trim()) {
        return { ok: false, error: "Nama tampilan wajib diisi." };
      }
      const key = normalizeAddress(state.connectedWallet);
      const existing = state.profiles[key];
      const walletMeta = DEMO_WALLETS.find((w) => normalizeAddress(w.address) === key);
      const nextProfile: UserProfile = {
        walletAddress: state.connectedWallet,
        displayName: input.displayName.trim(),
        email: input.email.trim(),
        bio: input.bio.trim(),
        preferredRole: input.preferredRole,
        rkb3Staked:
          existing?.rkb3Staked ??
          (walletMeta?.balances.RKB3 ? Math.floor(walletMeta.balances.RKB3 * 0.5) : 0),
        reputationScore: existing?.reputationScore ?? 95,
        registeredAt: existing?.registeredAt ?? simulatedNowMs,
      };
      setState((prev) => ({
        ...prev,
        profiles: {
          ...prev.profiles,
          [key]: nextProfile,
        },
      }));
      if (backendMode === "api-live") {
        void rekberApi.upsertProfile(input).then((res) => {
          if (res.ok && res.data) {
            setState((prev) => ({
              ...prev,
              profiles: { ...prev.profiles, [key]: res.data! },
            }));
          }
        });
      }
      notify("success", "Profil Tersimpan", `${nextProfile.displayName} terikat ke wallet publik Anda.`);
      return { ok: true };
    },
    [backendMode, notify, simulatedNowMs, state.connectedWallet, state.profiles]
  );

  const advanceChainTime = useCallback(
    (hours: number) => {
      setState((prev) => ({ ...prev, timeOffsetHours: prev.timeOffsetHours + hours }));
      notify("info", `Waktu Blok Dimajukan +${hours} Jam`, "Simulasi timelock smart contract diperbarui.");
    },
    [notify]
  );

  const resetChainTime = useCallback(() => {
    setState((prev) => ({ ...prev, timeOffsetHours: 0 }));
    notify("info", "Waktu Blok Direset", "Kembali ke timestamp real-time.");
  }, [notify]);

  const resetDemoData = useCallback(() => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      timeOffsetHours: 0,
      orders: createSeedOrders(now),
      profiles: createSeedProfiles(now),
    }));
    notify("info", "Data Simulasi Direset", "Seluruh skenario order dikembalikan ke kondisi awal.");
  }, [notify]);

  const requireSupportedWallet = useCallback((): string | null => {
    if (!state.connectedWallet) {
      notify("error", "Wallet Belum Terhubung", "Selesaikan UI-01 untuk menandatangani transaksi.");
      return null;
    }
    if (!SUPPORTED_NETWORKS[state.networkId].isSupported) {
      notify("error", "Jaringan Tidak Didukung", "Pindah ke Polygon Amoy atau Polygon PoS terlebih dahulu.");
      return null;
    }
    return state.connectedWallet;
  }, [notify, state.connectedWallet, state.networkId]);

  const applyOrderUpdate = useCallback(
    (
      orderId: string,
      updater: (order: EscrowOrder, actor: string, nowMs: number) => TransitionResult,
      successTitle: string,
      apiCall?: () => Promise<{ ok: boolean; data?: EscrowOrder; error?: string }>
    ) => {
      const actor = requireSupportedWallet();
      if (!actor) return { ok: false, error: "Wallet atau jaringan tidak valid." };
      const target = state.orders.find((o) => o.id === orderId);
      if (!target) {
        notify("error", "Order Tidak Ditemukan", `ID ${orderId} tidak tersedia.`);
        return { ok: false, error: "Order tidak ditemukan." };
      }
      const res = updater(target, actor, simulatedNowMs);
      if (!res.ok || !res.order) {
        notify("error", "Transaksi Ditolak Smart Contract", res.error);
        return res;
      }
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? res.order! : o)),
      }));
      notify("success", successTitle, `Event ${res.event?.type} dipancarkan • ${orderId}`);
      if (apiCall) syncWithApiOrder(orderId, apiCall, successTitle);
      return res;
    },
    [notify, requireSupportedWallet, simulatedNowMs, state.orders, syncWithApiOrder]
  );

  const createOrder = useCallback(
    (input: Omit<CreateEscrowInput, "sellerAddress" | "rkb3Staked">): TransitionResult => {
      const actor = requireSupportedWallet();
      if (!actor) return { ok: false, error: "Wallet atau jaringan tidak valid." };
      const nextNum = state.orders.length + 1;
      const res = createEscrowOrder(
        {
          ...input,
          sellerAddress: actor,
          rkb3Staked: activeProfile?.rkb3Staked ?? 0,
        },
        simulatedNowMs,
        nextNum
      );
      if (!res.ok || !res.order) {
        notify("error", "Gagal Membuat Escrow", res.error);
        return res;
      }
      setState((prev) => ({
        ...prev,
        orders: [res.order!, ...prev.orders],
      }));
      notify("success", "Order Escrow Dibuat (UI-03)", `Event OrderCreated • ${res.order.id}`);
      if (backendMode === "api-live") {
        void rekberApi.createEscrow(input, networkInfo.chainId).then((apiRes) => {
          if (apiRes.ok && apiRes.data) {
            setState((prev) => ({
              ...prev,
              orders: [apiRes.data!, ...prev.orders.filter((o) => o.id !== res.order!.id)],
            }));
          }
        });
      }
      return res;
    },
    [activeProfile?.rkb3Staked, backendMode, networkInfo.chainId, notify, requireSupportedWallet, simulatedNowMs, state.orders.length]
  );

  const fundOrder = useCallback(
    (orderId: string) =>
      applyOrderUpdate(
        orderId,
        fundEscrowOrder,
        "Dana Terkunci Aman (UI-04)",
        () => rekberApi.fundEscrow(orderId)
      ),
    [applyOrderUpdate]
  );
  const claimShippingTimeout = useCallback(
    (orderId: string) =>
      applyOrderUpdate(
        orderId,
        claimShippingTimeoutRefund,
        "Refund Timeout Berhasil (UI-05)",
        () => rekberApi.claimShippingTimeoutRefund(orderId)
      ),
    [applyOrderUpdate]
  );
  const confirmShipment = useCallback(
    (orderId: string, trackingNumber: string) =>
      applyOrderUpdate(
        orderId,
        (order, actor, nowMs) => confirmShipmentOrder(order, actor, trackingNumber, nowMs),
        "Pengiriman Dikonfirmasi (UI-06)",
        () => rekberApi.confirmShipment(orderId, trackingNumber)
      ),
    [applyOrderUpdate]
  );
  const confirmReceipt = useCallback(
    (orderId: string) =>
      applyOrderUpdate(
        orderId,
        confirmReceiptOrder,
        "Dana Dilepas ke Penjual (UI-07)",
        () => rekberApi.confirmReceipt(orderId)
      ),
    [applyOrderUpdate]
  );
  const claimAutoRelease = useCallback(
    (orderId: string) =>
      applyOrderUpdate(
        orderId,
        claimAutoReleaseOrder,
        "Auto-Release Dieksekusi (UI-08)",
        () => rekberApi.claimAutoRelease(orderId)
      ),
    [applyOrderUpdate]
  );
  const raiseDispute = useCallback(
    (orderId: string, reason: string, evidenceLabel: string) =>
      applyOrderUpdate(
        orderId,
        (order, actor, nowMs) => raiseDisputeOrder(order, actor, reason, evidenceLabel, nowMs),
        "Sengketa Diajukan & Dibekukan (UI-09)",
        () => rekberApi.raiseDispute(orderId, reason, evidenceLabel || `ipfs-${orderId}`)
      ),
    [applyOrderUpdate]
  );
  const approveDisputeRefund = useCallback(
    (orderId: string) =>
      applyOrderUpdate(
        orderId,
        approveDisputeRefundOrder,
        "Refund Sengketa Disetujui (UI-10)",
        () => rekberApi.approveDisputeRefund(orderId)
      ),
    [applyOrderUpdate]
  );
  const claimDisputeTimeoutRefund = useCallback(
    (orderId: string) =>
      applyOrderUpdate(
        orderId,
        claimDisputeTimeoutRefundOrder,
        "Refund Timeout Sengketa Berhasil (UI-11)",
        () => rekberApi.claimDisputeTimeoutRefund(orderId)
      ),
    [applyOrderUpdate]
  );
  const resolveDisputeByArbiter = useCallback(
    (
      orderId: string,
      buyerShareBps: number,
      sellerShareBps: number,
      decisionNote: string,
      returnBondToBuyer: boolean
    ) =>
      applyOrderUpdate(
        orderId,
        (order, actor, nowMs) =>
          resolveDisputeByArbiterOrder(
            order,
            actor,
            buyerShareBps,
            sellerShareBps,
            decisionNote,
            returnBondToBuyer,
            nowMs
          ),
        "Keputusan Arbiter Dieksekusi",
        () =>
          rekberApi.resolveDisputeByArbiter(orderId, {
            buyerShareBps,
            sellerShareBps,
            decisionNote,
            returnBondToBuyer,
          })
      ),
    [applyOrderUpdate]
  );

  const value: EscrowContextValue = {
    backendMode,
    wallets: DEMO_WALLETS,
    connectedWallet: state.connectedWallet,
    activeWalletAccount,
    activeProfile,
    isRegistered,
    networkId: state.networkId,
    networkInfo,
    timeOffsetHours: state.timeOffsetHours,
    simulatedNowMs,
    orders: state.orders,
    profiles: state.profiles,
    toast,
    dismissToast,
    notify,
    refreshFromBackend,
    connectWallet,
    disconnectWallet,
    switchNetwork,
    saveProfile,
    advanceChainTime,
    resetChainTime,
    resetDemoData,
    createOrder,
    fundOrder,
    claimShippingTimeout,
    confirmShipment,
    confirmReceipt,
    claimAutoRelease,
    raiseDispute,
    approveDisputeRefund,
    claimDisputeTimeoutRefund,
    resolveDisputeByArbiter,
  };

  return <EscrowContext.Provider value={value}>{children}</EscrowContext.Provider>;
}

export function useEscrow() {
  const ctx = useContext(EscrowContext);
  if (!ctx) throw new Error("useEscrow must be used inside EscrowProvider");
  return ctx;
}
