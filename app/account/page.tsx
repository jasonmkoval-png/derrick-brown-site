import type { Metadata } from "next";
import { AccountApp } from "@/components/account/AccountApp";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "My Account",
  description: `Your remaining training sessions and upcoming bookings with ${SITE.name}.`,
  robots: { index: false },
};

export default function AccountPage() {
  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <p className="eyebrow">My account</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">
        Your <span className="text-primary">training</span>
      </h1>
      <div className="mt-10">
        <AccountApp />
      </div>
    </div>
  );
}
