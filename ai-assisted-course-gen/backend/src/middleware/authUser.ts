import basicAuth from "express-basic-auth";
import { Request, Response, NextFunction } from "express";

const userBasicAuth = basicAuth({
  users: {
    [process.env.USER_PREVIEW_USERNAME!]:
      process.env.USER_PREVIEW_PASSWORD!,
  },
  challenge: true,
  realm: "User Workspace",
});

const adminBasicAuth = basicAuth({
  users: {
    [process.env.ADMIN_PREVIEW_USERNAME!]:
      process.env.ADMIN_PREVIEW_PASSWORD!,
  },
  challenge: true,
  realm: "Admin Workspace",
});

export function userAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  userBasicAuth(req, res, () => {
    // ⬇️ AUTH ON ONNISTUNUT → LUO SESSIO
    req.session.user = {
      username: req.auth?.user ?? "user",
      role: "user",
    };

    next();
  });
}

export function adminAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  adminBasicAuth(req, res, () => {
    // ⬇️ AUTH ON ONNISTUNUT → LUO SESSIO
    req.session.user = {
      username: req.auth?.user ?? "admin",
      role: "admin",
    };

    next();
  });
}
