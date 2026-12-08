import bcrypt from "bcryptjs";
import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { User } from "./models";
import { findUser, store } from "./store";

const jwtSecret = process.env.JWT_SECRET || "local-development-secret-change-me";
const tokenLifetime = "8h";

export function createToken(user: User): string {
  const token = jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: tokenLifetime });
  store.activeTokens.add(token);
  return token;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

declare global {
  namespace Express {
    interface Request {
      user?: Pick<User, "id" | "name" | "email">;
      authToken?: string;
    }
  }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  void (async () => {
    const header = req.header("authorization");
    const token = header?.startsWith("Bearer ") ? header.slice(7) : "";

    if (!token || !store.activeTokens.has(token)) {
      res.status(401).json({ error: "Please sign in to continue." });
      return;
    }

    try {
      const payload = jwt.verify(token, jwtSecret);
      if (typeof payload === "string" || typeof payload.sub !== "string") {
        res.status(401).json({ error: "Your session is invalid. Please sign in again." });
        return;
      }
      const user = await findUser(payload.sub);
      if (!user) {
        store.activeTokens.delete(token);
        res.status(401).json({ error: "Your session has expired. Please sign in again." });
        return;
      }
      req.user = { id: user.id, name: user.name, email: user.email };
      req.authToken = token;
      next();
    } catch (error) {
      store.activeTokens.delete(token);
      if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
        res.status(401).json({ error: "Your session has expired. Please sign in again." });
        return;
      }
      next(error);
    }
  })().catch(next);
}
