import { Scale, ShieldAlert, FileCheck2, Clock } from "lucide-react";
import { useEscrow } from "@/src/context/EscrowContext";
import { EscrowOrderCard } from "@/src/components/EscrowOrderCard";
import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";

export default function DisputesPage() {
  const { orders, advanceChainTime, timeOffsetHours } = useEscrow();

  const disputedOrders = orders.filter((o) => o.state === "DISPUTED");
  const eligibleToDispute = orders.filter((o) => o.state === "SHIPPED");
  const resolvedOrders = orders.filter((o) => o.state === "RESOLVED_REFUNDED");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-orange-700 uppercase dark:text-orange-400">
            UI-09 s/d UI-11 • Resolusi Sengketa Deterministik
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl dark:text-white">
            Pusat Sengketa &amp; Arbitrase Otomatis
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Kelola order berstatus <code className="font-mono font-semibold">DISPUTED</code>,
            verifikasi hash bukti IPFS, dan jalankan persetujuan refund (Rule 5)
            atau auto-refund timeout sengketa (Rule 6).
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => advanceChainTime(25)}
          className="border-orange-500/40 bg-white/60 backdrop-blur-md dark:bg-slate-900/60"
        >
          <Clock className="mr-1.5 h-4 w-4 text-orange-600 dark:text-orange-400" />
          Simulasikan +25 Jam (Aktif: +{timeOffsetHours}j)
        </Button>
      </div>

      {/* Rules summary cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card className="gap-1.5 border-white/65 bg-white/75 p-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-2 text-xs font-bold text-orange-700 dark:text-orange-400">
            <ShieldAlert className="h-4 w-4" />
            Rule 4 • UI-09 (Buyer)
          </div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Pembekuan Dana &amp; Dispute Bond
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Sebelum batas inspeksi habis, Pembeli dapat menyetor disputeBond 5% dan
            hash bukti IPFS untuk menangguhkan auto-release.
          </p>
        </Card>

        <Card className="gap-1.5 border-white/65 bg-white/75 p-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-2 text-xs font-bold text-fuchsia-700 dark:text-fuchsia-400">
            <Scale className="h-4 w-4" />
            Rule 5 • UI-10 (Seller)
          </div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Persetujuan Refund Sengketa
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Penjual meninjau keluhan dan menyetujui pengembalian dana penuh ke
            Pembeli (status RESOLVED - REFUNDED).
          </p>
        </Card>

        <Card className="gap-1.5 border-white/65 bg-white/75 p-4 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
          <div className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-400">
            <FileCheck2 className="h-4 w-4" />
            Rule 6 • UI-11 (Buyer)
          </div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Refund Timeout Sengketa
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Jika Penjual pasif melewati Dispute Response Deadline, Pembeli dapat
            mengklaim auto-refund secara deterministik.
          </p>
        </Card>
      </div>

      {/* Active Disputes */}
      <section className="space-y-3">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Sengketa Aktif ({disputedOrders.length})
        </h3>
        {disputedOrders.length === 0 ? (
          <Card className="border-white/65 bg-white/65 p-6 text-sm text-slate-600 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
            Tidak ada transaksi yang sedang bersengketa saat ini. Anda dapat membuka
            sengketa baru dari daftar order berstatus SHIPPED di bawah.
          </Card>
        ) : (
          <div className="space-y-3">
            {disputedOrders.map((order) => (
              <EscrowOrderCard key={order.id} order={order} defaultExpanded />
            ))}
          </div>
        )}
      </section>

      {/* Eligible to dispute */}
      {eligibleToDispute.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Order Dalam Masa Inspeksi — Dapat Diajukan Sengketa ({eligibleToDispute.length})
          </h3>
          <div className="space-y-3">
            {eligibleToDispute.map((order) => (
              <EscrowOrderCard key={order.id} order={order} />
            ))}
          </div>
        </section>
      )}

      {/* Resolved disputes */}
      {resolvedOrders.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Sengketa Selesai / Resolved ({resolvedOrders.length})
          </h3>
          <div className="space-y-3">
            {resolvedOrders.map((order) => (
              <EscrowOrderCard key={order.id} order={order} />
            ))}
          </div>
        </section>
      )}

      {/* Anti-Abuse Security Note */}
      <Card className="border-white/65 bg-white/60 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/55">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Mitigasi Risiko Sengketa (Whitepaper)</CardTitle>
          <CardDescription className="text-xs">
            Mekanisme perlindungan terhadap spam sengketa (griefing), kolusi resolver,
            dan integritas bukti off-chain.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-xs sm:grid-cols-3">
          <div className="rounded-lg bg-slate-100/70 p-3 dark:bg-slate-950/50">
            <p className="font-bold text-slate-900 dark:text-white">Dispute Bond 5%</p>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              Menghindari penyalahgunaan tombol sengketa untuk menahan dana lawan.
            </p>
          </div>
          <div className="rounded-lg bg-slate-100/70 p-3 dark:bg-slate-950/50">
            <p className="font-bold text-slate-900 dark:text-white">Basis Poin Eksak</p>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              Validasi pembagian wajib{" "}
              <code className="font-mono">buyerShareBps + sellerShareBps == 10000</code>.
            </p>
          </div>
          <div className="rounded-lg bg-slate-100/70 p-3 dark:bg-slate-950/50">
            <p className="font-bold text-slate-900 dark:text-white">Hash Bukti On-Chain</p>
            <p className="mt-1 text-slate-600 dark:text-slate-400">
              Berkas berat disimpan di IPFS dengan referensi CID immutable di event.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
