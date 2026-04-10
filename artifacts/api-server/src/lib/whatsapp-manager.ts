import { EventEmitter } from "node:events";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db, whatsappConnectionsTable, contactsTable, ticketsTable, messagesTable, chatbotsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { broadcast } from "./sse";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AUTH_BASE = path.resolve("/tmp/whatsapp-auth");

// ─── Lazy imports for Baileys (ESM) ───────────────────────────────────────────

async function getBaileys() {
  const mod = await import("@whiskeysockets/baileys");
  return mod;
}

async function getQrcode() {
  const mod = await import("qrcode");
  return mod;
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface Session {
  sock: any;
  authState: any;
  saveCreds: () => Promise<void>;
}

// ─── WhatsApp Manager ─────────────────────────────────────────────────────────

class WhatsappManager extends EventEmitter {
  private sessions = new Map<number, Session>();

  authFolder(id: number) {
    return path.join(AUTH_BASE, String(id));
  }

  async startSession(connectionId: number): Promise<void> {
    if (this.sessions.has(connectionId)) {
      console.log(`[WA] Session ${connectionId} already running`);
      return;
    }

    const folder = this.authFolder(connectionId);
    if (!existsSync(folder)) mkdirSync(folder, { recursive: true });

    const {
      default: makeWASocket,
      useMultiFileAuthState,
      DisconnectReason,
      fetchLatestBaileysVersion,
      makeCacheableSignalKeyStore,
      Browsers,
    } = await getBaileys();

    const qrcodeLib = await getQrcode();

    const { state, saveCreds } = await useMultiFileAuthState(folder);

    let { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, { level: "silent" } as any),
      },
      printQRInTerminal: false,
      browser: Browsers.macOS("Desktop"),
      logger: { level: "silent", trace: () => {}, debug: () => {}, info: () => {}, warn: () => {}, error: () => {}, fatal: () => {}, child: () => ({ level: "silent", trace: () => {}, debug: () => {}, info: () => {}, warn: () => {}, error: () => {}, fatal: () => {} }) },
      connectTimeoutMs: 60_000,
      retryRequestDelayMs: 250,
      maxMsgRetryCount: 5,
    });

    this.sessions.set(connectionId, { sock, authState: state, saveCreds });

    // ── Creds update ──────────────────────────────────────────────────────────
    sock.ev.on("creds.update", saveCreds);

    // ── Connection update ─────────────────────────────────────────────────────
    sock.ev.on("connection.update", async (update: any) => {
      const { connection, lastDisconnect, qr } = update;
      console.log(`[WA] ${connectionId} connection:`, connection, qr ? "(qr)" : "");

      if (qr) {
        try {
          const dataUrl = await qrcodeLib.toDataURL(qr);
          await db.update(whatsappConnectionsTable)
            .set({ status: "qrcode", qrcode: dataUrl })
            .where(eq(whatsappConnectionsTable.id, connectionId));
          this.emit("qr", connectionId, dataUrl);
        } catch (e) {
          console.error("[WA] QR generate error", e);
        }
      }

      if (connection === "open") {
        const phone = sock.user?.id?.split(":")[0]?.split("@")[0] || null;
        await db.update(whatsappConnectionsTable)
          .set({ status: "CONNECTED", phoneNumber: phone, qrcode: null })
          .where(eq(whatsappConnectionsTable.id, connectionId));
        this.emit("connected", connectionId, phone);
        console.log(`[WA] ${connectionId} connected as ${phone}`);
      }

      if (connection === "close") {
        const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
        const loggedOut = statusCode === DisconnectReason.loggedOut;

        await db.update(whatsappConnectionsTable)
          .set({ status: "DISCONNECTED", qrcode: null })
          .where(eq(whatsappConnectionsTable.id, connectionId));

        this.sessions.delete(connectionId);
        this.emit("disconnected", connectionId, loggedOut);

        if (!loggedOut) {
          console.log(`[WA] ${connectionId} reconnecting in 5s...`);
          setTimeout(() => this.startSession(connectionId), 5000);
        } else {
          console.log(`[WA] ${connectionId} logged out`);
        }
      }
    });

    // ── Incoming messages ─────────────────────────────────────────────────────
    sock.ev.on("messages.upsert", async ({ messages: msgs, type }: any) => {
      if (type !== "notify") return;

      for (const msg of msgs) {
        if (!msg.message) continue;
        const jid: string = msg.key.remoteJid || "";
        // Skip group messages and broadcast (@g.us, @broadcast)
        if (jid.endsWith("@g.us") || jid.endsWith("@broadcast")) continue;
        if (msg.key.fromMe) continue; // skip outgoing
        // Skip status updates
        if (jid === "status@broadcast") continue;

        // Determine message body and type
        let mediaType = "chat";
        let mediaUrl: string | null = null;
        const body =
          msg.message.conversation ||
          msg.message.extendedTextMessage?.text ||
          msg.message.imageMessage?.caption ||
          msg.message.videoMessage?.caption ||
          (msg.message.imageMessage ? (mediaType = "image", "[imagem]") : null) ||
          (msg.message.videoMessage ? (mediaType = "video", "[vídeo]") : null) ||
          (msg.message.audioMessage ? (mediaType = "audio", "[áudio]") : null) ||
          (msg.message.documentMessage ? (mediaType = "document", "[documento]") : null) ||
          (msg.message.stickerMessage ? (mediaType = "sticker", "[figurinha]") : null) ||
          "[mídia]";

        // Normalize JID: handle @lid (linked devices) and @s.whatsapp.net
        const phone = jid
          .replace("@s.whatsapp.net", "")
          .replace("@lid", "")
          .split(":")[0]; // strip device suffix

        try {
          // Find or create contact
          let [contact] = await db.select().from(contactsTable).where(eq(contactsTable.number, phone));
          if (!contact) {
            const name = msg.pushName || phone;
            [contact] = await db.insert(contactsTable).values({
              name,
              number: phone,
              extraInfo: JSON.stringify({ origin: "WhatsApp" }),
            }).returning();
          }

          // Find open ticket or create one
          const [existingTicket] = await db.select().from(ticketsTable)
            .where(and(
              eq(ticketsTable.contactId, contact.id),
              eq(ticketsTable.whatsappId, connectionId),
            ));

          const isNewTicket = !existingTicket || existingTicket.status === "closed";
          let ticket = existingTicket;

          if (isNewTicket) {
            [ticket] = await db.insert(ticketsTable).values({
              contactId: contact.id,
              whatsappId: connectionId,
              channel: "whatsapp",
              status: "pending",
              lastMessage: body,
              unreadMessages: 1,
            }).returning();
          } else {
            await db.update(ticketsTable).set({
              lastMessage: body,
              unreadMessages: (ticket!.unreadMessages || 0) + 1,
              status: ticket!.status === "closed" ? "pending" : ticket!.status,
            }).where(eq(ticketsTable.id, ticket!.id));
          }

          // Save message
          await db.insert(messagesTable).values({
            ticketId: ticket.id,
            body,
            fromMe: false,
            mediaType: mediaType || "chat",
            mediaUrl: mediaUrl || null,
            read: false,
          });

          this.emit("message", connectionId, ticket.id, body);
          broadcast("ticket_message", { ticketId: ticket.id, body, fromMe: false, contactName: contact.name });
          if (isNewTicket) {
            broadcast("ticket_new", { ticketId: ticket.id, contactName: contact.name });
          }

          // ── Chatbot auto-response ────────────────────────────────────
          if (ticket.status === "pending") {
            try {
              const activeBots = await db.select().from(chatbotsTable).where(eq(chatbotsTable.isActive, true));
              const matchingBot = activeBots.find((bot) => {
                if (!bot.greetingMessage) return false;
                if (bot.triggerType === "all") return true;
                if (bot.triggerType === "keyword" && bot.triggerKeyword) {
                  return body.toLowerCase().includes(bot.triggerKeyword.toLowerCase());
                }
                return false;
              });

              if (matchingBot?.greetingMessage) {
                const session = this.sessions.get(connectionId);
                const botBody = matchingBot.greetingMessage;
                setTimeout(async () => {
                  try {
                    await db.insert(messagesTable).values({
                      ticketId: ticket.id,
                      body: botBody,
                      fromMe: true,
                      mediaType: "chat",
                      read: true,
                    });
                    await db.update(ticketsTable).set({ lastMessage: botBody }).where(eq(ticketsTable.id, ticket.id));
                    if (session) {
                      await session.sock.sendMessage(jid, { text: botBody });
                    }
                    broadcast("ticket_message", { ticketId: ticket.id, body: botBody, fromMe: true });
                    console.log(`[Chatbot] Auto-responded to ticket ${ticket.id}: "${botBody.slice(0, 40)}..."`);
                  } catch (e) {
                    console.error("[Chatbot] Auto-response error:", (e as Error)?.message);
                  }
                }, 1500);
              }
            } catch (e) {
              console.error("[Chatbot] Error checking bots:", (e as Error)?.message);
            }
          }
        } catch (e) {
          console.error("[WA] Error processing message", e);
        }
      }
    });
  }

  async stopSession(connectionId: number): Promise<void> {
    const session = this.sessions.get(connectionId);
    if (!session) return;
    try {
      await session.sock.logout();
    } catch {}
    this.sessions.delete(connectionId);
  }

  async sendTextMessage(connectionId: number, jid: string, text: string): Promise<void> {
    const session = this.sessions.get(connectionId);
    if (!session) throw new Error(`Sessão ${connectionId} não está ativa`);
    await session.sock.sendMessage(jid, { text });
  }

  isActive(connectionId: number): boolean {
    return this.sessions.has(connectionId);
  }

  async restoreAllSessions(): Promise<void> {
    try {
      const connections = await db.select().from(whatsappConnectionsTable);
      for (const conn of connections) {
        if (conn.status === "CONNECTED" || conn.status === "qrcode") {
          const folder = this.authFolder(conn.id);
          if (existsSync(folder)) {
            console.log(`[WA] Restoring session ${conn.id} (${conn.name})`);
            this.startSession(conn.id).catch((e) => console.error(`[WA] Failed to restore session ${conn.id}`, e));
          } else {
            await db.update(whatsappConnectionsTable).set({ status: "DISCONNECTED" }).where(eq(whatsappConnectionsTable.id, conn.id));
          }
        }
      }
    } catch (e) {
      console.error("[WA] Error restoring sessions", e);
    }
  }
}

export const waManager = new WhatsappManager();
