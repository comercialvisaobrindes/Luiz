import { Request, Response, NextFunction } from "express";
import { verifyToken } from "../lib/auth";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "Não autorizado" });
    return;
  }
  const token = authHeader.slice(7);
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: "Token inválido" });
    return;
  }
  (req as any).userId = payload.userId;
  next();
}

/** Somente administradores */
export async function adminMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const userId = (req as any).userId;
  if (!userId) { res.status(401).json({ error: "Não autorizado" }); return; }
  try {
    const [user] = await db.select({ profile: usersTable.profile }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user || user.profile !== "admin") {
      res.status(403).json({ error: "Acesso negado. Apenas administradores podem realizar esta ação." });
      return;
    }
    next();
  } catch { res.status(500).json({ error: "Erro interno" }); }
}

/** Administradores e Supervisores */
export async function supervisorMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const userId = (req as any).userId;
  if (!userId) { res.status(401).json({ error: "Não autorizado" }); return; }
  try {
    const [user] = await db.select({ profile: usersTable.profile }).from(usersTable).where(eq(usersTable.id, userId)).limit(1);
    if (!user || !["admin", "supervisor"].includes(user.profile)) {
      res.status(403).json({ error: "Acesso negado. Requer perfil de supervisor ou administrador." });
      return;
    }
    next();
  } catch { res.status(500).json({ error: "Erro interno" }); }
}
