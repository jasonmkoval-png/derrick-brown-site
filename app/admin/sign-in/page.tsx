import type { Metadata } from "next";
import { AdminSignIn } from "@/components/admin/AdminSignIn";

export const metadata: Metadata = {
  title: "Admin sign-in",
  robots: { index: false, follow: false },
};

export default function AdminSignInPage() {
  return (
    <div className="container-site pb-24 pt-28 sm:pt-32">
      <p className="eyebrow">Admin</p>
      <h1 className="display mt-4 text-5xl sm:text-6xl">Sign in</h1>
      <div className="mt-10">
        <AdminSignIn />
      </div>
    </div>
  );
}
