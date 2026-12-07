import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/AdminApp";

export const metadata: Metadata = {
  title: "Admin (dev only)",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <div
        role="note"
        className="mb-10 flex flex-col gap-1 border border-primary/50 bg-primary/10 px-5 py-4 text-sm sm:flex-row sm:items-center sm:gap-4"
      >
        <span className="inline-flex w-fit shrink-0 whitespace-nowrap bg-primary px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-[0.18em] text-on-primary">
          Dev only
        </span>
        <span className="text-fg-muted">
          Development preview. This page has no real sign-in yet, and changes are saved only in this browser.
        </span>
      </div>

      <p className="eyebrow">Admin</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">
        Derrick&rsquo;s <span className="text-primary">dashboard</span>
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
