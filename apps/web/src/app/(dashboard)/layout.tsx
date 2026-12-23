import type { Metadata } from "next";
import AccountShell from "@/components/account/AccountShell";

export const metadata: Metadata = {
  title: "My Account",
  robots: { index: false, follow: false },
};

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <AccountShell>{children}</AccountShell>;
}
