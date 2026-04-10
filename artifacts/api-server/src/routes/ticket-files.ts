import { Router, IRouter } from "express";
import { db, ticketFilesTable, usersTable } from "@workspace/db";
import { authMiddleware, adminMiddleware } from "../middlewares/auth";
import { desc, eq } from "drizzle-orm";
import multer from "multer";
import path from "path";
import { existsSync, mkdirSync } from "fs";

const UPLOADS_DIR = path.resolve("/tmp/ticket-files");
if (!existsSync(UPLOADS_DIR)) mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

const router: IRouter = Router();

router.get("/ticket-files", authMiddleware, async (_req, res): Promise<void> => {
  const rows = await db.select().from(ticketFilesTable).orderBy(desc(ticketFilesTable.createdAt));
  res.json(rows);
});

router.post("/ticket-files", authMiddleware, adminMiddleware, upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) { res.status(400).json({ error: "Nenhum arquivo enviado" }); return; }
  const userId = (req as any).user?.id;
  const [row] = await db.insert(ticketFilesTable).values({
    name: req.file.originalname,
    url: `/api/ticket-files/${req.file.filename}`,
    mimeType: req.file.mimetype,
    size: req.file.size,
    uploadedBy: userId || null,
  }).returning();
  res.status(201).json(row);
});

router.get("/ticket-files/:filename", async (req, res): Promise<void> => {
  const filePath = path.join(UPLOADS_DIR, req.params.filename);
  if (!existsSync(filePath)) { res.status(404).end(); return; }
  res.sendFile(filePath);
});

router.delete("/ticket-files/:id", authMiddleware, adminMiddleware, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id, 10);
  await db.delete(ticketFilesTable).where(eq(ticketFilesTable.id, id));
  res.sendStatus(204);
});

export default router;
