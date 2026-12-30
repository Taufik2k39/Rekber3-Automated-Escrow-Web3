import { type ReactNode } from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";
import { usePathname } from "@/src/lib/router";
import { useEscrow } from "@/src/context/EscrowContext";
import Sidebar from "@/src/components/Sidebar";
import Navbar from "@/src/components/Navbar";

type AppShellProps = {
  children: ReactNode;
};

export default function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const { toast, dismissToast, networkInfo, switchNetwork, connectedWallet } = useEscrow();

  // Sembunyikan Sidebar & Navbar pada rute Koneksi Wallet (UI-01), Registrasi Profil (UI-02), dan root ("/")
  const hideSidebar =
    pathname === "/auth/login" ||
    pathname === "/auth/register" ||
    pathname === "/login" ||
    pathname === "/register" ||
    pathname === "/";

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-gradient-to-br from-slate-100 via-indigo-50/90 to-violet-100/90 text-slate-900 dark:from-[#0b0d17] dark:via-[#11152c] dark:to-[#131d24] dark:text-slate-100">
      {/* Ambient Polygon Web3 depth orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-indigo-500/20 blur-3xl dark:bg-violet-600/20" />
        <div className="absolute right-0 bottom-0 h-[28rem] w-[28rem] rounded-full bg-violet-500/15 blur-3xl dark:bg-emerald-500/12" />
      </div>

      {/* Sidebar Desktop (Tampil di md ke atas) */}
      {!hideSidebar && (
        <div className="fixed inset-y-0 left-0 z-30 hidden md:block">
          <Sidebar className="h-screen w-64" />
        </div>
      )}

      {/* Main Layout Area */}
      <div
        className={`relative z-10 flex h-full w-full flex-col ${
          hideSidebar ? "" : "md:pl-64"
        }`}
      >
        {/* Navbar Mobile */}
        {!hideSidebar && <Navbar />}

        {/* Banner peringatan jaringan tidak didukung (UI-01 network guard) */}
        {!hideSidebar && connectedWallet && !networkInfo.isSupported && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/40 bg-amber-500/20 px-4 py-2 text-xs font-medium text-amber-950 backdrop-blur-md dark:text-amber-100">
            <span>
              Jaringan aktif ({networkInfo.name}) tidak didukung protokol Rekber3. Beralih ke Polygon L2 untuk menjalankan transaksi escrow.
            </span>
            <button
              type="button"
              onClick={() => switchNetwork("polygon-amoy")}
              className="rounded-lg bg-amber-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-amber-700"
            >
              Pindah ke Polygon Amoy
            </button>
          </div>
        )}

        {/* Area Konten Utama Halaman (UI-01 s/d UI-11) */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8">{children}</main>
      </div>

      {/* Toast Notification Non-Blocking */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-4 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-white/40 bg-white/85 p-3.5 shadow-xl backdrop-blur-xl dark:border-slate-700/70 dark:bg-slate-900/90"
        >
          {toast.kind === "success" && (
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          )}
          {toast.kind === "error" && (
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          {toast.kind === "info" && (
            <Info className="mt-0.5 size-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {toast.title}
            </p>
            {toast.detail && (
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                {toast.detail}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Tutup notifikasi"
            className="rounded-md p-1 text-slate-500 transition hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
}
