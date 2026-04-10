import { Router, IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, userQueuesTable } from "@workspace/db";
import { hashPassword, verifyPassword, generateToken } from "../lib/auth";
import { authMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "Email e senha são obrigatórios" });
    return;
  }

  let user: typeof usersTable.$inferSelect | undefined;
  try {
    const rows = await db.select().from(usersTable).where(eq(usersTable.email, email));
    user = rows[0];
  } catch (err: any) {
    console.error("[login] DB error:", err?.message || err);
    res.status(500).json({ error: "Erro interno ao autenticar. Verifique os logs do servidor." });
    return;
  }

  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: "Credenciais inválidas" });
    return;
  }

  const queueRows = await db.select().from(userQueuesTable).where(eq(userQueuesTable.userId, user.id));
  const queueIds = queueRows.map((r) => r.queueId);

  const token = generateToken(user.id);
  const refreshToken = generateToken(user.id);

  res.json({
    token,
    refreshToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      profile: user.profile,
      status: user.status,
      avatar: user.avatar,
      queueIds,
      createdAt: user.createdAt,
    },
  });
});

router.post("/auth/logout", (_req, res): void => {
  res.json({ message: "Logout realizado" });
});

router.get("/auth/me", authMiddleware, async (req, res): Promise<void> => {
  const userId = (req as any).userId as number;
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(401).json({ error: "Usuário não encontrado" });
    return;
  }
  const queueRows = await db.select().from(userQueuesTable).where(eq(userQueuesTable.userId, user.id));
  const queueIds = queueRows.map((r) => r.queueId);

  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    profile: user.profile,
    status: user.status,
    avatar: user.avatar,
    queueIds,
    createdAt: user.createdAt,
  });
});

router.post("/auth/refresh", authMiddleware, async (req, res): Promise<void> => {
  const userId = (req as any).userId as number;
  const token = generateToken(userId);
  const refreshToken = generateToken(userId);

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(401).json({ error: "Usuário não encontrado" });
    return;
  }
  const queueRows = await db.select().from(userQueuesTable).where(eq(userQueuesTable.userId, user.id));
  const queueIds = queueRows.map((r) => r.queueId);

  res.json({
    token,
    refreshToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      profile: user.profile,
      status: user.status,
      avatar: user.avatar,
      queueIds,
      createdAt: user.createdAt,
    },
  });
});

export default router;
