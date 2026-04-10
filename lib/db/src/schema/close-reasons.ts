import { pgTable, text, serial, boolean } from "drizzle-orm/pg-core";

export const closeReasonsTable = pgTable("close_reasons", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  isDefault: boolean("is_default").notNull().default(false),
});
