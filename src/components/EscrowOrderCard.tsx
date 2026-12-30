import { useState, type FormEvent } from "react";
import {
  Lock,
  Truck,
  CheckCircle2,
  RotateCcw,
  AlertTriangle,
  Clock,
  ChevronDown,
  ChevronUp,
  FileCode2,
  ShieldAlert,
  TimerReset,
  Gavel,
} from "lucide-react";
import { useEscrow } from "@/src/context/EscrowContext";
import {
  calculateDisputeBond,
  calculatePayoutBreakdown,
  formatRemainingDuration,
  formatTokenAmount,
  getDeadlineTimestamp,
  getEscrowPermissions,
  shortAddress,
} from "@/src/lib/escrow-engine";
import type { EscrowOrder } from "@/src/types/escrow";
import { StateBadge } from "@/src/components/StateBadge";
import { Button } from "@/src/components/ui/button";
import { Card, CardContent } from "@/src/components/ui/card";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";
import { Textarea } from "@/src/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";

interface EscrowOrderCardProps {
  order: EscrowOrder;
  defaultExpanded?: boolean;
}

export function EscrowOrderCard({ order, defaultExpanded = false }: EscrowOrderCardProps) {
  const {
    connectedWallet,
    simulatedNowMs,
    fundOrder,
    claimShippingTimeout,
    confirmShipment,
    confirmReceipt,
    claimAutoRelease,
    raiseDispute,
    approveDisputeRefund,
    claimDisputeTimeoutRefund,
    resolveDisputeByArbiter,
  } = useEscrow();

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [shipDialogOpen, setShipDialogOpen] = useState(false);
  const [trackingInput, setTrackingInput] = useState("");
  const [disputeDialogOpen, setDisputeDialogOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState("");
  const [evidenceLabel, setEvidenceLabel] = useState("");
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [buyerShareBps, setBuyerShareBps] = useState("7000");
  const [decisionNote, setDecisionNote] = useState("");

  const perms = getEscrowPermissions(order, connectedWallet ?? "", simulatedNowMs);
  const deadline = getDeadlineTimestamp(order);
  const remaining = formatRemainingDuration(deadline.targetMs, simulatedNowMs);
  const { feeAmount, netSellerAmount } = calculatePayoutBreakdown(
    order.amount,
    order.protocolFeeBps
  );
  const requiredBond = calculateDisputeBond(order.amount);

  const handleConfirmShipment = (e: FormEvent) => {
    e.preventDefault();
    const res = confirmShipment(order.id, trackingInput);
    if (res.ok) {
      setTrackingInput("");
      setShipDialogOpen(false);
    }
  };

  const handleRaiseDispute = (e: FormEvent) => {
    e.preventDefault();
    const res = raiseDispute(order.id, disputeReason, evidenceLabel);
    if (res.ok) {
      setDisputeReason("");
      setEvidenceLabel("");
      setDisputeDialogOpen(false);
    }
  };

  const handleResolveByArbiter = (e: FormEvent) => {
    e.preventDefault();
    const buyerBps = Math.max(0, Math.min(10000, Math.round(Number(buyerShareBps))));
    const sellerBps = 10000 - buyerBps;
    const res = resolveDisputeByArbiter(order.id, buyerBps, sellerBps, decisionNote, buyerBps >= 5000);
    if (res.ok) {
      setDecisionNote("");
      setResolveDialogOpen(false);
    }
  };

  const roleBadge = perms.isSeller
    ? "Anda: Seller"
    : perms.isBuyer
      ? "Anda: Buyer"
      : perms.isArbiter
        ? "Anda: Arbiter"
        : "Mode Pengamat";

  return (
    <Card className="gap-0 overflow-hidden border-white/65 bg-white/75 p-0 backdrop-blur-xl transition hover:border-indigo-400/50 dark:border-slate-800 dark:bg-slate-900/70">
      <CardContent className="p-4 md:p-5">
        {/* Header Row */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-indigo-700 dark:text-indigo-400">
                {order.id}
              </span>
              <StateBadge state={order.state} compact />
              <span className="rounded bg-slate-900/8 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                {roleBadge}
              </span>
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {order.title}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {order.description}
            </p>
          </div>

          <div className="text-right">
            <p className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
              {formatTokenAmount(order.amount, order.token)}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Fee {(order.protocolFeeBps / 100).toFixed(2)}% ({feeAmount} {order.token})
            </p>
          </div>
        </div>

        {/* Metadata strip */}
        <div className="mt-4 grid gap-2.5 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 text-xs sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-950/50">
          <div>
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              Penjual (Seller)
            </p>
            <p className="mt-0.5 font-mono font-semibold text-slate-800 dark:text-slate-200">
              {shortAddress(order.sellerAddress)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              Pembeli (Buyer)
            </p>
            <p className="mt-0.5 font-mono font-semibold text-slate-800 dark:text-slate-200">
              {shortAddress(order.buyerAddress)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              Timelock Aktif
            </p>
            <p
              className={`mt-0.5 flex items-center gap-1 font-semibold tabular-nums ${
                remaining.isExpired
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-slate-800 dark:text-slate-200"
              }`}
            >
              <Clock className="h-3.5 w-3.5 shrink-0" />
              {remaining.text}
            </p>
          </div>
        </div>

        {/* Dispute callout when active */}
        {order.state === "DISPUTED" && order.disputeReason && (
          <div className="mt-3 rounded-xl border border-orange-500/35 bg-orange-500/10 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-orange-800 dark:text-orange-300">
              <ShieldAlert className="h-4 w-4" />
              Sengketa Aktif — Auto-Release Ditangguhkan
            </div>
            <p className="mt-1 text-slate-700 dark:text-slate-200">
              {order.disputeReason}
            </p>
            <p className="mt-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
              IPFS evidenceHash: {order.disputeEvidenceHash} • Bond:{" "}
              {formatTokenAmount(order.disputeBondAmount, order.token)}
            </p>
          </div>
        )}

        {/* Action buttons strictly bound to UI-04 through UI-11 */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {/* UI-04: Pendanaan / Kunci Dana */}
            {perms.canFund && (
              <Button
                size="sm"
                onClick={() => fundOrder(order.id)}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <Lock className="mr-1.5 h-3.5 w-3.5" />
                Kunci Dana (UI-04)
              </Button>
            )}

            {/* UI-06: Konfirmasi Pengiriman */}
            {perms.canConfirmShipment && (
              <Button
                size="sm"
                onClick={() => setShipDialogOpen(true)}
                className="bg-indigo-600 text-white hover:bg-indigo-700"
              >
                <Truck className="mr-1.5 h-3.5 w-3.5" />
                Konfirmasi Pengiriman (UI-06)
              </Button>
            )}

            {/* UI-05: Klaim Refund Timeout Pengiriman */}
            {perms.canClaimShippingTimeoutRefund && (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => claimShippingTimeout(order.id)}
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Klaim Refund Timeout (UI-05)
              </Button>
            )}

            {/* UI-07: Konfirmasi Penerimaan */}
            {perms.canConfirmReceipt && (
              <Button
                size="sm"
                onClick={() => confirmReceipt(order.id)}
                className="bg-teal-600 text-white hover:bg-teal-700"
              >
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                Konfirmasi Penerimaan (UI-07)
              </Button>
            )}

            {/* UI-08: Klaim Auto-Release Timeout */}
            {perms.canClaimAutoRelease && (
              <Button
                size="sm"
                onClick={() => claimAutoRelease(order.id)}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                <TimerReset className="mr-1.5 h-3.5 w-3.5" />
                Klaim Auto-Release (UI-08)
              </Button>
            )}

            {/* UI-09: Ajukan Sengketa */}
            {perms.canRaiseDispute && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setDisputeDialogOpen(true)}
                className="border-orange-500/50 text-orange-700 hover:bg-orange-500/10 dark:text-orange-300"
              >
                <AlertTriangle className="mr-1.5 h-3.5 w-3.5" />
                Ajukan Sengketa (UI-09)
              </Button>
            )}

            {/* UI-10: Persetujuan Refund Sengketa */}
            {perms.canApproveRefund && (
              <Button
                size="sm"
                onClick={() => approveDisputeRefund(order.id)}
                className="bg-fuchsia-600 text-white hover:bg-fuchsia-700"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Setujui Refund Sengketa (UI-10)
              </Button>
            )}

            {/* UI-11: Klaim Refund Timeout Sengketa */}
            {perms.canClaimDisputeTimeoutRefund && (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => claimDisputeTimeoutRefund(order.id)}
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Klaim Refund Timeout Sengketa (UI-11)
              </Button>
            )}

            {/* Arbiter Quorum Resolve (backend resolveDispute) */}
            {perms.canResolveDispute && (
              <Button
                size="sm"
                onClick={() => setResolveDialogOpen(true)}
                className="bg-violet-600 text-white hover:bg-violet-700"
              >
                <Gavel className="mr-1.5 h-3.5 w-3.5" />
                Putuskan Sengketa (Arbiter)
              </Button>
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setExpanded((v) => !v)}
            className="text-xs text-slate-600 dark:text-slate-400"
          >
            <FileCode2 className="mr-1 h-3.5 w-3.5" />
            {expanded ? "Tutup Log On-Chain" : `Log & Detail (${order.events.length})`}
            {expanded ? (
              <ChevronUp className="ml-1 h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="ml-1 h-3.5 w-3.5" />
            )}
          </Button>
        </div>

        {/* Expanded Audit Trail & Contract Parameters */}
        {expanded && (
          <div className="mt-4 space-y-3 border-t border-slate-200/70 pt-4 dark:border-slate-800">
            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-slate-100/80 p-2.5 dark:bg-slate-950/60">
                <p className="text-[10px] font-semibold text-slate-500 uppercase">
                  Alamat Smart Contract
                </p>
                <p className="mt-0.5 break-all font-mono text-[11px] text-slate-800 dark:text-slate-200">
                  {order.contractAddress}
                </p>
              </div>
              <div className="rounded-lg bg-slate-100/80 p-2.5 dark:bg-slate-950/60">
                <p className="text-[10px] font-semibold text-slate-500 uppercase">
                  Rincian Settlement
                </p>
                <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                  Bersih Seller: {formatTokenAmount(netSellerAmount, order.token)} • Fee:{" "}
                  {formatTokenAmount(feeAmount, order.token)}
                </p>
              </div>
            </div>

            {order.trackingNumber && (
              <div className="rounded-lg bg-slate-100/80 p-2.5 text-xs dark:bg-slate-950/60">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Resi / Bukti Pengiriman:
                </span>{" "}
                <span className="font-mono">{order.trackingNumber}</span>
                {order.shipmentEvidenceHash && (
                  <span className="ml-2 font-mono text-[11px] text-indigo-700 dark:text-indigo-400">
                    (IPFS: {order.shipmentEvidenceHash})
                  </span>
                )}
              </div>
            )}

            <div>
              <p className="mb-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                Riwayat Event Immutable ({order.events.length})
              </p>
              <div className="space-y-1.5">
                {order.events.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200/70 bg-white/60 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/40"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-mono font-bold text-indigo-700 dark:text-indigo-400">
                        {ev.type}
                      </span>
                      <span className="ml-2 text-slate-700 dark:text-slate-300">
                        {ev.note}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-500">
                      #{ev.blockNumber} • {shortAddress(ev.txHash)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>

      {/* Dialog UI-06: Konfirmasi Pengiriman */}
      <Dialog open={shipDialogOpen} onOpenChange={setShipDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Konfirmasi Pengiriman (UI-06)</DialogTitle>
            <DialogDescription>
              Sertakan nomor resi, TX transfer NFT, atau tautan bukti pengiriman.
              Hash IPFS akan dicatat on-chain dan timer inspeksi{" "}
              {order.inspectionDeadlineHours} jam dimulai.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmShipment} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor={`trk-${order.id}`}>Resi / Referensi Bukti</Label>
              <Input
                id={`trk-${order.id}`}
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value)}
                placeholder="Contoh: TX-ERC721-0x9A81… atau JNE-8829103"
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShipDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" className="bg-indigo-600 text-white">
                Emit ItemShipped
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog UI-09: Ajukan Sengketa */}
      <Dialog open={disputeDialogOpen} onOpenChange={setDisputeDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Ajukan Sengketa / Dispute (UI-09)</DialogTitle>
            <DialogDescription>
              Dana akan dibekukan dan auto-release ditangguhkan hingga diselesaikan.
              Diperlukan jaminan anti-spam{" "}
              <strong className="text-foreground">
                disputeBond {formatTokenAmount(requiredBond, order.token)} (5%)
              </strong>
              .
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRaiseDispute} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor={`reason-${order.id}`}>Alasan Ketidaksesuaian</Label>
              <Textarea
                id={`reason-${order.id}`}
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="Jelaskan perbedaan antara barang/jasa yang diterima dan kesepakatan awal..."
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`evid-${order.id}`}>Nama Berkas Bukti (IPFS Hash)</Label>
              <Input
                id={`evid-${order.id}`}
                value={evidenceLabel}
                onChange={(e) => setEvidenceLabel(e.target.value)}
                placeholder="Contoh: screenshot-bukti-kerusakan.zip"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDisputeDialogOpen(false)}
              >
                Batal
              </Button>
              <Button
                type="submit"
                className="bg-orange-600 text-white hover:bg-orange-700"
              >
                Bekukan &amp; Ajukan Sengketa
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Arbiter Quorum: resolveDispute */}
      <Dialog open={resolveDialogOpen} onOpenChange={setResolveDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Keputusan Arbiter (resolveDispute)</DialogTitle>
            <DialogDescription>
              Atur porsi pembagian dalam basis poin (<code className="font-mono">buyerShareBps + sellerShareBps = 10000</code>).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleResolveByArbiter} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor={`bps-${order.id}`}>
                Porsi Pembeli (BPS: 0 – 10000)
              </Label>
              <Input
                id={`bps-${order.id}`}
                type="number"
                min="0"
                max="10000"
                step="100"
                value={buyerShareBps}
                onChange={(e) => setBuyerShareBps(e.target.value)}
                required
              />
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Pembeli: {(Math.max(0, Math.min(10000, Number(buyerShareBps) || 0)) / 100).toFixed(1)}% • Penjual:{" "}
                {((10000 - Math.max(0, Math.min(10000, Number(buyerShareBps) || 0))) / 100).toFixed(1)}%
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`note-${order.id}`}>Catatan Keputusan</Label>
              <Textarea
                id={`note-${order.id}`}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder="Alasan pembagian dana berdasarkan bukti IPFS..."
                required
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setResolveDialogOpen(false)}
              >
                Batal
              </Button>
              <Button type="submit" className="bg-violet-600 text-white hover:bg-violet-700">
                Eksekusi Keputusan
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
