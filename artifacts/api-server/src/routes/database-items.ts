import { Router, IRouter } from "express";
import { db, databaseItemsTable } from "@workspace/db";
import { authMiddleware, adminMiddleware } from "../middlewares/auth";
import { desc, eq } from "drizzle-orm";
import multer from "multer";
import path from "path";
import { existsSync, mkdirSync, unlinkSync } from "fs";

const UPLOADS_DIR = path.resolve("/tmp/database-items");
if (!existsSync(UPLOADS_DIR)) mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 100 * 1024 * 1024 } });

const router: IRouter = Router();

// List all or filter by type
router.get("/database-items", authMiddleware, async (req, res): Promise<void> => {
  const { type } = req.query;
  let query = db.select().from(databaseItemsTable).orderBy(desc(databaseItemsTable.createdAt));
  const rows = await query;
  const result = type ? rows.filter(r => r.type === type) : rows;
  res.json(result);
});

// Create — mensagem (JSON) or arquivo (multipart)
router.post(
  "/database-items",
  authMiddleware,
  adminMiddleware,
  upload.single("file"),
  async (req, res): Promise<void> => {
    const { type, title, content, shortcut } = req.body;
    if (!type || !title) {
      res.status(400).json({ error: "type e title são obrigatórios" });
      return;
    }

    if (type === "mensagem") {
      if (!content) { res.status(400).json({ error: "content é obrigatório para mensagens" }); return; }
      const [row] = await db.insert(databaseItemsTable).values({
        type,
        title,
        shortcut: shortcut || null,
        content,
        uploadedBy: (req as any).userId || null,
      }).returning();
      res.status(201).json(row);
      return;
    }

    // File types
    if (!req.file) { res.status(400).json({ error: "Arquivo é obrigatório" }); return; }
    const [row] = await db.insert(databaseItemsTable).values({
      type,
      title,
      filename: req.file.originalname,
      storedFilename: req.file.filename,
      url: `/api/database-items/file/${req.file.filename}`,
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedBy: (req as any).userId || null,
    }).returning();
    res.status(201).json(row);
  }
);

// Serve file
router.get("/database-items/file/:filename", async (req, res): Promise<void> => {
  const filePath = path.join(UPLOADS_DIR, req.params.filename);
  if (!existsSync(filePath)) { res.status(404).end(); return; }
  res.sendFile(filePath);
});

// Get one item
router.get("/database-items/:id", authMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const [row] = await db.select().from(databaseItemsTable).where(eq(databaseItemsTable.id, id));
  if (!row) { res.status(404).json({ error: "Item não encontrado" }); return; }
  res.json(row);
});

// Update
router.patch(
  "/database-items/:id",
  authMiddleware,
  adminMiddleware,
  async (req, res): Promise<void> => {
    const id = parseInt(req.params.id, 10);
    const { title, content, shortcut } = req.body;
    const updates: Record<string, unknown> = {};
    if (title) updates.title = title;
    if (content !== undefined) updates.content = content;
    if (shortcut !== undefined) updates.shortcut = shortcut || null;
    const [row] = await db.update(databaseItemsTable).set(updates).where(eq(databaseItemsTable.id, id)).returning();
    if (!row) { res.status(404).json({ error: "Item não encontrado" }); return; }
    res.json(row);
  }
);

// Delete
router.delete("/database-items/:id", authMiddleware, adminMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  const [row] = await db.delete(databaseItemsTable).where(eq(databaseItemsTable.id, id)).returning();
  if (!row) { res.status(404).json({ error: "Item não encontrado" }); return; }
  // Remove file from disk if it exists
  if (row.storedFilename) {
    const filePath = path.join(UPLOADS_DIR, row.storedFilename);
    try { if (existsSync(filePath)) unlinkSync(filePath); } catch { }
  }
  res.sendStatus(204);
});

export default router;
