import { Router, IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, userQueuesTable } from "@workspace/db";
import { hashPassword } from "../lib/auth";
import { authMiddleware, adminMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

const PROFILE_DEFAULTS: Record<string, string[]> = {
  admin: ["dashboard", "conversas", "contatos", "agenda", "crm", "tags", "chatbots", "relatorios", "canais", "webhooks", "database", "configuracoes", "usuarios"],
  supervisor: ["dashboard", "conversas", "contatos", "agenda", "crm", "tags", "chatbots", "relatorios"],
  user: ["conversas", "contatos", "agenda"],
};

async function getUserWithQueues(userId: number) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) return null;
  const queueRows = await db.select().from(userQueuesTable).where(eq(userQueuesTable.userId, user.id));
  let effectivePermissions: string[];
  if (user.profile === "admin") {
    effectivePermissions = PROFILE_DEFAULTS.admin;
  } else if (user.permissions) {
    try { effectivePermissions = JSON.parse(user.permissions); } catch { effectivePermissions = PROFILE_DEFAULTS[user.profile] || PROFILE_DEFAULTS.user; }
  } else {
    effectivePermissions = PROFILE_DEFAULTS[user.profile] || PROFILE_DEFAULTS.user;
  }
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    profile: user.profile,
    status: user.status,
    avatar: user.avatar,
    queueIds: queueRows.map((r) => r.queueId),
    createdAt: user.createdAt,
    permissions: effectivePermissions,
    hasCustomPermissions: user.profile !== "admin" && user.permissions !== null,
    rawPermissions: user.permissions ? (() => { try { return JSON.parse(user.permissions!); } catch { return null; } })() : null,
  };
}

router.get("/users", authMiddleware, async (_req, res): Promise<void> => {
  const users = await db.select().from(usersTable).orderBy(usersTable.name);
  const result = await Promise.all(users.map((u) => getUserWithQueues(u.id)));
  res.json(result.filter(Boolean));
});

router.post("/users", authMiddleware, adminMiddleware, async (req, res): Promise<void> => {
  const { name, email, password, profile, queueIds = [] } = req.body;
  if (!name || !email || !password) {
    res.status(400).json({ error: "Nome, email e senha são obrigatórios" });
    return;
  }

  const [existing] = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (existing) {
    res.status(400).json({ error: "Email já cadastrado" });
    return;
  }

  const [user] = await db.insert(usersTable).values({
    name,
    email,
    passwordHash: hashPassword(password),
    profile: profile || "user",
    status: "offline",
  }).returning();

  if (queueIds.length > 0) {
    await db.insert(userQueuesTable).values(
      queueIds.map((qid: number) => ({ userId: user.id, queueId: qid }))
    );
  }

  const result = await getUserWithQueues(user.id);
  res.status(201).json(result);
});

router.patch("/users/me/status", authMiddleware, async (req, res): Promise<void> => {
  const userId = (req as any).userId as number;
  const { status } = req.body;
  const validStatuses = ["online", "away", "offline"];
  if (!status || !validStatuses.includes(status)) {
    res.status(400).json({ error: "Status deve ser: online, away ou offline" });
    return;
  }
  await db.update(usersTable).set({ status }).where(eq(usersTable.id, userId));
  const result = await getUserWithQueues(userId);
  res.json(result);
});

router.patch("/users/me", authMiddleware, async (req, res): Promise<void> => {
  const userId = (req as any).userId as number;
  const { name, password } = req.body;
  const updates: Record<string, unknown> = {};
  if (name && typeof name === "string" && name.trim()) updates.name = name.trim();
  if (password && typeof password === "string" && password.length >= 6) {
    updates.passwordHash = hashPassword(password);
  }
  if (Object.keys(updates).length > 0) {
    await db.update(usersTable).set(updates).where(eq(usersTable.id, userId));
  }
  const result = await getUserWithQueues(userId);
  res.json(result);
});

router.get("/users/:id", authMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const result = await getUserWithQueues(id);
  if (!result) {
    res.status(404).json({ error: "Usuário não encontrado" });
    return;
  }
  res.json(result);
});

router.patch("/users/:id", authMiddleware, adminMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const { name, email, password, profile, status, queueIds, permissions } = req.body;

  const updates: Record<string, unknown> = {};
  if (name) updates.name = name;
  if (email) updates.email = email;
  if (password) updates.passwordHash = hashPassword(password);
  if (profile) updates.profile = profile;
  if (status) updates.status = status;
  if (permissions !== undefined) {
    // null = reset to profile defaults, array = custom overrides
    updates.permissions = permissions === null ? null : JSON.stringify(permissions);
  }

  if (Object.keys(updates).length > 0) {
    await db.update(usersTable).set(updates).where(eq(usersTable.id, id));
  }

  if (queueIds !== undefined) {
    await db.delete(userQueuesTable).where(eq(userQueuesTable.userId, id));
    if (queueIds.length > 0) {
      await db.insert(userQueuesTable).values(
        queueIds.map((qid: number) => ({ userId: id, queueId: qid }))
      );
    }
  }

  const result = await getUserWithQueues(id);
  if (!result) {
    res.status(404).json({ error: "Usuário não encontrado" });
    return;
  }
  res.json(result);
});

router.delete("/users/:id", authMiddleware, adminMiddleware, async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(raw, 10);
  const [deleted] = await db.delete(usersTable).where(eq(usersTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Usuário não encontrado" });
    return;
  }
  res.sendStatus(204);
});

export default router;
