import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/AdminApp";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <p className="eyebrow">Admin</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">
        Dashboard
      </h1>
      <p className="mt-4 max-w-2xl text-fg-muted">
        Set when and where you train, block off time, and see every booking. Changes show up on the booking page
        right away.
      </p>

      <div className="mt-12">
        <AdminApp />
      </div>
    </div>
  );
}
