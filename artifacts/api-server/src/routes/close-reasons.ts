import { Router, IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, closeReasonsTable } from "@workspace/db";
import { authMiddleware, adminMiddleware } from "../middlewares/auth";

const router: IRouter = Router();

const DEFAULT_REASONS = [
  { name: "Resolvido", isDefault: true },
  { name: "Sem resposta", isDefault: true },
  { name: "Cancelado", isDefault: true },
  { name: "Outros", isDefault: true },
];

async function ensureDefaults() {
  const existing = await db.select().from(closeReasonsTable);
  if (existing.length === 0) {
    await db.insert(closeReasonsTable).values(DEFAULT_REASONS);
  }
}

router.get("/close-reasons", authMiddleware, async (_req, res): Promise<void> => {
  await ensureDefaults();
  const rows = await db.select().from(closeReasonsTable);
  res.json(rows);
});

router.post("/close-reasons", authMiddleware, adminMiddleware, async (req, res): Promise<void> => {
  const { name } = req.body;
  if (!name?.trim()) { res.status(400).json({ error: "Nome é obrigatório" }); return; }
  const [row] = await db.insert(closeReasonsTable).values({ name: name.trim(), isDefault: false }).returning();
  res.status(201).json(row);
});

router.delete("/close-reasons/:id", authMiddleware, adminMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const [row] = await db.select().from(closeReasonsTable).where(eq(closeReasonsTable.id, id));
  if (!row) { res.status(404).json({ error: "Motivo não encontrado" }); return; }
  if (row.isDefault) { res.status(403).json({ error: "Não é possível excluir motivos padrão" }); return; }
  await db.delete(closeReasonsTable).where(eq(closeReasonsTable.id, id));
  res.sendStatus(204);
});

export default router;
