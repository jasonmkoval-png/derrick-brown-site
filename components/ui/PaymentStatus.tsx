import type { PurchaseStatus } from "@/lib/types";

const LABELS: Record<PurchaseStatus, string> = {
  paid: "Paid",
  pending: "Payment pending",
  expired: "Not paid · expired",
  refunded: "Refunded",
};

const STYLES: Record<PurchaseStatus, { box: string; dot: string }> = {
  paid: { box: "bg-success/15 text-success", dot: "bg-success" },
  pending: { box: "border border-dashed border-line-strong text-fg", dot: "bg-fg" },
  expired: { box: "bg-surface-raised text-fg-subtle", dot: "bg-fg-subtle" },
  refunded: { box: "bg-surface-raised text-fg-subtle", dot: "bg-fg-subtle" },
};

/** Small label showing whether a purchase is paid, pending, expired or refunded. */
export function PaymentStatus({ status }: { status: PurchaseStatus }) {
  const s = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.16em] ${s.box}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {LABELS[status]}
    </span>
  );
}
