// src/controllers/whoAmI.ts
import { Request, Response } from "express";

export function whoAmI(req: Request, res: Response) {
  const user = req.session?.user;

  if (!user) {
    return res.status(200).json(null);
  }

  res.json({
    username: user.username,
    role: user.role, // "admin" | "user"
  });
}
