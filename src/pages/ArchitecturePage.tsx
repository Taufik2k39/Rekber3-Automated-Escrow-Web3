import {
  Wallet,
  Monitor,
  Network,
  Database,
  ShieldCheck,
  Coins,
  ArrowRight,
  Lock,
  Scale,
  CheckCircle2,
} from "lucide-react";
import { RKB3_TOKENOMICS } from "@/src/lib/escrow-engine";
import { Link } from "@/src/lib/router";
import { Button } from "@/src/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/src/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/src/components/ui/tabs";

const ARCHITECTURE_LAYERS = [
  {
    step: "01",
    name: "Client & Wallet Layer",
    subtitle: "Browser + Non-Custodial Signer (MetaMask / Mobile Wallet)",
    icon: Wallet,
    accent: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/15",
    description:
      "Antarmuka web berinteraksi langsung dengan signer non-kustodian untuk menandatangani createEscrow, fundEscrow, confirmDelivery, openDispute, dan claimTimeout tanpa menyerahkan kunci privat ke server.",
  },
  {
    step: "02",
    name: "Presentation & Application Layer",
    subtitle: "Frontend Web3 dApp (React + Tailwind + Radix UI)",
    icon: Monitor,
    accent: "text-violet-600 dark:text-violet-400 bg-violet-500/15",
    description:
      "Menampilkan status escrow real-time, hitung mundur timelock, bukti transaksi, serta formulir aksi UI-01 s/d UI-11 dengan meneruskan panggilan baca/tulis melalui provider RPC.",
  },
  {
    step: "03",
    name: "Connectivity & Indexing Layer",
    subtitle: "Provider RPC (Alchemy / Infura / QuickNode) + The Graph Indexer",
    icon: Network,
    accent: "text-sky-600 dark:text-sky-400 bg-sky-500/15",
    description:
      "Node RPC menghubungkan frontend ke jaringan Polygon untuk membaca state & mengirim transaksi, sementara indexer mendengarkan event kontrak agar riwayat pesanan tampil cepat di UI.",
  },
  {
    step: "04",
    name: "Off-Chain Storage & Verification Layer",
    subtitle: "IPFS / Decentralized Storage + Oracle Verification",
    icon: Database,
    accent: "text-amber-600 dark:text-amber-400 bg-amber-500/15",
    description:
      "Menyimpan berkas bukti pengiriman, metadata NFT, dan dokumen sengketa di luar blockchain dengan hash CID yang dicatat on-chain untuk menjamin integritas dan efisiensi gas.",
  },
  {
    step: "05",
    name: "On-Chain Settlement Layer",
    subtitle: "Rekber3Escrow Smart Contracts (Polygon Layer 2 EVM)",
    icon: ShieldCheck,
    accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/15",
    description:
      "Menjalankan state machine ketat dengan ReentrancyGuard & Checks-Effects-Interactions, mengunci dana native POL/ERC-20, menghitung fee protokol, dan memancarkan event audit immutable.",
  },
];

const UI_USE_CASES = [
  { id: "UI-01", name: "Login / Koneksi Wallet", actor: "Semua Pengguna", start: "Belum terhubung", end: "Wallet terhubung di Polygon", route: "/auth/login" },
  { id: "UI-02", name: "Register / Profil Pengguna", actor: "Pengguna Baru", start: "Wallet terhubung", end: "Profil tersimpan & dashboard aktif", route: "/profile" },
  { id: "UI-03", name: "Buat Transaksi Escrow", actor: "Penjual (Seller)", start: "Terautentikasi", end: "CREATED (OrderCreated)", route: "/escrows" },
  { id: "UI-04", name: "Pendanaan / Kunci Dana", actor: "Pembeli (Buyer)", start: "CREATED", end: "LOCKED / FUNDED (FundsLocked)", route: "/escrows" },
  { id: "UI-05", name: "Klaim Refund Timeout Pengiriman (Rule 1)", actor: "Pembeli (Buyer)", start: "LOCKED & lewat tenggat kirim", end: "REFUNDED (RefundIssued)", route: "/escrows" },
  { id: "UI-06", name: "Konfirmasi Pengiriman", actor: "Penjual (Seller)", start: "LOCKED", end: "SHIPPED (ItemShipped)", route: "/escrows" },
  { id: "UI-07", name: "Konfirmasi Penerimaan (Rule 2)", actor: "Pembeli (Buyer)", start: "SHIPPED", end: "COMPLETED (FundsReleased)", route: "/escrows" },
  { id: "UI-08", name: "Klaim Auto-Release Timeout (Rule 3)", actor: "Pembeli / Penjual", start: "SHIPPED & lewat inspeksi", end: "COMPLETED (FundsReleased)", route: "/escrows" },
  { id: "UI-09", name: "Ajukan Sengketa / Dispute (Rule 4)", actor: "Pembeli (Buyer)", start: "SHIPPED (sebelum batas)", end: "DISPUTED (DisputeRaised)", route: "/disputes" },
  { id: "UI-10", name: "Persetujuan Refund Sengketa (Rule 5)", actor: "Penjual (Seller)", start: "DISPUTED", end: "RESOLVED - REFUNDED", route: "/disputes" },
  { id: "UI-11", name: "Klaim Refund Timeout Sengketa (Rule 6)", actor: "Pembeli (Buyer)", start: "DISPUTED & lewat tenggat", end: "RESOLVED - REFUNDED", route: "/disputes" },
];

const BAR_COLORS = [
  "bg-indigo-600",
  "bg-violet-600",
  "bg-emerald-600",
  "bg-amber-500",
  "bg-sky-500",
];

export default function ArchitecturePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="text-xs font-bold tracking-wider text-violet-700 uppercase dark:text-violet-400">
          Dokumen Whitepaper Rekber3
        </p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl dark:text-white">
          Arsitektur Sistem, Alur Kerja &amp; Tokenomics RKB3
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Pemetaan teknis 5 Lapisan Arsitektur Utama, alur interaksi data &amp;
          transaksi, state machine escrow, serta distribusi token RKB3.
        </p>
      </div>

      <Tabs defaultValue="layers" className="space-y-4">
        <TabsList className="flex h-auto flex-wrap justify-start gap-1 bg-white/60 p-1 backdrop-blur-md dark:bg-slate-900/60">
          <TabsTrigger value="layers">5 Lapisan Arsitektur</TabsTrigger>
          <TabsTrigger value="flow">Alur Data &amp; State Machine</TabsTrigger>
          <TabsTrigger value="usecases">UI Use Case (UI-01 s/d UI-11)</TabsTrigger>
          <TabsTrigger value="tokenomics">Tokenomics (RKB3)</TabsTrigger>
        </TabsList>

        {/* Tab 1: 5 Lapisan Arsitektur Utama */}
        <TabsContent value="layers" className="space-y-3">
          {ARCHITECTURE_LAYERS.map((layer) => {
            const Icon = layer.icon;
            return (
              <Card
                key={layer.step}
                className="border-white/65 bg-white/75 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70"
              >
                <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start">
                  <div className="flex items-center gap-3 sm:w-16 sm:flex-col sm:items-center">
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${layer.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-500">
                      Layer {layer.step}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {layer.name}
                    </h3>
                    <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                      {layer.subtitle}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {layer.description}
                    </p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        {/* Tab 2: Alur Interaksi Data & State Machine */}
        <TabsContent value="flow" className="space-y-5">
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="border-white/65 bg-white/75 p-5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
              <Lock className="mb-2 h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <p className="text-xs font-bold text-indigo-700 uppercase dark:text-indigo-400">
                Tahap 1
              </p>
              <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                Inisiasi &amp; Pendanaan
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Seller membuat kesepakatan (CREATED), lalu Buyer menandatangani
                transaksi pendanaan (FUNDED) ke smart contract Polygon untuk
                mengunci dana beserta timestamp batas waktu.
              </p>
            </Card>
            <Card className="border-white/65 bg-white/75 p-5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
              <Database className="mb-2 h-5 w-5 text-amber-600 dark:text-amber-400" />
              <p className="text-xs font-bold text-indigo-700 uppercase dark:text-indigo-400">
                Tahap 2
              </p>
              <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                Pemantauan &amp; Bukti
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Indexer membaca event on-chain secara real-time, sedangkan bukti
                pengiriman &amp; sengketa disimpan off-chain di IPFS dengan hash
                referensi yang diikat ke transaksi.
              </p>
            </Card>
            <Card className="border-white/65 bg-white/75 p-5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
              <CheckCircle2 className="mb-2 h-5 w-5 text-teal-600 dark:text-teal-400" />
              <p className="text-xs font-bold text-indigo-700 uppercase dark:text-indigo-400">
                Tahap 3
              </p>
              <h3 className="mt-1 text-base font-bold text-slate-900 dark:text-white">
                Penyelesaian (Settlement)
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Dana dilepas ke Seller setelah konfirmasi Buyer (Rule 2), otomatis
                saat masa inspeksi lewat (Rule 3), atau dikembalikan saat timeout
                kirim (Rule 1) / resolusi sengketa (Rule 5 &amp; 6).
              </p>
            </Card>
          </div>

          <Card className="border-white/65 bg-white/75 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
            <CardHeader>
              <CardTitle className="text-base">
                Diagram State Machine: Rekber3Escrow
              </CardTitle>
              <CardDescription className="text-xs">
                CREATED → FUNDED → (REFUNDED | SHIPPED → (COMPLETED | DISPUTED → RESOLVED_REFUNDED))
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <svg
                viewBox="0 0 950 280"
                className="h-auto w-full min-w-[680px]"
                role="img"
                aria-label="Diagram State Machine Automated Escrow Rekber3"
              >
                <defs>
                  <marker id="arrowIndigo" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#6366f1" />
                  </marker>
                  <marker id="arrowRose" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#e11d48" />
                  </marker>
                  <marker id="arrowTeal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#0d9488" />
                  </marker>
                  <marker id="arrowOrange" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#ea580c" />
                  </marker>
                  <marker id="arrowFuchsia" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#c026d3" />
                  </marker>
                </defs>

                {/* Connectors */}
                <line x1="150" y1="120" x2="210" y2="120" stroke="#6366f1" strokeWidth="2.5" markerEnd="url(#arrowIndigo)" />
                <line x1="345" y1="120" x2="410" y2="120" stroke="#6366f1" strokeWidth="2.5" markerEnd="url(#arrowIndigo)" />
                <line x1="277" y1="150" x2="277" y2="205" stroke="#e11d48" strokeWidth="2.2" markerEnd="url(#arrowRose)" />
                <line x1="545" y1="100" x2="625" y2="60" stroke="#0d9488" strokeWidth="2.5" markerEnd="url(#arrowTeal)" />
                <line x1="545" y1="140" x2="625" y2="180" stroke="#ea580c" strokeWidth="2.5" markerEnd="url(#arrowOrange)" />
                <line x1="760" y1="180" x2="808" y2="180" stroke="#c026d3" strokeWidth="2.5" markerEnd="url(#arrowFuchsia)" />

                {/* Nodes */}
                <rect x="25" y="90" width="125" height="60" rx="12" fill="#4f46e5" />
                <text x="87" y="117" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="700">CREATED</text>
                <text x="87" y="135" textAnchor="middle" fill="#e0e7ff" fontSize="10">UI-03 (Seller)</text>

                <rect x="210" y="90" width="135" height="60" rx="12" fill="#059669" />
                <text x="277" y="117" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="700">FUNDED</text>
                <text x="277" y="135" textAnchor="middle" fill="#d1fae5" fontSize="10">UI-04 (Locked)</text>

                <rect x="210" y="205" width="135" height="50" rx="10" fill="#be123c" />
                <text x="277" y="227" textAnchor="middle" fill="#ffffff" fontSize="12" fontWeight="700">REFUNDED</text>
                <text x="277" y="242" textAnchor="middle" fill="#ffe4e6" fontSize="10">UI-05 (Rule 1)</text>

                <rect x="410" y="90" width="135" height="60" rx="12" fill="#d97706" />
                <text x="477" y="117" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="700">SHIPPED</text>
                <text x="477" y="135" textAnchor="middle" fill="#fef3c7" fontSize="10">UI-06 (Timelock)</text>

                <rect x="625" y="25" width="170" height="65" rx="12" fill="#0d9488" />
                <text x="710" y="53" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="700">COMPLETED</text>
                <text x="710" y="71" textAnchor="middle" fill="#ccfbf1" fontSize="10">UI-07 / UI-08 (Rule 2 &amp; 3)</text>

                <rect x="625" y="150" width="135" height="60" rx="12" fill="#ea580c" />
                <text x="692" y="177" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="700">DISPUTED</text>
                <text x="692" y="195" textAnchor="middle" fill="#ffedd5" fontSize="10">UI-09 (Rule 4)</text>

                <rect x="808" y="150" width="118" height="60" rx="12" fill="#a21caf" />
                <text x="867" y="177" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="700">RESOLVED</text>
                <text x="867" y="195" textAnchor="middle" fill="#fae8ff" fontSize="10">UI-10 / UI-11</text>

                {/* Labels */}
                <text x="180" y="110" textAnchor="middle" fill="currentColor" fontSize="10" opacity="0.75">lock</text>
                <text x="377" y="110" textAnchor="middle" fill="currentColor" fontSize="10" opacity="0.75">ship</text>
                <text x="313" y="182" textAnchor="middle" fill="#f43f5e" fontSize="10" fontWeight="600">timeout</text>
              </svg>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 3: UI Use Case Matrix */}
        <TabsContent value="usecases">
          <Card className="overflow-hidden border-white/65 bg-white/75 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
            <CardHeader>
              <CardTitle className="text-base">
                Matriks UI Use Case (UI-01 s/d UI-11)
              </CardTitle>
              <CardDescription className="text-xs">
                Seluruh skenario pada tabel whitepaper telah dipetakan ke halaman interaktif di aplikasi ini.
              </CardDescription>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-y border-slate-200/80 bg-slate-100/80 text-[11px] font-bold text-slate-600 uppercase dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">ID</th>
                    <th className="px-4 py-3">Use Case UI</th>
                    <th className="px-4 py-3">Aktor Utama</th>
                    <th className="px-4 py-3">Status Awal</th>
                    <th className="px-4 py-3">Output / Status Akhir</th>
                    <th className="px-4 py-3 text-right">Uji</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/80">
                  {UI_USE_CASES.map((uc) => (
                    <tr
                      key={uc.id}
                      className="transition hover:bg-indigo-500/5 dark:hover:bg-indigo-500/10"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-indigo-700 dark:text-indigo-400">
                        {uc.id}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {uc.name}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                        {uc.actor}
                      </td>
                      <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                        {uc.start}
                      </td>
                      <td className="px-4 py-3 font-medium text-emerald-700 dark:text-emerald-400">
                        {uc.end}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs">
                          <Link href={uc.route}>
                            Buka
                            <ArrowRight className="ml-1 h-3 w-3" />
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 4: Tokenomics RKB3 */}
        <TabsContent value="tokenomics" className="space-y-5">
          <Card className="border-white/65 bg-white/75 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Coins className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                Distribusi Suplai Tetap: 100.000.000 RKB3
              </CardTitle>
              <CardDescription className="text-xs">
                Token utilitas &amp; tata kelola; pembayaran pokok escrow tetap
                menggunakan POL atau stablecoin ERC-20.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Segmented proportional bar */}
              <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                {RKB3_TOKENOMICS.map((item, idx) => (
                  <div
                    key={item.category}
                    style={{ width: `${item.percent}%` }}
                    className={`${BAR_COLORS[idx]} h-full`}
                    title={`${item.category}: ${item.percent}%`}
                  />
                ))}
              </div>

              <div className="space-y-2.5">
                {RKB3_TOKENOMICS.map((item, idx) => (
                  <div
                    key={item.category}
                    className="flex flex-col gap-1 rounded-xl border border-slate-200/70 bg-white/60 p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-950/50"
                  >
                    <div className="min-w-0 flex-1 pr-4">
                      <div className="flex items-center gap-2">
                        <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${BAR_COLORS[idx]}`} />
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          {item.category}
                        </span>
                      </div>
                      <p className="mt-1 pl-4 text-xs text-slate-600 dark:text-slate-400">
                        {item.vesting}
                      </p>
                    </div>
                    <div className="pl-4 text-left sm:pl-0 sm:text-right">
                      <p className="text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {item.percent}%
                      </p>
                      <p className="font-mono text-[11px] text-slate-500">
                        {item.amount}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-3">
            <Card className="border-white/65 bg-white/75 p-5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Fee Rebate (Diskon Biaya)
              </p>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                Pengunci RKB3 memperoleh diskon protocol fee dari 1,00% hingga 0,40%
                pada setiap settlement yang selesai.
              </p>
            </Card>
            <Card className="border-white/65 bg-white/75 p-5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
              <Scale className="mb-1.5 h-4 w-4 text-orange-600 dark:text-orange-400" />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Staking Resolver &amp; Slashing
              </p>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                Arbiter mempertaruhkan RKB3 sebagai jaminan kejujuran; keputusan
                sesuai konsensus memperoleh reward dispute pool.
              </p>
            </Card>
            <Card className="border-white/65 bg-white/75 p-5 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/70">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Tata Kelola (Governance)
              </p>
              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
                Pemegang RKB3 memberikan suara atas parameter fee, default timeout,
                serta daftar oracle eksternal yang disetujui.
              </p>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
