import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { contactsTable } from "./contacts";
import { usersTable } from "./users";

export const appointmentsTable = pgTable("appointments", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  description: text("description").default(""),
  date: text("date").notNull(), // ISO date string
  time: text("time").notNull(), // HH:MM
  contactId: integer("contact_id").references(() => contactsTable.id, { onDelete: "cascade" }),
  userId: integer("user_id").references(() => usersTable.id, { onDelete: "set null" }),
  status: text("status").notNull().default("pending"), // pending, done, cancelled
  crmActivityId: integer("crm_activity_id"), // linked CRM activity if any
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
