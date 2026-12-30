import { useState, type FormEvent } from "react";
import { Plus, FileSignature } from "lucide-react";
import { useEscrow } from "@/src/context/EscrowContext";
import { calculateProtocolFeeBps, shortAddress } from "@/src/lib/escrow-engine";
import type { EscrowOrder, TokenSymbol } from "@/src/types/escrow";
import { Button } from "@/src/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/src/components/ui/dialog";
import { Input } from "@/src/components/ui/input";
import { Label } from "@/src/components/ui/label";
import { Textarea } from "@/src/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select";

interface CreateEscrowDialogProps {
  triggerLabel?: string;
  onCreated?: (orderId: string) => void;
}

export function CreateEscrowDialog({
  triggerLabel = "Buat Transaksi Escrow",
  onCreated,
}: CreateEscrowDialogProps) {
  const { wallets, connectedWallet, activeProfile, createOrder } = useEscrow();
  const [open, setOpen] = useState(false);

  const defaultBuyer =
    wallets.find((w) => w.defaultRole === "BUYER")?.address ?? wallets[1].address;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<EscrowOrder["category"]>("NFT_DIGITAL");
  const [buyerAddress, setBuyerAddress] = useState(defaultBuyer);
  const [token, setToken] = useState<TokenSymbol>("POL");
  const [amount, setAmount] = useState("250");
  const [shippingHours, setShippingHours] = useState("24");
  const [inspectionHours, setInspectionHours] = useState("48");
  const [disputeHours, setDisputeHours] = useState("24");
  const [error, setError] = useState<string | null>(null);

  const feeBps = calculateProtocolFeeBps(activeProfile?.rkb3Staked ?? 0);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setAmount("250");
    setShippingHours("24");
    setInspectionHours("48");
    setDisputeHours("24");
    setError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = createOrder({
      title,
      description,
      category,
      buyerAddress,
      token,
      amount: Number(amount),
      shippingDeadlineHours: Number(shippingHours),
      inspectionDeadlineHours: Number(inspectionHours),
      disputeResponseDeadlineHours: Number(disputeHours),
    });
    if (!res.ok || !res.order) {
      setError(res.error ?? "Gagal membuat order escrow.");
      return;
    }
    resetForm();
    setOpen(false);
    onCreated?.(res.order.id);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setError(null); }}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md hover:from-indigo-700 hover:to-violet-700">
          <Plus className="mr-1.5 h-4 w-4" />
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <DialogTitle className="flex items-center gap-2">
              <FileSignature className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Buat Transaksi Escrow Baru
            </DialogTitle>
            <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              UI-03
            </span>
          </div>
          <DialogDescription>
            Sebagai Penjual ({shortAddress(connectedWallet ?? "")}), daftarkan syarat
            transaksi ke smart contract Rekber3. Status awal:{" "}
            <strong className="text-foreground">CREATED</strong>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="esc-title">Judul Barang / Aset Digital</Label>
            <Input
              id="esc-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: NFT Art Collection #108 / Jasa Smart Contract"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="esc-desc">Deskripsi &amp; Syarat Serah Terima</Label>
            <Textarea
              id="esc-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Rincian spesifikasi file, metadata, atau ketentuan pengiriman..."
              rows={2}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="esc-cat">Kategori Aset</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as EscrowOrder["category"])}
              >
                <SelectTrigger id="esc-cat" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NFT_DIGITAL">NFT / Aset Digital</SelectItem>
                  <SelectItem value="DOMAIN_CODE">Domain / Source Code</SelectItem>
                  <SelectItem value="FREELANCE_SERVICE">Jasa Profesional</SelectItem>
                  <SelectItem value="HARDWARE_TECH">Hardware / Tech</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="esc-buyer-preset">Pilih Cepat Pembeli</Label>
              <Select value={buyerAddress} onValueChange={setBuyerAddress}>
                <SelectTrigger id="esc-buyer-preset" className="w-full">
                  <SelectValue placeholder="Pilih Buyer" />
                </SelectTrigger>
                <SelectContent>
                  {wallets.map((w) => (
                    <SelectItem key={w.address} value={w.address}>
                      {w.label} ({shortAddress(w.address)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="esc-buyer">Alamat Wallet Pembeli (0x…)</Label>
            <Input
              id="esc-buyer"
              value={buyerAddress}
              onChange={(e) => setBuyerAddress(e.target.value)}
              className="font-mono text-xs"
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="esc-amount">Nominal Harga</Label>
              <Input
                id="esc-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="esc-token">Token Pembayaran</Label>
              <Select value={token} onValueChange={(v) => setToken(v as TokenSymbol)}>
                <SelectTrigger id="esc-token" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="POL">POL (Native Polygon)</SelectItem>
                  <SelectItem value="USDC">USDC (ERC-20 Stablecoin)</SelectItem>
                  <SelectItem value="USDT">USDT (ERC-20 Stablecoin)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="esc-ship" className="text-xs">
                Shipping Deadline (jam)
              </Label>
              <Input
                id="esc-ship"
                type="number"
                min="1"
                value={shippingHours}
                onChange={(e) => setShippingHours(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="esc-insp" className="text-xs">
                Inspection (jam)
              </Label>
              <Input
                id="esc-insp"
                type="number"
                min="1"
                value={inspectionHours}
                onChange={(e) => setInspectionHours(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="esc-disp" className="text-xs">
                Dispute Resp. (jam)
              </Label>
              <Input
                id="esc-disp"
                type="number"
                min="1"
                value={disputeHours}
                onChange={(e) => setDisputeHours(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="rounded-lg border border-indigo-500/25 bg-indigo-500/10 p-3 text-xs text-slate-700 dark:text-slate-300">
            Fee protokol efektif untuk stake RKB3 Anda:{" "}
            <strong className="text-indigo-700 dark:text-indigo-300">
              {(feeBps / 100).toFixed(2)}%
            </strong>{" "}
            • Transaksi akan memancarkan event{" "}
            <code className="font-mono font-semibold">OrderCreated</code>.
          </div>

          {error && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              type="submit"
              className="bg-gradient-to-r from-indigo-600 to-violet-600 text-white"
            >
              Simpan &amp; Tandatangani Order
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
