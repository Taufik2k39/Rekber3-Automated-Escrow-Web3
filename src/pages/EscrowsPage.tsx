import { useMemo, useState } from "react";
import { Search, Filter } from "lucide-react";
import { useEscrow } from "@/src/context/EscrowContext";
import { CreateEscrowDialog } from "@/src/components/CreateEscrowDialog";
import { EscrowOrderCard } from "@/src/components/EscrowOrderCard";
import { Input } from "@/src/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/src/components/ui/tabs";
import { Card } from "@/src/components/ui/card";

type FilterKey = "ALL" | "CREATED" | "FUNDED" | "SHIPPED" | "DISPUTED" | "FINAL";

export default function EscrowsPage() {
  const { orders } = useEscrow();
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [search, setSearch] = useState("");

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      const matchesTab =
        filter === "ALL"
          ? true
          : filter === "FINAL"
            ? o.state === "COMPLETED" ||
              o.state === "REFUNDED" ||
              o.state === "RESOLVED_REFUNDED"
            : o.state === filter;
      const matchesSearch =
        !q ||
        o.id.toLowerCase().includes(q) ||
        o.title.toLowerCase().includes(q) ||
        o.buyerAddress.toLowerCase().includes(q) ||
        o.sellerAddress.toLowerCase().includes(q);
      return matchesTab && matchesSearch;
    });
  }, [orders, filter, search]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wider text-emerald-700 uppercase dark:text-emerald-400">
            UI-03 s/d UI-08 • Siklus Transaksi Escrow
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 md:text-3xl dark:text-white">
            Transaksi &amp; Order Smart Contract
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Buat order baru (Seller), kunci dana (Buyer), konfirmasi pengiriman,
            atau picu auto-refund &amp; auto-release saat timelock berakhir.
          </p>
        </div>
        <CreateEscrowDialog />
      </div>

      {/* Controls bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as FilterKey)}>
          <TabsList className="flex h-auto flex-wrap justify-start gap-1 bg-white/60 p-1 backdrop-blur-md dark:bg-slate-900/60">
            <TabsTrigger value="ALL">Semua ({orders.length})</TabsTrigger>
            <TabsTrigger value="CREATED">
              Created ({orders.filter((o) => o.state === "CREATED").length})
            </TabsTrigger>
            <TabsTrigger value="FUNDED">
              Funded ({orders.filter((o) => o.state === "FUNDED").length})
            </TabsTrigger>
            <TabsTrigger value="SHIPPED">
              Shipped ({orders.filter((o) => o.state === "SHIPPED").length})
            </TabsTrigger>
            <TabsTrigger value="DISPUTED">
              Disputed ({orders.filter((o) => o.state === "DISPUTED").length})
            </TabsTrigger>
            <TabsTrigger value="FINAL">
              Selesai / Refund (
              {
                orders.filter(
                  (o) =>
                    o.state === "COMPLETED" ||
                    o.state === "REFUNDED" ||
                    o.state === "RESOLVED_REFUNDED"
                ).length
              }
              )
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3 z-10 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari ID, judul, atau wallet..."
            className="bg-white/70 pl-9 backdrop-blur-md dark:bg-slate-900/65"
            aria-label="Cari transaksi escrow"
          />
        </div>
      </div>

      {/* Order list */}
      {filteredOrders.length === 0 ? (
        <Card className="items-center justify-center border-white/65 bg-white/65 p-10 text-center backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/60">
          <Filter className="mb-2 h-8 w-8 text-slate-400" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Tidak ada order yang cocok dengan filter ini.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Ubah kata kunci pencarian atau pilih tab status lainnya.
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order, idx) => (
            <EscrowOrderCard
              key={order.id}
              order={order}
              defaultExpanded={idx === 0}
            />
          ))}
        </div>
      )}
    </div>
  );
}
