"use client";

import { createContext, useContext } from "react";
import type { User } from "@/lib/api";

export const AdminUserContext = createContext<User | null>(null);

export function useAdminUser(): User {
  const user = useContext(AdminUserContext);
  if (!user) throw new Error("useAdminUser must be used inside AdminShell");
  return user;
}
