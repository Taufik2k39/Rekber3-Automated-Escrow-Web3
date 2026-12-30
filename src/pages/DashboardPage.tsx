import {
  ShieldCheck,
  Lock,
  Scale,
  CheckCircle2,
  Activity,
  ArrowRight,
  Cpu,
  RotateCcw,
} from "lucide-react";
import { useEscrow } from "@/src/context/EscrowContext";
import { Link } from "@/src/lib/router";
import { formatTokenAmount, shortAddress } from "@/src/lib/escrow-engine";
import { CreateEscrowDialog } from "@/src/components/CreateEscrowDialog";
import { EscrowOrderCard } from "@/src/components/EscrowOrderCard";
import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";

export default function DashboardPage() {
  const { orders, networkInfo, activeProfile, activeWalletAccount, resetDemoData } =
    useEscrow();

  const lockedOrders = orders.filter(
    (o) => o.state === "FUNDED" || o.state === "SHIPPED" || o.state === "DISPUTED"
  );
  const completedOrders = orders.filter((o) => o.state === "COMPLETED");
  const disputedOrders = orders.filter((o) => o.state === "DISPUTED");

  const lockedPol = lockedOrders
    .filter((o) => o.token === "POL")
    .reduce((acc, o) => acc + o.amount, 0);
  const lockedStable = lockedOrders
    .filter((o) => o.token === "USDC" || o.token === "USDT")
    .reduce((acc, o) => acc + o.amount, 0);

  const recentEvents = orders
    .flatMap((o) => o.events)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-indigo-700 uppercase dark:text-indigo-400">
            Rekber3 Command Center
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl dark:text-white">
            Selamat datang, {activeProfile?.displayName ?? activeWalletAccount?.label ?? "Pengguna Web3"}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Ringkasan dana terkunci, timelock pengiriman/inspeksi, dan indeks event
            on-chain di {networkInfo.name}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={resetDemoData}>
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            Reset Simulasi
          </Button>
          <CreateEscrowDialog />
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="gap-2 border-white/65 bg-white/75 p-5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            Total Dana Terkunci
            <Lock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {formatTokenAmount(lockedPol, "POL")}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            + {lockedStable.toLocaleString("id-ID")} USDC/USDT dalam kontrak
          </p>
        </Card>

        <Card className="gap-2 border-white/65 bg-white/75 p-5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            Transaksi Aktif
            <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {lockedOrders.length + orders.filter((o) => o.state === "CREATED").length}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {orders.filter((o) => o.state === "CREATED").length} menunggu pendanaan
          </p>
        </Card>

        <Card className="gap-2 border-white/65 bg-white/75 p-5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            Sengketa Terbuka
            <Scale className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {disputedOrders.length}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Auto-release ditangguhkan sementara
          </p>
        </Card>

        <Card className="gap-2 border-white/65 bg-white/75 p-5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            Settlement Selesai
            <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
            {completedOrders.length}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Finality rata-rata {networkInfo.ttfSec} ({networkInfo.gasAvgGwei})
          </p>
        </Card>
      </div>

      {/* Main Content Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Order Escrow Prioritas
            </h3>
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link href="/escrows">
                Lihat Semua ({orders.length})
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
          <div className="space-y-3">
            {orders.slice(0, 3).map((order) => (
              <EscrowOrderCard key={order.id} order={order} />
            ))}
          </div>
        </div>

        {/* Right column: Event Indexer Stream & Polygon Layer Stats */}
        <div className="space-y-4 lg:col-span-4">
          <Card className="border-white/65 bg-white/75 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Cpu className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                Lapisan Konektivitas &amp; RPC
              </CardTitle>
              <CardDescription className="text-xs">
                Parameter performa jaringan berdasarkan whitepaper Rekber3.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Jaringan</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {networkInfo.name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Provider RPC</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {networkInfo.rpcLabel}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Throughput</span>
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  249,8 TPS
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Latensi Rata-rata</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  4,1 ms (TTF {networkInfo.ttfSec})
                </span>
              </div>
              <div className="pt-2">
                <Button asChild variant="outline" size="sm" className="w-full text-xs">
                  <Link href="/architecture">
                    Pelajari 5 Lapisan Arsitektur
                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="border-white/65 bg-white/75 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Activity className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                Indexer Event Log (On-Chain)
              </CardTitle>
              <CardDescription className="text-xs">
                Aliran event terbaru dari kontrak Rekber3Escrow.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-lg border border-slate-200/70 bg-white/60 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">
                      {ev.type}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">
                      {ev.escrowId}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-400">
                    {ev.note}
                  </p>
                  <p className="mt-1 font-mono text-[10px] text-slate-500">
                    Actor: {shortAddress(ev.actor)} • Blk #{ev.blockNumber}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
