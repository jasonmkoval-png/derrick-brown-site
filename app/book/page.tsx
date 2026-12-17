import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingFlow, BookingSkeleton } from "@/components/booking/BookingFlow";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Book a Session",
  description: "Choose a package, gym and time for in-person basketball training with Derrick Brown in Boise, Meridian and Kuna.",
  alternates: { canonical: "/book" },
  openGraph: {
    url: "/book",
    title: `Book a Session | ${SITE.name}`,
    description: "Choose a package, gym and time for in-person basketball training in Boise, Meridian and Kuna.",
  },
};

export default function BookPage() {
  return (
    // Bottom padding leaves room for the order-summary bar on phones.
    <div className="container-site pb-32 pt-28 sm:pt-32 lg:pb-24">
      <p className="eyebrow">Book a session</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">
        Book your <span className="text-primary">training</span>
      </h1>
      <div className="mt-10">
        {/* Reads ?package= from the URL, so it renders in the browser. */}
        <Suspense fallback={<BookingSkeleton />}>
          <BookingFlow />
        </Suspense>
      </div>
    </div>
  );
}
