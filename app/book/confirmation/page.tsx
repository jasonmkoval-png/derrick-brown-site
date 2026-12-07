import type { Metadata } from "next";
import { Suspense } from "react";
import { Confirmation } from "@/components/booking/Confirmation";

export const metadata: Metadata = {
  title: "Booking Confirmed",
  robots: { index: false },
};

export default function ConfirmationPage() {
  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <Suspense fallback={null}>
        <Confirmation />
      </Suspense>
    </div>
  );
}
