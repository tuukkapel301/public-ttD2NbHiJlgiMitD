// src/middleware/mapBasicAuth.ts
import { Request, Response, NextFunction } from "express";

export function mapBasicAuth(role: "user" | "admin") {
  return (req: Request, _res: Response, next: NextFunction) => {
    const basic = (req as any).auth; // express-basic-auth

    if (basic?.user) {
      req.session.user = {
        role,
        username: basic.user
      };
    }

    next();
  };
}
