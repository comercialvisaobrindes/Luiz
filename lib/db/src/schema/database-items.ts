import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export type DatabaseItemType = "mensagem" | "foto" | "video" | "documento" | "gabarito";

export const databaseItemsTable = pgTable("database_items", {
  id: serial("id").primaryKey(),
  type: text("type").notNull(), // mensagem | foto | video | documento | gabarito
  title: text("title").notNull(),
  shortcut: text("shortcut"),                  // atalho para mensagens (ex: "ola")
  content: text("content"),                    // somente para mensagens
  filename: text("filename"),                  // nome original do arquivo
  storedFilename: text("stored_filename"),      // nome gerado no disco
  url: text("url"),                            // URL de acesso
  mimeType: text("mime_type"),
  size: integer("size"),
  uploadedBy: integer("uploaded_by").references(() => usersTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
