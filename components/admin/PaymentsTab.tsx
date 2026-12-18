"use client";

import { Alert, Spinner } from "@/components/ui/form";
import { PaymentStatus } from "@/components/ui/PaymentStatus";
import { getRecentPurchases } from "@/lib/data";
import { priceLabel } from "@/lib/format";
import { useAsync, useDataVersion } from "@/lib/hooks";
import { formatShortDate, formatTime, formatTimeRange } from "@/lib/time";
import { Empty, Panel } from "./ui";

/**
 * Recent purchases and whether they were paid. Card payments happen on
 * Stripe; this shows what the website recorded. Full payment details
 * (fees, refunds, payouts) are in the Stripe dashboard.
 */
export function PaymentsTab() {
  const version = useDataVersion();
  const rows = useAsync(() => getRecentPurchases(50), [version]);

  if (rows.error) return <Alert title="Couldn't load payments">{String(rows.error)}</Alert>;
  if (!rows.data)
    return (
      <div role="status" className="flex items-center gap-3 text-fg-muted">
        <Spinner /> Loading…
      </div>
    );

  return (
    <Panel
      title="Recent payments"
      description={
        <>
          The last 50 purchases. <strong>Paid</strong>: the sessions are in the customer&rsquo;s account.{" "}
          <strong>Payment pending</strong>: the customer is on Stripe&rsquo;s payment page and the time is held for
          them. <strong>Not paid · expired</strong>: they left without paying; nothing was charged and the time was
          released. <strong>Free</strong>: a free Assessment &amp; Evaluation, booked with no payment. Fees, refunds
          and payouts are in your Stripe dashboard.
        </>
      }
    >
      {rows.data.length === 0 ? (
        <Empty>No purchases yet.</Empty>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {rows.data.map(({ purchase, package: pkg, customer, firstSession, slotLost: lost }) => {
            return (
              <li key={purchase.id} className="grid gap-2 py-4 text-sm sm:grid-cols-[1fr_auto] sm:items-start">
                <div>
                  <p className="font-semibold">
                    {customer?.name ?? "Customer"}{" "}
                    <span className="font-normal text-fg-muted">· {pkg?.name ?? purchase.packageId}</span>
                  </p>
                  {customer && (
                    <p className="break-all text-fg-muted">
                      <a className="underline underline-offset-2 hover:text-primary" href={`mailto:${customer.email}`}>
                        {customer.email}
                      </a>
                      {customer.phone && <> · {customer.phone}</>}
                    </p>
                  )}
                  {firstSession && (
                    <p className="mt-1 text-xs text-fg-subtle">
                      First session: {formatShortDate(firstSession.start)},{" "}
                      {formatTimeRange(firstSession.start, firstSession.end)}
                      {purchase.status === "pending" && firstSession.holdExpiresAt
                        ? ` · held until ${formatTime(firstSession.holdExpiresAt)}`
                        : ""}
                    </p>
                  )}
                  {lost && (
                    <p className="mt-1 text-xs font-semibold text-danger">
                      Paid, but the first session couldn&rsquo;t be kept (the time was taken). The sessions are in
                      their account: please contact them to pick a new time.
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 sm:flex-col sm:items-end sm:gap-1">
                  <span className="font-semibold">{priceLabel(purchase.amountCents)}</span>
                  <PaymentStatus status={purchase.status} free={purchase.amountCents === 0} />
                  <span className="text-xs text-fg-subtle">{formatShortDate(purchase.createdAt)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
