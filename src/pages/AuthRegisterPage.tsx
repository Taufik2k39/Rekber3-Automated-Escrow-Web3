import { useState, type FormEvent } from "react";
import { ShieldCheck, UserPlus, ArrowRight, Wallet } from "lucide-react";
import { useEscrow } from "@/src/context/EscrowContext";
import { useRouter } from "@/src/lib/router";
import { shortAddress } from "@/src/lib/escrow-engine";
import type { UserRole } from "@/src/types/escrow";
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

export default function AuthRegisterPage() {
  const router = useRouter();
  const { connectedWallet, activeWalletAccount, saveProfile } = useEscrow();

  const [displayName, setDisplayName] = useState(
    activeWalletAccount?.label.split(" (")[0] ?? ""
  );
  const [email, setEmail] = useState("");
  const [preferredRole, setPreferredRole] = useState<UserRole>(
    activeWalletAccount?.defaultRole ?? "BUYER"
  );
  const [bio, setBio] = useState(
    "Pengguna ekosistem escrow terdesentralisasi Rekber3."
  );
  const [error, setError] = useState<string | null>(null);

  if (!connectedWallet) {
    return (
      <div className="mx-auto flex min-h-full max-w-md flex-col items-center justify-center">
        <Card className="w-full border-white/70 bg-white/80 backdrop-blur-xl dark:border-slate-700 dark:bg-slate-900/80">
          <CardHeader>
            <CardTitle>Wallet Belum Terhubung</CardTitle>
            <CardDescription>
              Selesaikan koneksi wallet (UI-01) sebelum mendaftarkan profil pengguna.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => router.push("/auth/login")} className="w-full">
              <Wallet className="mr-2 h-4 w-4" />
              Kembali ke Koneksi Wallet
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = saveProfile({ displayName, email, bio, preferredRole });
    if (!res.ok) {
      setError(res.error ?? "Gagal menyimpan profil.");
      return;
    }
    router.push("/dashboard");
  };

  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col justify-center py-6">
      <div className="mb-6 flex items-center justify-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="text-left">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            Rekber3
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Registrasi Identitas Wallet (UI-02)
          </p>
        </div>
      </div>

      <Card className="border-white/70 bg-white/80 shadow-xl backdrop-blur-xl dark:border-slate-700/80 dark:bg-slate-900/80">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-lg">
              <UserPlus className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Lengkapi Profil Pengguna
            </CardTitle>
            <span className="rounded-md bg-indigo-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              UI-02
            </span>
          </div>
          <CardDescription>
            Profil ini akan diikat ke alamat publik wallet{" "}
            <span className="font-mono font-semibold text-slate-900 dark:text-white">
              {shortAddress(connectedWallet)}
            </span>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reg-wallet">Alamat Wallet Publik</Label>
              <Input
                id="reg-wallet"
                value={connectedWallet}
                readOnly
                className="font-mono text-xs bg-slate-100/80 dark:bg-slate-950/60"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reg-name">Nama Tampilan</Label>
              <Input
                id="reg-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Fransiskus Yun Aga"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="reg-email">Email Notifikasi (Opsional)</Label>
                <Input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@domain.id"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-role">Peran Utama</Label>
                <Select
                  value={preferredRole}
                  onValueChange={(v) => setPreferredRole(v as UserRole)}
                >
                  <SelectTrigger id="reg-role" className="w-full">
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
              <Label htmlFor="reg-bio">Deskripsi Singkat</Label>
              <Textarea
                id="reg-bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
              />
            </div>

            {error && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white hover:from-indigo-700 hover:to-violet-700"
            >
              Simpan Profil &amp; Masuk Dashboard
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
