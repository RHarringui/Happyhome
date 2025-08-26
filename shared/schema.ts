import { sql } from 'drizzle-orm';
import { relations } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  decimal,
  integer,
  boolean,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Session storage table for Replit Auth
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table for Replit Auth
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Households table
export const households = pgTable("households", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  inviteCode: varchar("invite_code").unique().default(sql`substr(md5(random()::text), 1, 8)`),
  createdBy: varchar("created_by").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Household members relationship
export const householdMembers = pgTable("household_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  householdId: varchar("household_id").notNull().references(() => households.id),
  userId: varchar("user_id").notNull().references(() => users.id),
  role: varchar("role").notNull().default("member"), // admin, member
  joinedAt: timestamp("joined_at").defaultNow(),
});

// Account types enum
export const accountTypeEnum = pgEnum("account_type", [
  "credit_national",
  "credit_international", 
  "debit",
  "line_of_credit"
]);

// Accounts table
export const accounts = pgTable("accounts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  bank: varchar("bank").notNull(),
  type: accountTypeEnum("type").notNull(),
  last4: varchar("last4"),
  accountName: varchar("account_name"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Reconciliation status enum
export const reconciliationStatusEnum = pgEnum("reconciliation_status", [
  "pending",
  "processed", 
  "validated",
  "error"
]);

// Statements table
export const statements = pgTable("statements", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  accountId: varchar("account_id").notNull().references(() => accounts.id),
  periodMonth: varchar("period_month").notNull(), // YYYY-MM format
  fileName: varchar("file_name").notNull(),
  fileType: varchar("file_type").notNull(), // pdf, csv
  filePath: varchar("file_path"), // Path to original file for download
  totalBilled: decimal("total_billed", { precision: 12, scale: 2 }),
  subtotalA: decimal("subtotal_a", { precision: 12, scale: 2 }),
  subtotalB: decimal("subtotal_b", { precision: 12, scale: 2 }),
  subtotalC: decimal("subtotal_c", { precision: 12, scale: 2 }),
  subtotalD: decimal("subtotal_d", { precision: 12, scale: 2 }),
  subtotalE: decimal("subtotal_e", { precision: 12, scale: 2 }),
  subtotalF: decimal("subtotal_f", { precision: 12, scale: 2 }),
  subtotalG: decimal("subtotal_g", { precision: 12, scale: 2 }),
  reconciliationStatus: reconciliationStatusEnum("reconciliation_status").default("pending"),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
});

// Category L1 enum
export const categoryL1Enum = pgEnum("category_l1", [
  "alimentacion",
  "transporte", 
  "salud",
  "vivienda_servicios",
  "ocio",
  "compras_retail",
  "viajes",
  "impuestos_intereses_comisiones",
  "donaciones",
  "no_gasto"
]);

// Reconciliation flag enum
export const reconciliationFlagEnum = pgEnum("reconciliation_flag", [
  "OK",
  "WARN", 
  "INFO",
  "ERROR"
]);

// Transactions table
export const transactions = pgTable("transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  statementId: varchar("statement_id").notNull().references(() => statements.id),
  userId: varchar("user_id").notNull().references(() => users.id),
  date: timestamp("date").notNull(),
  merchantRaw: text("merchant_raw").notNull(),
  merchantNormalized: varchar("merchant_normalized"),
  counterpartyNormalized: varchar("counterparty_normalized"),
  descriptionRich: text("description_rich"),
  categoryL1: categoryL1Enum("category_l1"),
  categoryL2: varchar("category_l2"),
  amountCLP: decimal("amount_clp", { precision: 12, scale: 2 }).notNull(),
  currencyOriginal: varchar("currency_original").default("CLP"),
  fxRate: decimal("fx_rate", { precision: 8, scale: 4 }),
  fxCommission: decimal("fx_commission", { precision: 12, scale: 2 }),
  isCarryover: boolean("is_carryover").default(false),
  isNoGasto: boolean("is_no_gasto").default(false),
  reconciliationFlag: reconciliationFlagEnum("reconciliation_flag").default("OK"),
  notes: text("notes"),
  // AI Classification fields
  aiConfidence: decimal("ai_confidence", { precision: 3, scale: 2 }),
  aiProcessed: boolean("ai_processed").default(false),
  userCorrected: boolean("user_corrected").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Merchants dictionary for automatic categorization
export const merchantsDictionary = pgTable("merchants_dictionary", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  pattern: varchar("pattern").notNull(),
  normalized: varchar("normalized").notNull(),
  defaultCategoryL1: categoryL1Enum("default_category_l1"),
  defaultCategoryL2: varchar("default_category_l2"),
  defaultDescription: text("default_description"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  households: many(householdMembers),
  accounts: many(accounts),
  transactions: many(transactions),
}));

export const householdsRelations = relations(households, ({ one, many }) => ({
  createdBy: one(users, {
    fields: [households.createdBy],
    references: [users.id],
  }),
  members: many(householdMembers),
}));

export const householdMembersRelations = relations(householdMembers, ({ one }) => ({
  household: one(households, {
    fields: [householdMembers.householdId],
    references: [households.id],
  }),
  user: one(users, {
    fields: [householdMembers.userId],
    references: [users.id],
  }),
}));

export const accountsRelations = relations(accounts, ({ one, many }) => ({
  user: one(users, {
    fields: [accounts.userId],
    references: [users.id],
  }),
  statements: many(statements),
}));

export const statementsRelations = relations(statements, ({ one, many }) => ({
  account: one(accounts, {
    fields: [statements.accountId],
    references: [accounts.id],
  }),
  transactions: many(transactions),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  statement: one(statements, {
    fields: [transactions.statementId],
    references: [statements.id],
  }),
  user: one(users, {
    fields: [transactions.userId],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertHouseholdSchema = createInsertSchema(households).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertHouseholdMemberSchema = createInsertSchema(householdMembers).omit({
  id: true,
  joinedAt: true,
});

export const insertAccountSchema = createInsertSchema(accounts).omit({
  id: true,
  createdAt: true,
});

export const insertStatementSchema = createInsertSchema(statements).omit({
  id: true,
  uploadedAt: true,
});

export const insertTransactionSchema = createInsertSchema(transactions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertMerchantDictionarySchema = createInsertSchema(merchantsDictionary).omit({
  id: true,
  createdAt: true,
});

// Types
export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

export type InsertHousehold = z.infer<typeof insertHouseholdSchema>;
export type Household = typeof households.$inferSelect;

export type InsertHouseholdMember = z.infer<typeof insertHouseholdMemberSchema>;
export type HouseholdMember = typeof householdMembers.$inferSelect;

export type InsertAccount = z.infer<typeof insertAccountSchema>;
export type Account = typeof accounts.$inferSelect;

export type InsertStatement = z.infer<typeof insertStatementSchema>;
export type Statement = typeof statements.$inferSelect;

export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type Transaction = typeof transactions.$inferSelect;

export type InsertMerchantDictionary = z.infer<typeof insertMerchantDictionarySchema>;
export type MerchantDictionary = typeof merchantsDictionary.$inferSelect;

// Extended types for queries with relations
export type HouseholdWithMembers = Household & {
  members: (HouseholdMember & { user: User })[];
};

export type TransactionWithDetails = Transaction & {
  user: User;
  statement: Statement & { account: Account };
};
