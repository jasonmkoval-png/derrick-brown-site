"use client";

import Link from "next/link";
import { isAdminUser, useAuth } from "@/lib/auth";

/**
 * Small "Admin" link in the footer's bottom row. Goes to the admin sign-in
 * page, or straight to the dashboard when Derrick is already signed in.
 * (Signing in is what protects the dashboard, not hiding this link.)
 */
export function AdminLink({ className }: { className?: string }) {
  const { user } = useAuth();
  return (
    <Link href={isAdminUser(user) ? "/admin" : "/admin/sign-in"} className={className}>
      Admin
    </Link>
  );
}
