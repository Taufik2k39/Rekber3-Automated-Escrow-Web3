import { getStateMeta } from "@/src/lib/escrow-engine";
import type { EscrowState } from "@/src/types/escrow";
import { cn } from "@/src/lib/utils";

interface StateBadgeProps {
  state: EscrowState;
  compact?: boolean;
  className?: string;
}

export function StateBadge({ state, compact = false, className }: StateBadgeProps) {
  const meta = getStateMeta(state);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide whitespace-nowrap",
        meta.tone,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", meta.dotColor)} />
      {compact ? meta.shortLabel : meta.label}
    </span>
  );
}
