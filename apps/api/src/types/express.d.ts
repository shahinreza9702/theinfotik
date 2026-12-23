import { Role } from "@prisma/client";

export interface AuthUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: Role;
  avatarUrl: string | null;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
