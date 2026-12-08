import type { Metadata } from "next";
import { Suspense } from "react";
import { Cancelled } from "@/components/booking/Cancelled";

export const metadata: Metadata = {
  title: "Payment Cancelled",
  robots: { index: false },
};

/** Stripe sends customers here when they leave the payment page without paying. */
export default function CancelledPage() {
  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <Suspense fallback={null}>
        <Cancelled />
      </Suspense>
    </div>
  );
}
