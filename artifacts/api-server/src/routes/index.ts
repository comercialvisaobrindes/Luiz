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

export default router;
