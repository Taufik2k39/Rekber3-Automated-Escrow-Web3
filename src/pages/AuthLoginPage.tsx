import { useState } from "react";
import {
  ShieldCheck,
  Wallet,
  ArrowRight,
  Lock,
  Scale,
  Cpu,
  Sun,
  Moon,
  AlertTriangle,
} from "lucide-react";
import { useEscrow } from "@/src/context/EscrowContext";
import { useRouter } from "@/src/lib/router";
import { useTheme } from "@/src/composable/useTheme";
import { SUPPORTED_NETWORKS, shortAddress } from "@/src/lib/escrow-engine";
import type { NetworkId } from "@/src/types/escrow";
import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import { Label } from "@/src/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select";

export default function AuthLoginPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { wallets, networkId, connectWallet, profiles } = useEscrow();
  const [selectedWallet, setSelectedWallet] = useState<string>(wallets[0].address);
  const [selectedNetwork, setSelectedNetwork] = useState<NetworkId>(networkId);

  const networkMeta = SUPPORTED_NETWORKS[selectedNetwork];

  const handleConnect = () => {
    const { isNewUser } = connectWallet(selectedWallet, selectedNetwork);
    if (!networkMeta.isSupported) {
      // tetap arahkan ke dashboard agar banner switch network terlihat jelas
      router.push("/dashboard");
      return;
    }
    if (isNewUser) {
      router.push("/auth/register");
    } else {
      router.push("/dashboard");
    }
  };

  return (
    <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center py-6 md:py-10">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-500/25">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Rekber3 Protocol
            </h1>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Automated Escrow Smart Contract • Polygon Layer 2
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={toggleTheme}
          className="border-white/60 bg-white/60 backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/60"
        >
          {theme === "dark" ? (
            <Moon className="mr-1.5 h-4 w-4 text-violet-300" />
          ) : (
            <Sun className="mr-1.5 h-4 w-4 text-amber-500" />
          )}
          {theme === "dark" ? "Gelap" : "Terang"}
        </Button>
      </div>

      <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left column: concise thesis & architecture highlights */}
        <div className="space-y-6 lg:col-span-7">
          <div className="space-y-3">
            <p className="text-xs font-bold tracking-widest text-indigo-700 uppercase dark:text-indigo-400">
              Trustless Settlement &amp; Automasi Sengketa
            </p>
            <h2 className="text-3xl leading-tight font-extrabold tracking-tight text-slate-900 sm:text-4xl md:text-5xl dark:text-white">
              Escrow Digital Tanpa Perantara di Jaringan Polygon
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-slate-700 md:text-base dark:text-slate-300">
              Kunci dana non-kustodian, atur batas waktu pengiriman dan inspeksi
              otomatis, serta selesaikan sengketa berbasis bukti IPFS dan kode
              smart contract immutable.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/60 bg-white/55 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/55">
              <Lock className="mb-2 h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Programmable Custody
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Dana hanya berpindah sesuai state machine kontrak &amp; timelock.
              </p>
            </div>
            <div className="rounded-xl border border-white/60 bg-white/55 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/55">
              <Scale className="mb-2 h-5 w-5 text-orange-600 dark:text-orange-400" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Automasi Sengketa
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Anti-spam disputeBond, hash bukti IPFS, dan auto-refund Rule 6.
              </p>
            </div>
            <div className="rounded-xl border border-white/60 bg-white/55 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/55">
              <Cpu className="mb-2 h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Polygon Layer 2
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Gas rendah ~26.58 Gwei dengan time-to-finality rata-rata 1,1 detik.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/60 bg-white/45 p-3.5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/45">
            <p className="mb-2 text-[11px] font-bold tracking-wider text-slate-600 uppercase dark:text-slate-400">
              Siklus State Machine Kontrak
            </p>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-semibold">
              {["CREATED", "FUNDED", "SHIPPED", "COMPLETED", "REFUNDED", "DISPUTED", "RESOLVED"].map(
                (st, i) => (
                  <span key={st} className="inline-flex items-center gap-1.5">
                    {i > 0 && <span className="text-slate-400">→</span>}
                    <span className="rounded bg-slate-900/8 px-2 py-0.5 text-slate-800 dark:bg-white/10 dark:text-slate-200">
                      {st}
                    </span>
                  </span>
                )
              )}
            </div>
          </div>
        </div>

        {/* Right column: UI-01 Wallet Connect Card */}
        <div className="lg:col-span-5">
          <Card className="border-white/70 bg-white/75 shadow-xl backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/80">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Wallet className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                  Koneksi Wallet Web3
                </CardTitle>
                <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                  UI-01
                </span>
              </div>
              <CardDescription>
                Autentikasi non-kustodian tanpa kata sandi terpusat. Pilih akun
                simulasi untuk menguji alur Pembeli, Penjual, atau Arbiter.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="wallet-select">Pilih Dompet (Signer)</Label>
                <div className="space-y-2">
                  {wallets.map((wallet) => {
                    const isSelected = selectedWallet === wallet.address;
                    const registered = Boolean(profiles[wallet.address.toLowerCase()]);
                    return (
                      <button
                        key={wallet.address}
                        type="button"
                        onClick={() => setSelectedWallet(wallet.address)}
                        className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                          isSelected
                            ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/50 dark:bg-indigo-500/15"
                            : "border-slate-200/80 bg-white/60 hover:bg-white dark:border-slate-800 dark:bg-slate-950/50 dark:hover:bg-slate-800/70"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            {wallet.label}
                          </p>
                          <p className="font-mono text-xs text-slate-600 dark:text-slate-400">
                            {shortAddress(wallet.address)}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end">
                          <span className="inline-flex w-fit rounded bg-slate-900/8 px-1.5 py-0.5 text-[10px] font-bold text-slate-700 dark:bg-white/10 dark:text-slate-300">
                            {wallet.defaultRole}
                          </span>
                          <span className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                            {registered ? "Terdaftar" : "Pengguna Baru"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="network-select">Jaringan Blockchain</Label>
                <Select
                  value={selectedNetwork}
                  onValueChange={(v) => setSelectedNetwork(v as NetworkId)}
                >
                  <SelectTrigger id="network-select" className="w-full bg-white/70 dark:bg-slate-950/60">
                    <SelectValue placeholder="Pilih jaringan" />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(SUPPORTED_NETWORKS) as NetworkId[]).map((id) => (
                      <SelectItem key={id} value={id}>
                        {SUPPORTED_NETWORKS[id].name} (ID: {SUPPORTED_NETWORKS[id].chainId})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {!networkMeta.isSupported && (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/15 p-2.5 text-xs text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Jaringan berbeda terdeteksi. Sistem akan meminta Anda beralih
                      ke Polygon Amoy / Polygon PoS setelah masuk.
                    </span>
                  </div>
                )}
              </div>

              <Button
                type="button"
                size="lg"
                onClick={handleConnect}
                className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md hover:from-indigo-700 hover:to-violet-700"
              >
                Hubungkan Wallet &amp; Lanjutkan
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>

              <p className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                Terintegrasi dengan <code className="font-mono">backend-python</code> (FastAPI + PostgreSQL) via <code className="font-mono">VITE_API_BASE_URL</code>.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
