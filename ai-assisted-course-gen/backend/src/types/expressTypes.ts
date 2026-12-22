import "express-session";

declare module "express-session" {
  interface SessionData {
    user?: {
      role: "user" | "admin";
      username: string;
    };
  }
}

declare module "express-serve-static-core" {
  interface Request {
    auth?: {
      user: string;
      password: string;
    };
  }
}

