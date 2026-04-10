import { Router, IRouter } from "express";
import { addSSEClient } from "../lib/sse";
import { verifyToken } from "../lib/auth";

const router: IRouter = Router();

router.get("/events", (req, res): void => {
  const tokenFromQuery = req.query.token as string;
  const tokenFromHeader = req.headers.authorization?.replace("Bearer ", "");
  const token = tokenFromQuery || tokenFromHeader;

  if (!token) {
    res.status(401).json({ error: "Token obrigatório" });
    return;
  }

  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: "Token inválido" });
    return;
  }

  const cleanup = addSSEClient(res);
  req.on("close", cleanup);
});

export default router;
