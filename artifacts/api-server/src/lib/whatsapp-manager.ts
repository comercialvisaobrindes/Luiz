import { EventEmitter } from "node:events";
import { existsSync, mkdirSync, statSync, writeFileSync, readFileSync, rmSync, unlinkSync } from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";

const execFileAsync = promisify(execFile);

/**
 * Convert any audio buffer to OGG Opus format using ffmpeg.
 * WhatsApp requires OGG Opus for PTT (voice note) messages.
 * Chrome records in audio/webm — this ensures proper conversion.
 */
async function convertToOggOpus(inputBuffer: Buffer, inputExt = "webm"): Promise<Buffer> {
  const tmpIn = path.join(os.tmpdir(), `wa_audio_in_${Date.now()}_${Math.random().toString(36).slice(2)}.${inputExt}`);
  const tmpOut = path.join(os.tmpdir(), `wa_audio_out_${Date.now()}_${Math.random().toString(36).slice(2)}.ogg`);
  try {
    writeFileSync(tmpIn, inputBuffer);
    await execFileAsync("ffmpeg", [
      "-y",           // overwrite output
      "-i", tmpIn,    // input file
      "-c:a", "libopus",  // Opus codec (required for WhatsApp PTT)
      "-b:a", "64k",  // 64kbps bitrate
      "-vbr", "on",
      "-ar", "48000", // 48kHz sample rate (Opus standard)
      "-ac", "1",     // mono
      tmpOut,
    ]);
    return readFileSync(tmpOut);
  } finally {
    try { unlinkSync(tmpIn); } catch {}
    try { unlinkSync(tmpOut); } catch {}
  }
}

import { fileURLToPath } from "node:url";
import { db, whatsappConnectionsTable, contactsTable, ticketsTable, messagesTable, chatbotsTable, settingsTable, usersTable } from "@workspace/db";
import { eq, and, isNull, or, asc, desc } from "drizzle-orm";

// ─── Business Hours helpers ────────────────────────────────────────────────────

const DAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

/**
 * Returns true if the current time (in `timezone`) is within the configured business hours.
 */
function isWithinBusinessHours(
  businessHours: Record<string, { enabled: boolean; open: string; close: string }>,
  timezone: string,
): boolean {
  try {
    const now = new Date();
    // Get current time in the target timezone
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(now);
    const weekdayShort = parts.find(p => p.type === "weekday")?.value?.toLowerCase().slice(0, 3); // "mon", "tue"...
    const hourStr   = parts.find(p => p.type === "hour")?.value   || "0";
    const minuteStr = parts.find(p => p.type === "minute")?.value || "0";

    const dayKey = weekdayShort as string;
    const dayConfig = businessHours[dayKey];
    if (!dayConfig?.enabled) return false; // day not in schedule = closed

    const currentMinutes = parseInt(hourStr) * 60 + parseInt(minuteStr);
    const [openH, openM]   = dayConfig.open.split(":").map(Number);
    const [closeH, closeM] = dayConfig.close.split(":").map(Number);
    const openMinutes  = openH  * 60 + openM;
    const closeMinutes = closeH * 60 + closeM;

    return currentMinutes >= openMinutes && currentMinutes < closeMinutes;
  } catch {
    return true; // on any error, assume within hours (fail safe)
  }
}
import { broadcast } from "./sse";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Persistent storage — survives server restarts (workspace directory is persistent)
// In production: process.cwd() = /home/runner/workspace (monorepo root)
const AUTH_BASE = process.env.WA_SESSIONS_PATH || path.resolve(process.cwd(), ".wa-sessions");
const PROFILE_PICS_DIR = process.env.WA_PICS_PATH || path.resolve(process.cwd(), ".wa-profile-pics");

if (!existsSync(AUTH_BASE)) mkdirSync(AUTH_BASE, { recursive: true });
if (!existsSync(PROFILE_PICS_DIR)) mkdirSync(PROFILE_PICS_DIR, { recursive: true });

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
  // Per-connection message processing queue — prevents race conditions when
  // multiple WhatsApp messages arrive simultaneously (Baileys fires events concurrently)
  private msgQueues = new Map<number, Promise<void>>();
  // Tracks reconnect attempts per connection for exponential backoff
  private reconnectAttempts = new Map<number, number>();
  // Cache group subjects (group JID → subject string) to avoid repeated groupMetadata() calls
  private groupSubjectCache = new Map<string, string>();

  /** Resolve a group's display name from Baileys metadata, with timeout + cache. */
  private async getGroupSubject(sock: any, groupJid: string): Promise<string | null> {
    if (this.groupSubjectCache.has(groupJid)) return this.groupSubjectCache.get(groupJid)!;
    try {
      const meta = await Promise.race([
        sock.groupMetadata(groupJid),
        new Promise<null>(r => setTimeout(() => r(null), 5000)),
      ]);
      if (!meta || !meta.subject) return null;
      this.groupSubjectCache.set(groupJid, meta.subject);
      return meta.subject as string;
    } catch {
      return null;
    }
  }

  private enqueueMessage(connectionId: number, fn: () => Promise<void>): void {
    const current = this.msgQueues.get(connectionId) ?? Promise.resolve();
    const next = current.then(() => fn()).catch((e) => console.error("[WA] Queue error:", e));
    this.msgQueues.set(connectionId, next);
  }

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

    // Baileys requires a pino-compatible logger with all standard methods + child()
    const makeBaileysLogger = (): any => ({
      level: "warn",
      trace: () => {}, debug: () => {}, info: () => {},
      warn:  (...a: any[]) => console.warn(`[WA:WARN]`,  ...a),
      error: (...a: any[]) => console.error(`[WA:ERROR]`, ...a),
      fatal: (...a: any[]) => console.error(`[WA:FATAL]`, ...a),
      child: () => makeBaileysLogger(),
    });
    const baileysLogger = makeBaileysLogger();

    const sock = makeWASocket({
      version,
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, baileysLogger),
      },
      printQRInTerminal: false,
      browser: Browsers.macOS("Desktop"),
      logger: baileysLogger,
      connectTimeoutMs: 60_000,
      retryRequestDelayMs: 250,
      maxMsgRetryCount: 5,
      // Keepalive — sends WebSocket ping every 25s to prevent the connection
      // from being dropped by NAT/firewalls during idle periods
      keepAliveIntervalMs: 25_000,
      // Required for proper message decryption and retry
      getMessage: async (_key: any) => {
        return { conversation: "" };
      },
      // Stay online to receive real-time messages
      markOnlineOnConnect: true,
      // Don't sync old history on every connect (faster startup)
      syncFullHistory: false,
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
        // Reset backoff counter on successful connect
        this.reconnectAttempts.delete(connectionId);

        // Fix existing group contacts whose name is the raw JID (e.g. "120363...@g.us")
        // Run in background after a short delay so the session is fully ready
        setTimeout(async () => {
          try {
            const badGroups = await db.select({ id: contactsTable.id, number: contactsTable.number, name: contactsTable.name })
              .from(contactsTable)
              .where(eq(contactsTable.isGroup, true));
            for (const g of badGroups) {
              const nameIsJid = g.name?.endsWith("@g.us");
              const nameIsPlaceholder = g.name?.startsWith("Grupo ");
              const nameIsEmpty = !g.name;
              if (!nameIsJid && !nameIsPlaceholder && !nameIsEmpty) continue;
              const subject = await this.getGroupSubject(sock, g.number);
              if (subject) {
                await db.update(contactsTable).set({ name: subject }).where(eq(contactsTable.id, g.id));
                console.log(`[WA] ${connectionId} fixed group name: ${g.number} → "${subject}"`);
              }
            }
          } catch (e) {
            console.error(`[WA] ${connectionId} error fixing group names:`, e);
          }
        }, 8000);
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
          // Exponential backoff: 5s → 10s → 20s → 40s → max 60s
          const attempt = (this.reconnectAttempts.get(connectionId) || 0) + 1;
          this.reconnectAttempts.set(connectionId, attempt);
          const delay = Math.min(5000 * Math.pow(2, attempt - 1), 60_000);
          console.log(`[WA] ${connectionId} reconnecting in ${delay / 1000}s... (attempt ${attempt})`);
          setTimeout(() => this.startSession(connectionId), delay);
        } else {
          this.reconnectAttempts.delete(connectionId);
          console.log(`[WA] ${connectionId} logged out`);
        }
      }

    });

    // ── Contact sync — WhatsApp sends contact names when session connects ─────
    // contacts.upsert fires with the phone's full contact list (includes `notify` = display name)
    sock.ev.on("contacts.upsert", async (contacts: any[]) => {
      if (!Array.isArray(contacts) || contacts.length === 0) return;
      console.log(`[WA] ${connectionId} contacts.upsert count=${contacts.length}`);

      // The session owner's own JID and pushname — used to filter out a Baileys quirk where
      // the owner's name leaks into other contacts during the initial bulk sync.
      const selfJid = sock.user?.id?.split(":")[0]?.split("@")[0] || null;
      const selfName: string | undefined = sock.user?.name || sock.user?.verifiedName;

      for (const waContact of contacts) {
        const jidRaw: string = waContact.id || "";
        // Only individual contacts (not groups, not broadcast)
        if (!jidRaw || jidRaw.endsWith("@g.us") || jidRaw.endsWith("@broadcast")) continue;
        // Skip LID JIDs
        if (jidRaw.endsWith("@lid")) continue;
        const number = jidRaw.replace("@s.whatsapp.net", "").split(":")[0];
        if (!number) continue;

        // Skip the self contact (session owner's own number)
        if (selfJid && number === selfJid) continue;

        // Priority: address-book name > verifiedName (business) — NOT notify.
        // The `notify` field (WhatsApp pushname) is unreliable in bulk contacts.upsert:
        // Baileys often propagates the session owner's own pushname to many contacts
        // in the initial sync batch, causing all of them to get the owner's name.
        // Real-time pushnames arrive via message.pushName and are handled in messages.upsert.
        const name: string | undefined = waContact.name || waContact.verifiedName;
        if (!name) continue;

        // Extra safety: never apply the session owner's own name to another contact
        if (selfName && name === selfName) {
          console.log(`[WA] ${connectionId} contacts.upsert skip: name="${name}" matches session owner — possible Baileys propagation bug`);
          continue;
        }

        // Update contact in DB only if name is currently just the phone number (never overwrite a real name)
        await db.update(contactsTable)
          .set({ name })
          .where(and(eq(contactsTable.number, number), eq(contactsTable.name, number)));
      }
    });

    // ── Incoming messages ─────────────────────────────────────────────────────
    // Non-async outer handler: each msg is enqueued so they're processed
    // sequentially per connection — prevents race conditions on concurrent events
    sock.ev.on("messages.upsert", ({ messages: msgs, type }: any) => {
      console.log(`[WA] ${connectionId} messages.upsert type=${type} count=${msgs?.length}`);

      // Accept both "notify" (real-time) and "append" (offline/history sync)
      if (type !== "notify" && type !== "append") return;
      if (!msgs || !Array.isArray(msgs)) return;

      // Timestamp of when THIS batch was received — used to detect replayed historical messages
      const batchReceivedAt = Math.floor(Date.now() / 1000);

      for (const msg of msgs) {
        // Capture msg in closure for the queue
        const capturedMsg = msg;
        this.enqueueMessage(connectionId, async () => {
        const jid: string = capturedMsg.key?.remoteJid || "";
        const msgKeys = capturedMsg.message ? Object.keys(capturedMsg.message) : [];
        console.log(`[WA] ${connectionId} msg jid=${jid} fromMe=${capturedMsg.key?.fromMe} type=${type} keys=${msgKeys.join(",")}`);

        if (!capturedMsg.message) { console.log(`[WA] ${connectionId} skip: no msg.message`); return; }
        // Skip broadcast and status
        if (jid.endsWith("@broadcast") || jid === "status@broadcast") { console.log(`[WA] ${connectionId} skip: broadcast/status`); return; }
        // Skip @lid JIDs ONLY for fromMe messages (linked device receipts/outgoing sync)
        // Incoming @lid messages come from real contacts in WhatsApp's new LID system — must process
        if (jid.endsWith("@lid") && capturedMsg.key?.fromMe) { console.log(`[WA] ${connectionId} skip: fromMe lid jid (linked device receipt)`); return; }

        const isGroupMsg = jid.endsWith("@g.us");
        // Check settings and per-group filter
        if (isGroupMsg) {
          const [settings] = await db.select({ ignoreGroups: settingsTable.ignoreGroups }).from(settingsTable).limit(1);
          if (settings?.ignoreGroups) {
            console.log(`[WA] ${connectionId} skip: group message ignored (ignoreGroups=true)`);
            return;
          }
          // Per-group filter: check if this specific group is blocked
          const [groupContact] = await db.select({ isBlocked: contactsTable.isBlocked })
            .from(contactsTable)
            .where(eq(contactsTable.number, jid))
            .limit(1);
          if (groupContact?.isBlocked) {
            console.log(`[WA] ${connectionId} skip: group ${jid} is blocked (per-group filter)`);
            return;
          }
        }
        // For fromMe=true + notify: check if waMessageId already in DB (sent by CRM → already saved).
        // If NOT in DB, it was sent from the phone — process and save it.
        // For fromMe=true + append: always process (history sync from phone/WhatsApp Web).
        if (capturedMsg.key.fromMe && type === "notify") {
          const waId = capturedMsg.key?.id;
          if (waId) {
            const [existing] = await db.select({ id: messagesTable.id })
              .from(messagesTable).where(eq(messagesTable.waMessageId, waId)).limit(1);
            if (existing) { console.log(`[WA] ${connectionId} skip: fromMe notify already in DB (${waId})`); return; }
          }
          // No matching waMessageId → sent from phone, fall through to process
          console.log(`[WA] ${connectionId} fromMe notify not in DB (waId=${capturedMsg.key?.id}) → saving phone-sent message`);
        }

        // Skip protocol/utility messages before processing body
        const UTILITY_KEYS = ["protocolMessage", "senderKeyDistributionMessage", "reactionMessage", "messageContextInfo", "callLogMessagesNotification"];
        if (msgKeys.length > 0 && msgKeys.every((k) => UTILITY_KEYS.includes(k))) {
          console.log(`[WA] ${connectionId} skip: utility message (${msgKeys.join(",")})`);
          return;
        }

        // Unwrap nested message types (viewOnce, ephemeral, etc.)
        const unwrapped: any =
          (capturedMsg.message as any).ephemeralMessage?.message ||
          (capturedMsg.message as any).viewOnceMessage?.message ||
          (capturedMsg.message as any).viewOnceMessageV2?.message ||
          (capturedMsg.message as any).viewOnceMessageV2Extension?.message ||
          (capturedMsg.message as any).documentWithCaptionMessage?.message ||
          (capturedMsg.message as any).buttonsMessage ||
          (capturedMsg.message as any).templateMessage?.hydratedTemplate ||
          (capturedMsg.message as any).listMessage ||
          capturedMsg.message;

        // Determine message body and type — explicit if/else to avoid side-effect bugs
        let mediaType = "chat";
        let mediaUrl: string | null = null;
        let body: string;

        if (unwrapped.conversation) {
          body = unwrapped.conversation;
        } else if (unwrapped.extendedTextMessage?.text) {
          body = unwrapped.extendedTextMessage.text;
        } else if (unwrapped.imageMessage) {
          mediaType = "image";
          body = unwrapped.imageMessage.caption || "[imagem]";
        } else if (unwrapped.videoMessage) {
          mediaType = "video";
          body = unwrapped.videoMessage.caption || "[vídeo]";
        } else if ((unwrapped as any).ptvMessage) {
          // Push-to-talk video (video notes)
          mediaType = "video";
          body = "[vídeo]";
        } else if (unwrapped.audioMessage) {
          mediaType = "audio";
          body = "[áudio]";
        } else if (unwrapped.documentMessage) {
          mediaType = "document";
          body = unwrapped.documentMessage.caption || (unwrapped.documentMessage as any).fileName || "[documento]";
        } else if (unwrapped.stickerMessage) {
          mediaType = "sticker";
          body = "[figurinha]";
        } else if ((unwrapped as any).locationMessage) {
          mediaType = "location";
          body = "[localização]";
        } else if ((unwrapped as any).contactMessage) {
          body = `[contato: ${(unwrapped as any).contactMessage.displayName || ""}]`;
        } else if ((unwrapped as any).liveLocationMessage) {
          mediaType = "location";
          body = "[localização ao vivo]";
        } else if ((unwrapped as any).pollCreationMessage) {
          body = `[enquete: ${(unwrapped as any).pollCreationMessage.name || ""}]`;
        } else if ((unwrapped as any).orderMessage) {
          body = "[pedido]";
        } else {
          body = "[mídia]";
        }

        const waMessageId: string | undefined = capturedMsg.key?.id;
        const isSentByMe = !!capturedMsg.key.fromMe; // true = sent from phone/WhatsApp Web

        // For group messages: use group JID as identifier; get sender from participant
        const senderJid = isGroupMsg ? (capturedMsg.key.participant || "") : jid;
        const senderPhone = senderJid.replace("@s.whatsapp.net", "").replace("@lid", "").split(":")[0];
        const senderName = capturedMsg.pushName || senderPhone;

        // ── LID resolution ────────────────────────────────────────────────────
        // WhatsApp's new LID system uses device-linked identifiers (e.g. 39797334794390@lid)
        // instead of phone-based JIDs. We must resolve the LID to the real phone number
        // to avoid: (a) creating duplicate contacts and (b) fetching wrong profile photos.
        //
        // Strategy:
        // 1. Check Baileys' internal contacts store for an alternate JID
        // 2. Check the addressingMode/key.remoteJidAlt if Baileys provides it
        // 3. Fallback: use the LID number itself, but ALWAYS store the original @lid JID
        //    in extraInfo so profile pics are always fetched with the correct JID.
        const isLidJid = jid.endsWith("@lid");
        let profilePicJid = jid; // Always use the original JID for profile pic
        let resolvedPhone: string | null = null;

        if (isLidJid && !isGroupMsg) {
          // Try Baileys contacts store — may have the real phone JID mapped
          const session = this.sessions.get(connectionId);
          const waContact: any = session?.sock?.contacts?.[jid];
          if (waContact) {
            // In Baileys 7.x, the contact may have `id` = phone JID and `lid` = lid JID, or vice versa
            const altId: string = waContact.id || waContact.lid || "";
            if (altId && altId.endsWith("@s.whatsapp.net")) {
              resolvedPhone = altId.replace("@s.whatsapp.net", "").split(":")[0];
              profilePicJid = altId; // use phone JID for pic — more reliable
              console.log(`[WA] ${connectionId} LID resolved: ${jid} → phone=${resolvedPhone}`);
            }
          }
          // Also check key.remoteJidAlt if Baileys provides it
          const altJid: string = (capturedMsg.key as any)?.remoteJidAlt || "";
          if (!resolvedPhone && altJid && altJid.endsWith("@s.whatsapp.net")) {
            resolvedPhone = altJid.replace("@s.whatsapp.net", "").split(":")[0];
            profilePicJid = altJid;
            console.log(`[WA] ${connectionId} LID resolved via altJid: ${jid} → phone=${resolvedPhone}`);
          }
        }

        // Contact identifier: for groups use group JID; for individuals use phone (prefer resolved phone over LID number)
        const contactIdentifier = isGroupMsg
          ? jid // e.g. "120363418680072145@g.us"
          : (resolvedPhone || jid.replace("@s.whatsapp.net", "").replace("@lid", "").split(":")[0]);

        // Detect replayed/historical messages: if the message timestamp is more than
        // 2 minutes older than when this batch arrived, treat it as historical.
        // Historical messages get saved to DB for audit but do NOT create tickets,
        // update unread counts, trigger SSE events, or send absence messages.
        const msgTimestampSecs = Number(capturedMsg.messageTimestamp || 0);
        const isHistoricalMessage = msgTimestampSecs > 0 && (batchReceivedAt - msgTimestampSecs) > 120;
        if (isHistoricalMessage) {
          console.log(`[WA] ${connectionId} historical msg (${Math.round((batchReceivedAt - msgTimestampSecs) / 60)}min old) jid=${jid} — saving to DB only`);
        }

        console.log(`[WA] ${connectionId} PROCESSING: jid=${jid} group=${isGroupMsg} msgId=${waMessageId} body="${body?.slice(0, 50)}" mediaType=${mediaType}`);

        try {
          // Upsert contact atomically — avoids race condition when two messages arrive
          // simultaneously for a new contact (INSERT ON CONFLICT DO NOTHING is atomic)

          // pushName is the SENDER's display name.
          // - fromMe=false → pushName is the CONTACT's WA name  ← use this
          // - fromMe=true  → pushName is the SESSION OWNER's name ← NEVER use for contact naming
          const safePushName: string | undefined = isSentByMe ? undefined : (capturedMsg.pushName || undefined);

          // For groups: fetch real group subject from Baileys metadata (cached after first call).
          // pushName in group messages is the SENDER's name, NOT the group name.
          let groupSubject: string | null = null;
          if (isGroupMsg) {
            const session = this.sessions.get(connectionId);
            if (session) groupSubject = await this.getGroupSubject(session.sock, jid);
          }
          const contactName = isGroupMsg
            ? (groupSubject || `Grupo ${contactIdentifier.slice(0, 10)}`)
            : (safePushName || contactIdentifier);

          // Store the original JID in extraInfo so profile pics always use the correct JID
          const extraInfoObj: Record<string, string> = {
            origin: isGroupMsg ? "WhatsApp Group" : "WhatsApp",
            jid: profilePicJid, // original @lid or @s.whatsapp.net JID
          };

          let [contact] = await db.insert(contactsTable).values({
            name: contactName,
            number: contactIdentifier,
            isGroup: isGroupMsg,
            extraInfo: JSON.stringify(extraInfoObj),
          }).onConflictDoNothing().returning();

          // If nothing returned, a contact with this number already exists — fetch it
          if (!contact) {
            [contact] = await db.select().from(contactsTable).where(eq(contactsTable.number, contactIdentifier));
            if (!contact) throw new Error(`Contact not found after upsert for ${contactIdentifier}`);
            // For groups: update name if we have a real subject and the stored name looks like a JID or placeholder
            if (isGroupMsg && groupSubject) {
              const nameIsJid = contact.name?.endsWith("@g.us");
              const nameIsPlaceholder = contact.name?.startsWith("Grupo ");
              const nameIsEmpty = !contact.name;
              if (nameIsJid || nameIsPlaceholder || nameIsEmpty) {
                await db.update(contactsTable).set({ name: groupSubject }).where(eq(contactsTable.id, contact.id));
                contact = { ...contact, name: groupSubject };
              }
            }
            // For individuals: update name only from INCOMING messages (fromMe=false) to avoid
            // applying the session owner's name to the contact (fromMe=true pushName = session owner)
            const hasRealName = !isGroupMsg && contact.name && contact.name !== contactIdentifier;
            if (!isGroupMsg && safePushName && !hasRealName) {
              await db.update(contactsTable).set({ name: safePushName }).where(eq(contactsTable.id, contact.id));
              contact = { ...contact, name: safePushName };
            }
            // Update stored JID in extraInfo if we have a better one (e.g. resolved phone JID)
            if (profilePicJid !== jid) {
              try {
                const existing = contact.extraInfo ? JSON.parse(contact.extraInfo as string) : {};
                if (!existing.jid || existing.jid.endsWith("@lid")) {
                  await db.update(contactsTable)
                    .set({ extraInfo: JSON.stringify({ ...existing, jid: profilePicJid }) })
                    .where(eq(contactsTable.id, contact.id));
                }
              } catch { /* ignore JSON parse errors */ }
            }
          } else {
            // Newly created contact — fetch profile picture
            this.fetchAndSaveProfilePic(contact.id, profilePicJid, connectionId).catch(() => {});
          }
          // Refresh profile pic if we don't have a cached version yet
          if (!this.hasFreshProfilePic(contact.id)) {
            this.fetchAndSaveProfilePic(contact.id, profilePicJid, connectionId).catch(() => {});
          }

          // Find the best existing ticket: prefer open > pending > (skip closed)
          const allTickets = await db.select().from(ticketsTable)
            .where(and(
              eq(ticketsTable.contactId, contact.id),
              eq(ticketsTable.whatsappId, connectionId),
            ));

          // Pick open first, then pending, ignore closed
          const existingTicket =
            allTickets.find((t) => t.status === "open") ||
            allTickets.find((t) => t.status === "pending") ||
            null;

          const isNewTicket = !existingTicket || existingTicket.status === "closed";
          let ticket = existingTicket;

          if (isHistoricalMessage) {
            // Historical message: do NOT create a new ticket or update unread counts.
            // If there is no ticket for this contact yet, skip saving this message entirely
            // (we have no ticket to attach it to and we do not want to open one retroactively).
            if (!ticket) {
              console.log(`[WA] ${connectionId} historical msg — no existing ticket for ${contactIdentifier}, skipping`);
              return;
            }
            // Ticket exists → fall through to save the message body to DB for history,
            // but skip ticket updates, SSE events and absence messages below.
          } else if (isNewTicket) {
            // Round-robin: pick agent with fewest open/pending tickets among online users
            let assignedUserId: number | null = null;
            if (!isSentByMe) {
              const onlineUsers = await db.select().from(usersTable)
                .where(eq(usersTable.status, "online"))
                .orderBy(asc(usersTable.id));
              if (onlineUsers.length > 0) {
                // Count open+pending tickets per online user
                const counts = await Promise.all(onlineUsers.map(async (u) => {
                  const tickets = await db.select({ id: ticketsTable.id }).from(ticketsTable)
                    .where(and(
                      eq(ticketsTable.userId, u.id),
                      or(eq(ticketsTable.status, "open"), eq(ticketsTable.status, "pending"))
                    ));
                  return { userId: u.id, count: tickets.length };
                }));
                counts.sort((a, b) => a.count - b.count);
                assignedUserId = counts[0].userId;
              }
            }

            [ticket] = await db.insert(ticketsTable).values({
              contactId: contact.id,
              whatsappId: connectionId,
              channel: "whatsapp",
              isGroup: isGroupMsg,
              status: isSentByMe ? "open" : (assignedUserId ? "open" : "pending"),
              userId: assignedUserId || null,
              lastMessage: body,
              unreadMessages: isSentByMe ? 0 : 1,
            }).returning();
          } else {
            await db.update(ticketsTable).set({
              lastMessage: body,
              // Only increment unread for incoming messages from the customer
              unreadMessages: isSentByMe ? (ticket!.unreadMessages || 0) : (ticket!.unreadMessages || 0) + 1,
              status: isSentByMe ? (ticket!.status === "closed" ? "open" : ticket!.status) : (ticket!.status === "closed" ? "pending" : ticket!.status),
              ...(!isSentByMe ? { lastCustomerMessageAt: new Date() } : {}),
            }).where(eq(ticketsTable.id, ticket!.id));
          }

          // Save message — skip if already saved (deduplication by waMessageId)
          if (waMessageId) {
            const [existing] = await db.select({ id: messagesTable.id })
              .from(messagesTable)
              .where(eq(messagesTable.waMessageId, waMessageId))
              .limit(1);
            if (existing) {
              console.log(`[WA] ${connectionId} skip duplicate msg ${waMessageId}`);
              return;
            }
          }

          // Download and save incoming media files for inline display
          if (["image", "audio", "video", "document", "sticker"].includes(mediaType) && !isSentByMe) {
            try {
              let ext = ({ image: "jpg", video: "mp4", audio: "ogg", document: "bin", sticker: "webp" } as Record<string, string>)[mediaType] || "bin";
              if (mediaType === "document") {
                const fn: string = (unwrapped as any).documentMessage?.fileName || "";
                const docExt = fn.split(".").pop();
                if (docExt && docExt.length <= 5) ext = docExt;
              }
              if (mediaType === "audio") {
                const mimetype: string = (unwrapped as any).audioMessage?.mimetype || "";
                if (mimetype.includes("mpeg")) ext = "mp3";
                else if (mimetype.includes("mp4")) ext = "mp4";
              }
              const safeMsgId = (waMessageId || Math.random().toString(36).slice(2)).replace(/[^a-z0-9]/gi, "");
              const savedName = `${Date.now()}_${safeMsgId}.${ext}`;
              const downloadedUrl = await this.downloadAndSaveMedia(connectionId, capturedMsg, savedName);
              if (downloadedUrl) {
                mediaUrl = downloadedUrl;
                console.log(`[WA] media saved: ${downloadedUrl}`);
              }
            } catch (e: any) {
              console.error(`[WA] media download error:`, e?.message);
            }
          }

          // Auto-transcribe audio messages via Whisper
          let transcription: string | null = null;
          if (mediaType === "audio" && !isSentByMe && mediaUrl && process.env.OPENAI_API_KEY) {
            try {
              const WA_MEDIA_DIR = path.resolve("/tmp/whatsapp-media");
              const filename = mediaUrl.split("/").pop()!;
              const filepath = path.join(WA_MEDIA_DIR, filename);
              if (existsSync(filepath)) {
                const { createReadStream } = await import("node:fs");
                const FormData = (await import("form-data")).default;
                const https = await import("node:https");
                const form = new FormData();
                form.append("file", createReadStream(filepath), { filename });
                form.append("model", "whisper-1");
                form.append("language", "pt");
                const whisperResult = await new Promise<any>((resolve, reject) => {
                  const formHeaders = form.getHeaders();
                  const req = https.request({
                    hostname: "api.openai.com",
                    path: "/v1/audio/transcriptions",
                    method: "POST",
                    headers: { ...formHeaders, "Authorization": `Bearer ${process.env.OPENAI_API_KEY}` },
                  }, (resp) => {
                    let data = "";
                    resp.on("data", (chunk: any) => data += chunk);
                    resp.on("end", () => { try { resolve(JSON.parse(data)); } catch { reject(new Error("Parse error")); } });
                  });
                  req.on("error", reject);
                  form.pipe(req);
                });
                if (whisperResult?.text) {
                  transcription = whisperResult.text;
                  console.log(`[WA] Whisper transcription: ${transcription?.slice(0, 50)}`);
                }
              }
            } catch (e: any) {
              console.error(`[WA] Whisper error:`, e?.message);
            }
          }

          // For group messages, prepend sender name so agents know who wrote it
          const finalBody = isGroupMsg && !isSentByMe && senderName
            ? `*${senderName}:* ${body}`
            : body;

          // Use the original WhatsApp message timestamp so the chat history shows
          // the correct send time, not the time the server processed it.
          const msgCreatedAt = msgTimestampSecs > 0
            ? new Date(msgTimestampSecs * 1000)
            : new Date();

          await db.insert(messagesTable).values({
            ticketId: ticket!.id,
            body: finalBody,
            fromMe: isSentByMe,
            mediaType: mediaType || "chat",
            mediaUrl: mediaUrl || null,
            waMessageId: waMessageId || null,
            read: isSentByMe, // messages sent by us are already read
            transcription: transcription || null,
            createdAt: msgCreatedAt,
          });

          if (!isHistoricalMessage) {
            this.emit("message", connectionId, ticket!.id, finalBody);
            broadcast("ticket_message", { ticketId: ticket!.id, body: finalBody, fromMe: isSentByMe, contactName: contact.name });
            if (isNewTicket && !isSentByMe) {
              broadcast("ticket_new", { ticketId: ticket!.id, contactName: contact.name });
            }
          }

          // ── Business hours: send absence message if outside schedule ──────
          if (!isHistoricalMessage && !isSentByMe && !isGroupMsg) {
            try {
              const [cfg] = await db.select({
                businessHoursEnabled: settingsTable.businessHoursEnabled,
                businessHours: settingsTable.businessHours,
                absenceMessage: settingsTable.absenceMessage,
                timezone: settingsTable.timezone,
              }).from(settingsTable).limit(1);

              if (
                cfg?.businessHoursEnabled &&
                cfg?.absenceMessage?.trim() &&
                cfg?.businessHours
              ) {
                const bh = cfg.businessHours as Record<string, { enabled: boolean; open: string; close: string }>;
                const withinHours = isWithinBusinessHours(bh, cfg.timezone || "America/Sao_Paulo");

                if (!withinHours) {
                  // Anti-spam: only send absence if no absence was sent in last 30min for this ticket
                  const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000);
                  const [recentAbsence] = await db.select({ id: messagesTable.id })
                    .from(messagesTable)
                    .where(and(
                      eq(messagesTable.ticketId, ticket!.id),
                      eq(messagesTable.fromMe, true),
                      eq(messagesTable.body, cfg.absenceMessage),
                    ))
                    .orderBy(desc(messagesTable.createdAt))
                    .limit(1);

                  const wasRecentlySent = recentAbsence &&
                    new Date((recentAbsence as any).createdAt || 0) > thirtyMinAgo;

                  if (!wasRecentlySent) {
                    const absenceText = cfg.absenceMessage;
                    const session = this.sessions.get(connectionId);
                    setTimeout(async () => {
                      try {
                        await db.insert(messagesTable).values({
                          ticketId: ticket!.id,
                          body: absenceText,
                          fromMe: true,
                          mediaType: "chat",
                          read: true,
                        });
                        await db.update(ticketsTable)
                          .set({ lastMessage: absenceText })
                          .where(eq(ticketsTable.id, ticket!.id));
                        if (session) {
                          await session.sock.sendMessage(jid, { text: absenceText });
                        }
                        broadcast("ticket_message", { ticketId: ticket!.id, body: absenceText, fromMe: true });
                        console.log(`[BusinessHours] Absence message sent to ticket ${ticket!.id}`);
                      } catch (e) {
                        console.error("[BusinessHours] Error sending absence message:", (e as Error)?.message);
                      }
                    }, 1200);
                  }
                }
              }
            } catch (e) {
              console.error("[BusinessHours] Error checking business hours:", (e as Error)?.message);
            }
          }

          // ── Chatbot auto-response — only for individual incoming messages ──
          if (!isSentByMe && !isGroupMsg && ticket!.status === "pending") {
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
        }); // end enqueueMessage
      }
    });
  }

  async stopSession(connectionId: number, fullLogout = false): Promise<void> {
    const session = this.sessions.get(connectionId);
    if (!session) return;
    try {
      // fullLogout = true only when user explicitly disconnects
      // For reconnect, just close the socket without revoking the WA session
      if (fullLogout) {
        await session.sock.logout();
      } else {
        session.sock.ev.removeAllListeners();
        session.sock.end(new Error("Manual stop"));
      }
    } catch {}
    this.sessions.delete(connectionId);
  }

  clearAuth(connectionId: number): void {
    const folder = this.authFolder(connectionId);
    if (existsSync(folder)) {
      try {
        rmSync(folder, { recursive: true, force: true });
        console.log(`[WA] Cleared auth folder for ${connectionId}`);
      } catch (e: any) {
        console.error(`[WA] Failed to clear auth for ${connectionId}:`, e?.message);
      }
    }
  }

  async sendReadReceipt(connectionId: number, jid: string, messageKeys: any[]): Promise<void> {
    const session = this.sessions.get(connectionId);
    if (!session) return;
    try {
      await session.sock.readMessages(messageKeys);
    } catch (e: any) {
      console.error(`[WA] readMessages error:`, e?.message);
    }
  }

  async downloadAndSaveMedia(connectionId: number, msg: any, savedName: string): Promise<string | null> {
    const session = this.sessions.get(connectionId);
    if (!session) return null;
    try {
      const { downloadMediaMessage } = await getBaileys();
      const buf: Buffer = await downloadMediaMessage(msg, "buffer", {}, { logger: { level: "silent", trace: () => {}, debug: () => {}, info: () => {}, warn: () => {}, error: () => {}, fatal: () => {}, child: () => ({} as any) }, reuploadRequest: session.sock.updateMediaMessage });
      if (!buf || buf.length === 0) return null;
      const MEDIA_DIR = path.resolve("/tmp/whatsapp-media");
      if (!existsSync(MEDIA_DIR)) mkdirSync(MEDIA_DIR, { recursive: true });
      const filepath = path.join(MEDIA_DIR, savedName);
      writeFileSync(filepath, buf);
      return `/api/wa-media/${savedName}`;
    } catch (e: any) {
      console.error(`[WA] downloadMedia error:`, e?.message);
      return null;
    }
  }

  async sendTextMessage(connectionId: number, jid: string, text: string): Promise<string | undefined> {
    const session = this.sessions.get(connectionId);
    if (!session) throw new Error(`Sessão ${connectionId} não está ativa`);
    const result = await session.sock.sendMessage(jid, { text });
    return result?.key?.id ?? undefined;
  }

  async sendMediaMessage(
    connectionId: number,
    jid: string,
    buffer: Buffer,
    mimeType: string,
    filename: string,
    caption?: string
  ): Promise<string | undefined> {
    const session = this.sessions.get(connectionId);
    if (!session) throw new Error(`Sessão ${connectionId} não está ativa`);
    let content: any;
    if (mimeType.startsWith("image/")) {
      content = { image: buffer, caption: caption || "", mimetype: mimeType };
    } else if (mimeType.startsWith("audio/")) {
      // WhatsApp PTT (voice note) requires OGG Opus container.
      // Browsers (Chrome) record in audio/webm — convert to proper OGG Opus via ffmpeg.
      let audioBuffer = buffer;
      let audioMime = "audio/ogg; codecs=opus";
      try {
        // Determine input extension for ffmpeg
        let inExt = "webm";
        if (mimeType.includes("ogg")) inExt = "ogg";
        else if (mimeType.includes("mp4") || mimeType.includes("m4a")) inExt = "m4a";
        else if (mimeType.includes("mpeg") || mimeType.includes("mp3")) inExt = "mp3";
        audioBuffer = await convertToOggOpus(buffer, inExt);
      } catch (convErr: any) {
        // Fallback: send original buffer (may not play as voice note on all devices)
        console.warn("[WA] Audio conversion failed, sending original:", convErr?.message);
        audioMime = mimeType;
      }
      content = { audio: audioBuffer, mimetype: audioMime, ptt: true };
    } else if (mimeType.startsWith("video/")) {
      content = { video: buffer, caption: caption || "", mimetype: mimeType };
    } else {
      content = { document: buffer, mimetype: mimeType, fileName: filename, caption: caption || "" };
    }
    const result = await session.sock.sendMessage(jid, content);
    return result?.key?.id ?? undefined;
  }

  isActive(connectionId: number): boolean {
    return this.sessions.has(connectionId);
  }

  /** Path to locally cached profile pic for a contact */
  profilePicPath(contactId: number): string {
    return path.join(PROFILE_PICS_DIR, `${contactId}.jpg`);
  }

  /** Check if cached pic exists and is fresh (< 24h) */
  hasFreshProfilePic(contactId: number): boolean {
    const p = this.profilePicPath(contactId);
    if (!existsSync(p)) return false;
    const age = Date.now() - statSync(p).mtimeMs;
    return age < 24 * 60 * 60 * 1000;
  }

  /** Fetch profile pic from WhatsApp and save to disk. Returns true on success. */
  async fetchAndSaveProfilePic(contactId: number, jid: string, connectionId: number): Promise<boolean> {
    const session = this.sessions.get(connectionId);
    if (!session) return false;
    try {
      // profilePictureUrl() can hang indefinitely — race with a 6-second timeout
      const url = await Promise.race([
        session.sock.profilePictureUrl(jid, "image").catch(() => undefined),
        new Promise<undefined>(r => setTimeout(() => r(undefined), 6000)),
      ]);
      if (!url) return false;
      const resp = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!resp.ok) return false;
      const buf = Buffer.from(await resp.arrayBuffer());
      writeFileSync(this.profilePicPath(contactId), buf);
      return true;
    } catch {
      return false;
    }
  }

  /** Try to get profile pic using any active session. Used by contacts route.
   *
   * @param jidOverride  If provided (from extraInfo.jid), use it directly instead of
   *                     building a @s.whatsapp.net JID from the phone number. This is
   *                     critical for LID-based contacts — using their LID number as a
   *                     @s.whatsapp.net JID would accidentally fetch a random person's photo.
   */
  async refreshProfilePicFromAnySession(contactId: number, phoneNumber: string, jidOverride?: string): Promise<boolean> {
    // Use the stored JID (from extraInfo) if available — this is the safest option.
    // For LID contacts: jidOverride will be the @lid JID (or resolved @s.whatsapp.net JID).
    // For normal contacts: jidOverride may be the @s.whatsapp.net JID.
    // Fallback: build @s.whatsapp.net from phone number (only valid for non-LID contacts).
    let jid: string;
    if (jidOverride) {
      jid = jidOverride;
    } else if (phoneNumber.includes("@")) {
      jid = phoneNumber;
    } else {
      // Only build @s.whatsapp.net if the number looks like a real phone (≤ 15 digits)
      // LID numbers are typically 14+ chars that don't follow phone patterns.
      // Brazilian numbers: 12-13 digits with country code; international: up to 15 digits.
      const digits = phoneNumber.replace(/\D/g, "");
      // Brazilian numbers (the primary use case) max out at 13 digits with country code.
      // Standard international max is 15 digits (ITU-T E.164).
      // WhatsApp LID numbers in the wild are 14-15 digits and don't follow phone patterns.
      // Threshold: >= 14 digits without a stored JID hint → treat as LID to avoid fetching
      // a completely different person's photo via @s.whatsapp.net.
      if (digits.length >= 14) {
        // Likely a LID number — use @lid suffix to avoid fetching wrong person's photo
        jid = `${digits}@lid`;
      } else {
        jid = `${digits}@s.whatsapp.net`;
      }
    }
    for (const [connId] of this.sessions) {
      const ok = await this.fetchAndSaveProfilePic(contactId, jid, connId);
      if (ok) return true;
    }
    return false;
  }

  /**
   * Fetch all WhatsApp groups across ALL connected sessions.
   * Returns a list of { jid, name, participantCount, connectionId } deduplicated by jid
   * (same group can appear in multiple sessions if both numbers are in the same group).
   */
  async fetchAllGroups(): Promise<Array<{ jid: string; name: string; participantCount: number; connectionId: number }>> {
    const seen = new Map<string, { jid: string; name: string; participantCount: number; connectionId: number }>();

    for (const [connectionId, session] of this.sessions) {
      try {
        const groups = await session.sock.groupFetchAllParticipating();
        for (const g of Object.values(groups) as any[]) {
          if (!seen.has(g.id)) {
            seen.set(g.id, {
              jid: g.id,
              name: g.subject || g.id,
              participantCount: Array.isArray(g.participants) ? g.participants.length : 0,
              connectionId,
            });
          }
        }
      } catch (e) {
        console.error(`[WA] fetchAllGroups error for session ${connectionId}:`, e);
      }
    }

    return Array.from(seen.values());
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
