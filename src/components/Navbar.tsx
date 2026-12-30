import { useState } from "react";
import { Menu, ShieldCheck } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/src/components/ui/sheet";
import Sidebar from "@/src/components/Sidebar";
import { useEscrow } from "@/src/context/EscrowContext";
import { shortAddress } from "@/src/lib/escrow-engine";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { connectedWallet, networkInfo } = useEscrow();

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/50 bg-white/55 px-4 backdrop-blur-xl md:hidden dark:border-slate-800/80 dark:bg-slate-950/60">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="flex flex-col">
          <h1 className="text-base font-bold leading-tight text-slate-900 dark:text-white">
            Rekber3
          </h1>
          <span className="text-[10px] font-medium text-slate-600 dark:text-slate-400">
            {networkInfo.chainId === 80002
              ? "Polygon Amoy"
              : networkInfo.chainId === 137
                ? "Polygon PoS"
                : "Jaringan Salah"}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {connectedWallet && (
          <span className="rounded-lg border border-white/60 bg-white/60 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200">
            {shortAddress(connectedWallet)}
          </span>
        )}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button
              variant="outline"
              size="icon"
              className="border-white/60 bg-white/70 text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            className="w-64 max-w-[85vw] border-0 bg-transparent p-0 shadow-none"
            showCloseButton={false}
          >
            <SheetTitle className="sr-only">Menu Navigasi Rekber3</SheetTitle>
            <SheetDescription className="sr-only">
              Navigasi Dashboard Escrow, Transaksi, Pusat Sengketa, Arsitektur, dan Profil Wallet
            </SheetDescription>
            <Sidebar className="h-full w-full" onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
