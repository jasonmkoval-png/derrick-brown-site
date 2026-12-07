"use client";

import Link from "next/link";
import { isAdminUser, useAuth } from "@/lib/auth";

/**
 * "Enter as admin" in the footer. Goes to the admin sign-in page, or
 * straight to the dashboard when Derrick is already signed in.
 */
export function AdminLink({ className }: { className?: string }) {
  const { user } = useAuth();
  return (
    <Link href={isAdminUser(user) ? "/admin" : "/admin/sign-in"} className={className}>
      Enter as admin
    </Link>
  );
}
