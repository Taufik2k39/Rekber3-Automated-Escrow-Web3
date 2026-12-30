import { useEffect, useState, type FormEvent } from "react";
import { UserCircle2, Wallet, Award, Coins, CheckCircle2, Copy } from "lucide-react";
import { useEscrow } from "@/src/context/EscrowContext";
import {
  SUPPORTED_NETWORKS,
  calculateProtocolFeeBps,
  formatTokenAmount,
} from "@/src/lib/escrow-engine";
import type { NetworkId, TokenSymbol, UserRole } from "@/src/types/escrow";
import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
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

export default function ProfilePage() {
  const {
    connectedWallet,
    activeWalletAccount,
    activeProfile,
    networkId,
    switchNetwork,
    saveProfile,
    notify,
  } = useEscrow();

  const [displayName, setDisplayName] = useState(
    activeProfile?.displayName ?? activeWalletAccount?.label ?? ""
  );
  const [email, setEmail] = useState(activeProfile?.email ?? "");
  const [bio, setBio] = useState(activeProfile?.bio ?? "");
  const [preferredRole, setPreferredRole] = useState<UserRole>(
    activeProfile?.preferredRole ?? activeWalletAccount?.defaultRole ?? "BUYER"
  );

  useEffect(() => {
    setDisplayName(activeProfile?.displayName ?? activeWalletAccount?.label ?? "");
    setEmail(activeProfile?.email ?? "");
    setBio(activeProfile?.bio ?? "");
    setPreferredRole(
      activeProfile?.preferredRole ?? activeWalletAccount?.defaultRole ?? "BUYER"
    );
  }, [activeProfile, activeWalletAccount]);

  const staked = activeProfile?.rkb3Staked ?? 0;
  const effectiveFeeBps = calculateProtocolFeeBps(staked);
  const rebatePct = Math.round(((100 - effectiveFeeBps) / 100) * 100);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    saveProfile({ displayName, email, bio, preferredRole });
  };

  const handleCopyAddress = () => {
    if (!connectedWallet) return;
    navigator.clipboard?.writeText(connectedWallet).catch(() => {});
    notify("info", "Alamat Disalin", connectedWallet);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <p className="text-xs font-bold tracking-wider text-indigo-700 uppercase dark:text-indigo-400">
          UI-02 • Profil &amp; Identitas On-Chain
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl dark:text-white">
          Profil Pengguna &amp; Pengaturan Wallet
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Kelola metadata tampilan yang terikat pada alamat publik non-kustodian,
          pantau saldo token, serta diskon protocol fee dari staking RKB3.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="border-white/60 bg-white/70 backdrop-blur-xl lg:col-span-7 dark:border-slate-800 dark:bg-slate-900/65">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCircle2 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Data Profil Terikat Wallet
            </CardTitle>
            <CardDescription>
              Perubahan disimpan di sisi client (menunggu integrasi Model &amp; Controller backend).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="prof-address">Alamat Wallet Publik</Label>
                <div className="flex gap-2">
                  <Input
                    id="prof-address"
                    value={connectedWallet ?? ""}
                    readOnly
                    className="font-mono text-xs bg-slate-100/80 dark:bg-slate-950/60"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleCopyAddress}
                    aria-label="Salin alamat wallet"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="prof-name">Nama Tampilan</Label>
                  <Input
                    id="prof-name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-role">Peran Utama</Label>
                  <Select
                    value={preferredRole}
                    onValueChange={(v) => setPreferredRole(v as UserRole)}
                  >
                    <SelectTrigger id="prof-role" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BUYER">Pembeli (Buyer)</SelectItem>
                      <SelectItem value="SELLER">Penjual (Seller)</SelectItem>
                      <SelectItem value="ARBITER">Arbiter / Resolver</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-email">Email Kontak</Label>
                <Input
                  id="prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@students.amikom.ac.id"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prof-bio">Bio Singkat</Label>
                <Textarea
                  id="prof-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={3}
                />
              </div>

              <Button type="submit" className="bg-indigo-600 text-white hover:bg-indigo-700">
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Simpan Perubahan Profil
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-5 lg:col-span-5">
          <Card className="border-white/60 bg-white/70 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/65">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wallet className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                Saldo Token &amp; Jaringan
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="prof-net">Jaringan Aktif</Label>
                <Select
                  value={networkId}
                  onValueChange={(v) => switchNetwork(v as NetworkId)}
                >
                  <SelectTrigger id="prof-net" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(SUPPORTED_NETWORKS) as NetworkId[]).map((id) => (
                      <SelectItem key={id} value={id}>
                        {SUPPORTED_NETWORKS[id].name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {(["POL", "USDC", "USDT", "RKB3"] as TokenSymbol[]).map((sym) => (
                  <div
                    key={sym}
                    className="rounded-xl border border-slate-200/70 bg-white/60 p-3 dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {sym}
                    </p>
                    <p className="mt-0.5 text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatTokenAmount(
                        activeWalletAccount?.balances[sym] ?? 0,
                        sym
                      )}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="border-white/60 bg-white/70 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/65">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Coins className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                Utilitas Staking RKB3
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">RKB3 Di-stake</span>
                <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                  {staked.toLocaleString("id-ID")} RKB3
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">Protocol Fee Efektif</span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400">
                  {(effectiveFeeBps / 100).toFixed(2)}% ({rebatePct}% rebate)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600 dark:text-slate-400">Skor Reputasi</span>
                <span className="inline-flex items-center gap-1 font-bold text-indigo-700 dark:text-indigo-300">
                  <Award className="h-4 w-4" />
                  {activeProfile?.reputationScore ?? 95}/100
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
