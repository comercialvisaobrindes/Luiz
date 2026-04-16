import { Router, IRouter } from "express";
import { eq, and, ne } from "drizzle-orm";
import { db, usersTable, userQueuesTable } from "@workspace/db";
import { hashPassword, verifyPassword, generateToken } from "../lib/auth";
import { authMiddleware } from "../middlewares/auth";

const ALL_PERMISSIONS = [
  "dashboard", "conversas", "contatos", "agenda",
  "crm", "tags", "chatbots", "relatorios",
  "canais", "webhooks", "database", "configuracoes", "usuarios",
] as const;

const PROFILE_DEFAULTS: Record<string, string[]> = {
  admin: [...ALL_PERMISSIONS],
  supervisor: ["dashboard", "conversas", "contatos", "agenda", "crm", "tags", "chatbots", "relatorios"],
  user: ["conversas", "contatos", "agenda"],
};

function getEffectivePermissions(user: typeof usersTable.$inferSelect): string[] {
  if (user.profile === "admin") return [...ALL_PERMISSIONS];
  if (user.permissions) {
    try { return JSON.parse(user.permissions); } catch { /* fall through */ }
  }
  return PROFILE_DEFAULTS[user.profile] || PROFILE_DEFAULTS.user;
}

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

  const effectivePermissions = getEffectivePermissions(user);
  res.json({
    id: user.id,
    name: user.name,
    email: user.email,
    profile: user.profile,
    status: user.status,
    avatar: user.avatar,
    queueIds,
    createdAt: user.createdAt,
    permissions: effectivePermissions,
    hasCustomPermissions: user.profile !== "admin" && user.permissions !== null,
  });
});

router.patch("/auth/me", authMiddleware, async (req, res): Promise<void> => {
  const userId = (req as any).userId as number;
  const { name, email, currentPassword, newPassword } = req.body;

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) { res.status(401).json({ error: "Usuário não encontrado" }); return; }

  // If changing password, require current password
  if (newPassword) {
    if (!currentPassword) { res.status(400).json({ error: "Informe a senha atual para alterar a senha", field: "currentPassword" }); return; }
    if (!verifyPassword(currentPassword, user.passwordHash)) { res.status(400).json({ error: "Senha atual incorreta", field: "currentPassword" }); return; }
    if (newPassword.length < 6) { res.status(400).json({ error: "A nova senha deve ter no mínimo 6 caracteres", field: "newPassword" }); return; }
  }

  // Check email uniqueness
  if (email && email !== user.email) {
    const [existing] = await db.select().from(usersTable).where(and(eq(usersTable.email, email.toLowerCase()), ne(usersTable.id, userId)));
    if (existing) { res.status(400).json({ error: "Este e-mail já está em uso", field: "email" }); return; }
  }

  const updates: Partial<typeof usersTable.$inferInsert> = {};
  if (name && name.trim()) updates.name = name.trim();
  if (email && email.trim()) updates.email = email.toLowerCase().trim();
  if (newPassword) updates.passwordHash = hashPassword(newPassword);

  if (Object.keys(updates).length === 0) { res.status(400).json({ error: "Nenhuma alteração fornecida" }); return; }

  const [updated] = await db.update(usersTable).set(updates).where(eq(usersTable.id, userId)).returning();

  const queueRows = await db.select().from(userQueuesTable).where(eq(userQueuesTable.userId, updated.id));
  res.json({
    id: updated.id,
    name: updated.name,
    email: updated.email,
    profile: updated.profile,
    status: updated.status,
    avatar: updated.avatar,
    queueIds: queueRows.map(r => r.queueId),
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
