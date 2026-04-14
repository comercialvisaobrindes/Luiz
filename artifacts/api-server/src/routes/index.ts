import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import queuesRouter from "./queues";
import tagsRouter from "./tags";
import contactsRouter from "./contacts";
import whatsappRouter from "./whatsapp";
import quickRepliesRouter from "./quick-replies";
import chatbotsRouter from "./chatbots";
import ticketsRouter from "./tickets";
import messagesRouter from "./messages";
import dashboardRouter from "./dashboard";
import settingsRouter from "./settings";
import eventsRouter from "./events";
import crmRouter from "./crm";
import appointmentsRouter from "./appointments";
import ticketNotesRouter from "./ticket-notes";
import closeReasonsRouter from "./close-reasons";
import ticketFilesRouter from "./ticket-files";
import searchRouter from "./search";
import scheduledMessagesRouter from "./scheduled-messages";
import databaseItemsRouter from "./database-items";
import path from "path";
import { existsSync } from "fs";

const router: IRouter = Router();

router.use(eventsRouter);
router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(queuesRouter);
router.use(tagsRouter);
router.use(contactsRouter);
router.use(whatsappRouter);
router.use(quickRepliesRouter);
router.use(chatbotsRouter);
router.use(ticketsRouter);
router.use(messagesRouter);
router.use(dashboardRouter);
router.use(settingsRouter);
router.use(crmRouter);
router.use(appointmentsRouter);
router.use(ticketNotesRouter);
router.use(closeReasonsRouter);
router.use(ticketFilesRouter);
router.use(searchRouter);
router.use(scheduledMessagesRouter);
router.use(databaseItemsRouter);

// Serve WhatsApp media files (downloaded inline)
const WA_MEDIA_DIR = path.resolve("/tmp/whatsapp-media");
router.get("/wa-media/:filename", (req, res) => {
  const filename = req.params.filename.replace(/\.\./g, "");
  const filepath = path.join(WA_MEDIA_DIR, filename);
  if (!existsSync(filepath)) {
    res.status(404).json({ error: "Mídia não encontrada" });
    return;
  }
  res.sendFile(filepath);
});

export default router;
