import {
  LayoutDashboard,
  ArrowLeftRight,
  Scale,
  Layers,
  UserCircle2,
  LogOut,
  Sun,
  Moon,
  ShieldCheck,
  Clock,
  RotateCcw,
  Wallet,
} from "lucide-react";
import { Link, usePathname, useRouter } from "@/src/lib/router";
import { useTheme } from "@/src/composable/useTheme";
import { useEscrow } from "@/src/context/EscrowContext";
import { shortAddress } from "@/src/lib/escrow-engine";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { Separator } from "@/src/components/ui/separator";
import { cn } from "@/src/lib/utils";

type SidebarProps = {
  className?: string;
  onNavigate?: () => void;
};

export default function Sidebar({ className, onNavigate }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const {
    connectedWallet,
    activeProfile,
    activeWalletAccount,
    wallets,
    networkInfo,
    orders,
    timeOffsetHours,
    connectWallet,
    disconnectWallet,
    advanceChainTime,
    resetChainTime,
  } = useEscrow();

  const disputedCount = orders.filter((o) => o.state === "DISPUTED").length;
  const activeOrdersCount = orders.filter(
    (o) =>
      o.state === "CREATED" ||
      o.state === "FUNDED" ||
      o.state === "SHIPPED" ||
      o.state === "DISPUTED"
  ).length;

  const handleDisconnect = () => {
    disconnectWallet();
    onNavigate?.();
    router.push("/auth/login");
  };

  // Liquid glass style tailored to Rekber3 Web3 palette
  const glassButtonClass =
    "h-11 w-full justify-start rounded-xl px-3.5 text-sm font-semibold shadow-sm " +
    "backdrop-blur-md bg-white/50 dark:bg-slate-900/45 " +
    "border border-white/60 dark:border-slate-700/60 text-slate-800 dark:text-slate-100 " +
    "hover:bg-white/80 dark:hover:bg-slate-800/70 transition-all duration-200";

  const navItems = [
    {
      href: "/dashboard",
      label: "Dashboard Escrow",
      icon: LayoutDashboard,
      active: pathname === "/dashboard",
      activeRing:
        "ring-2 ring-indigo-500/80 bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 dark:bg-indigo-500/20",
    },
    {
      href: "/escrows",
      label: "Transaksi & Order",
      icon: ArrowLeftRight,
      badge: activeOrdersCount > 0 ? activeOrdersCount : undefined,
      active: pathname.startsWith("/escrows"),
      activeRing:
        "ring-2 ring-emerald-500/80 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 dark:bg-emerald-500/20",
    },
    {
      href: "/disputes",
      label: "Pusat Sengketa",
      icon: Scale,
      badge: disputedCount > 0 ? disputedCount : undefined,
      badgeTone: "bg-orange-500/20 text-orange-800 dark:text-orange-200",
      active: pathname.startsWith("/disputes"),
      activeRing:
        "ring-2 ring-orange-500/80 bg-orange-500/15 text-orange-800 dark:text-orange-200 dark:bg-orange-500/20",
    },
    {
      href: "/architecture",
      label: "Arsitektur & RKB3",
      icon: Layers,
      active: pathname.startsWith("/architecture"),
      activeRing:
        "ring-2 ring-violet-500/80 bg-violet-500/15 text-violet-800 dark:text-violet-200 dark:bg-violet-500/20",
    },
    {
      href: "/profile",
      label: "Profil & Wallet",
      icon: UserCircle2,
      active: pathname.startsWith("/profile"),
      activeRing:
        "ring-2 ring-indigo-500/80 bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 dark:bg-indigo-500/20",
    },
  ];

  return (
    <aside
      className={cn(
        "flex shrink-0 flex-col border-r border-white/50 dark:border-slate-800/80 " +
          "bg-white/45 dark:bg-slate-950/60 backdrop-blur-xl p-4 overflow-y-auto",
        className
      )}
    >
      {/* Brand Logo & Title */}
      <div className="mb-4 flex items-center gap-3 px-1 pt-1">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex flex-col">
          <span className="text-base font-bold leading-tight tracking-tight text-slate-900 dark:text-white">
            Rekber3
          </span>
          <span className="truncate text-[11px] font-medium text-slate-600 dark:text-slate-400">
            Polygon L2 • Escrow Protocol
          </span>
        </div>
      </div>

      {/* Active Wallet Quick Switcher (Memudahkan pengujian peran Seller / Buyer / Arbiter) */}
      {connectedWallet && (
        <div className="mb-3 rounded-xl border border-white/60 bg-white/55 p-2.5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/60">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <Wallet className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                {shortAddress(connectedWallet)}
              </span>
            </div>
            <span
              className={cn(
                "shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold",
                networkInfo.isSupported
                  ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                  : "bg-amber-500/20 text-amber-900 dark:text-amber-300"
              )}
            >
              {networkInfo.chainId === 80002
                ? "Amoy"
                : networkInfo.chainId === 137
                  ? "PoS"
                  : "ETH L1"}
            </span>
          </div>
          <p className="mt-1 truncate text-[11px] text-slate-600 dark:text-slate-400">
            {activeProfile?.displayName ?? activeWalletAccount?.label ?? "Pengguna Baru"}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1">
            {wallets.map((w) => {
              const isActive =
                w.address.toLowerCase() === connectedWallet.toLowerCase();
              const roleShort =
                w.defaultRole === "SELLER"
                  ? "Seller"
                  : w.defaultRole === "BUYER"
                    ? "Buyer"
                    : "Arbiter";
              return (
                <button
                  key={w.address}
                  type="button"
                  onClick={() => connectWallet(w.address)}
                  aria-label={`Ganti ke wallet ${roleShort}`}
                  className={cn(
                    "rounded-md px-1.5 py-1 text-[10px] font-semibold transition",
                    isActive
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-slate-200/70 text-slate-700 hover:bg-slate-300/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                  )}
                >
                  {roleShort}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <Separator className="mb-3 bg-slate-300/60 dark:bg-slate-800/80" />

      {/* Navigation Links (UI-02 s/d UI-11) */}
      <nav aria-label="Navigasi utama Rekber3" className="flex-1 space-y-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Button
              key={item.href}
              asChild
              variant="ghost"
              className={cn(glassButtonClass, item.active ? item.activeRing : "")}
            >
              <Link href={item.href} onClick={() => onNavigate?.()}>
                <Icon className="mr-1 h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.badge !== undefined && (
                  <span
                    className={cn(
                      "ml-auto rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                      item.badgeTone ??
                        "bg-slate-900/10 text-slate-700 dark:bg-white/10 dark:text-slate-200"
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            </Button>
          );
        })}
      </nav>

      <Separator className="my-3 bg-slate-300/60 dark:bg-slate-800/80" />

      {/* Widget Timelock Simulator (menggantikan widget Kalender untuk pengujian UI-05, UI-08, UI-11) */}
      <Card className="gap-2.5 border-white/60 bg-white/50 p-3 shadow-inner backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/55">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <Clock className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
            Timelock Clock
          </div>
          {timeOffsetHours > 0 && (
            <button
              type="button"
              onClick={resetChainTime}
              aria-label="Reset waktu blok"
              className="flex items-center gap-1 text-[10px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
        <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-400">
          {timeOffsetHours === 0
            ? "Simulasi waktu blok saat ini (real-time)."
            : `Offset blok aktif: +${timeOffsetHours} jam dari sekarang.`}
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => advanceChainTime(25)}
            className="h-7 text-[11px] font-semibold"
          >
            +25 Jam
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => advanceChainTime(49)}
            className="h-7 text-[11px] font-semibold"
          >
            +49 Jam
          </Button>
        </div>
      </Card>

      {/* Theme Toggle & Disconnect Wallet */}
      <div className="mt-3 space-y-2">
        <Button
          type="button"
          variant="ghost"
          onClick={toggleTheme}
          className={glassButtonClass}
        >
          {theme === "dark" ? (
            <Moon className="mr-1 h-4 w-4 text-violet-300" />
          ) : (
            <Sun className="mr-1 h-4 w-4 text-amber-500" />
          )}
          Mode: {theme === "dark" ? "Gelap" : "Terang"}
        </Button>

        <Button
          type="button"
          variant="ghost"
          onClick={handleDisconnect}
          className={cn(
            glassButtonClass,
            "hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-300"
          )}
        >
          <LogOut className="mr-1 h-4 w-4" />
          Putuskan Wallet
        </Button>
      </div>
    </aside>
  );
}
