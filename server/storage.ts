import {
  users,
  households,
  householdMembers,
  accounts,
  statements,
  transactions,
  merchantsDictionary,
  type User,
  type UpsertUser,
  type InsertHousehold,
  type Household,
  type HouseholdWithMembers,
  type InsertHouseholdMember,
  type HouseholdMember,
  type InsertAccount,
  type Account,
  type InsertStatement,
  type Statement,
  type InsertTransaction,
  type Transaction,
  type TransactionWithDetails,
  type InsertMerchantDictionary,
  type MerchantDictionary,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, like, inArray, sql } from "drizzle-orm";

export interface IStorage {
  // User operations (mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;

  // Household operations
  createHousehold(household: InsertHousehold): Promise<Household>;
  getHouseholdByInviteCode(inviteCode: string): Promise<Household | undefined>;
  joinHousehold(householdId: string, userId: string): Promise<HouseholdMember>;
  getUserHouseholds(userId: string): Promise<HouseholdWithMembers[]>;
  getHousehold(id: string): Promise<HouseholdWithMembers | undefined>;
  addHouseholdMember(member: InsertHouseholdMember): Promise<HouseholdMember>;

  // Account operations
  createAccount(account: InsertAccount): Promise<Account>;
  getUserAccounts(userId: string): Promise<Account[]>;
  getAccount(id: string): Promise<Account | undefined>;

  // Statement operations
  createStatement(statement: InsertStatement): Promise<Statement>;
  getStatements(accountId: string): Promise<Statement[]>;
  getStatement(id: string): Promise<Statement | undefined>;

  // Transaction operations
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  getTransactions(filters: {
    householdId?: string;
    userId?: string;
    categoryL1?: string;
    periodMonth?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<TransactionWithDetails[]>;
  updateTransaction(id: string, updates: Partial<InsertTransaction>): Promise<Transaction>;
  deleteTransaction(id: string): Promise<void>;
  getTransactionStats(householdId: string, periodMonth: string): Promise<{
    totalExpenses: number;
    totalTransactions: number;
    uncategorizedCount: number;
    feesAndInterest: number;
  }>;

  // Statement operations  
  getStatement(id: string): Promise<Statement | undefined>;
  deleteStatement(id: string): Promise<void>;
  deleteTransactionsByStatement(statementId: string): Promise<void>;
  getTransactionCount(statementId: string): Promise<number>;

  // Merchant dictionary operations
  createMerchantRule(rule: InsertMerchantDictionary): Promise<MerchantDictionary>;
  searchMerchantRule(merchantName: string): Promise<MerchantDictionary | undefined>;
}

export class DatabaseStorage implements IStorage {
  // User operations (mandatory for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Household operations
  async createHousehold(household: InsertHousehold): Promise<Household> {
    const [newHousehold] = await db.insert(households).values(household).returning();
    
    // Add creator as admin member
    await db.insert(householdMembers).values({
      householdId: newHousehold.id,
      userId: household.createdBy,
      role: "admin",
    });
    
    return newHousehold;
  }

  async getHouseholdByInviteCode(inviteCode: string): Promise<Household | undefined> {
    const [household] = await db.select().from(households).where(eq(households.inviteCode, inviteCode));
    return household;
  }

  async joinHousehold(householdId: string, userId: string): Promise<HouseholdMember> {
    const [member] = await db.insert(householdMembers).values({
      householdId,
      userId,
      role: "member",
    }).returning();
    return member;
  }

  async getUserHouseholds(userId: string): Promise<HouseholdWithMembers[]> {
    const result = await db
      .select()
      .from(households)
      .innerJoin(householdMembers, eq(households.id, householdMembers.householdId))
      .where(eq(householdMembers.userId, userId))
      .orderBy(desc(households.createdAt));

    const householdIds = result.map(r => r.households.id);
    
    if (householdIds.length === 0) return [];

    const membersData = await db
      .select()
      .from(householdMembers)
      .innerJoin(users, eq(householdMembers.userId, users.id))
      .where(inArray(householdMembers.householdId, householdIds));

    const householdsWithMembers: HouseholdWithMembers[] = result.map(r => ({
      ...r.households,
      members: membersData
        .filter(m => m.household_members.householdId === r.households.id)
        .map(m => ({
          ...m.household_members,
          user: m.users,
        })),
    }));

    return householdsWithMembers;
  }

  async getHousehold(id: string): Promise<HouseholdWithMembers | undefined> {
    const [household] = await db.select().from(households).where(eq(households.id, id));
    
    if (!household) return undefined;

    const membersData = await db
      .select()
      .from(householdMembers)
      .innerJoin(users, eq(householdMembers.userId, users.id))
      .where(eq(householdMembers.householdId, id));

    return {
      ...household,
      members: membersData.map(m => ({
        ...m.household_members,
        user: m.users,
      })),
    };
  }

  async addHouseholdMember(member: InsertHouseholdMember): Promise<HouseholdMember> {
    const [newMember] = await db.insert(householdMembers).values(member).returning();
    return newMember;
  }

  // Account operations
  async createAccount(account: InsertAccount): Promise<Account> {
    const [newAccount] = await db.insert(accounts).values(account).returning();
    return newAccount;
  }

  async getUserAccounts(userId: string): Promise<Account[]> {
    return await db.select().from(accounts).where(eq(accounts.userId, userId));
  }

  async getAccount(id: string): Promise<Account | undefined> {
    const [account] = await db.select().from(accounts).where(eq(accounts.id, id));
    return account;
  }

  // Statement operations
  async createStatement(statement: InsertStatement): Promise<Statement> {
    const [newStatement] = await db.insert(statements).values(statement).returning();
    return newStatement;
  }

  async getStatement(id: string): Promise<Statement | undefined> {
    const [statement] = await db.select().from(statements).where(eq(statements.id, id));
    return statement;
  }

  async getStatements(accountId: string): Promise<Statement[]> {
    return await db
      .select()
      .from(statements)
      .where(eq(statements.accountId, accountId))
      .orderBy(desc(statements.uploadedAt));
  }

  async deleteStatement(id: string): Promise<void> {
    await db.delete(statements).where(eq(statements.id, id));
  }

  async updateStatement(id: string, updates: any): Promise<Statement> {
    const [updated] = await db
      .update(statements)
      .set({ ...updates })
      .where(eq(statements.id, id))
      .returning();
    return updated;
  }

  async deleteTransactionsByStatement(statementId: string): Promise<void> {
    await db.delete(transactions).where(eq(transactions.statementId, statementId));
  }

  async getPendingStatements(userId: string): Promise<Statement[]> {
    return await db
      .select()
      .from(statements)
      .innerJoin(accounts, eq(statements.accountId, accounts.id))
      .where(and(
        eq(accounts.userId, userId),
        eq(statements.reconciliationStatus, 'pending')
      ))
      .then(rows => rows.map(row => row.statements));
  }

  async getTransactionCount(statementId: string): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(transactions)
      .where(eq(transactions.statementId, statementId));
    
    return result[0]?.count || 0;
  }

  // Transaction operations
  async createTransaction(transaction: InsertTransaction): Promise<Transaction> {
    const [newTransaction] = await db.insert(transactions).values(transaction).returning();
    return newTransaction;
  }

  async getTransactions(filters: {
    householdId?: string;
    userId?: string;
    categoryL1?: string;
    periodMonth?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<TransactionWithDetails[]> {
    let query = db
      .select()
      .from(transactions)
      .innerJoin(users, eq(transactions.userId, users.id))
      .innerJoin(statements, eq(transactions.statementId, statements.id))
      .innerJoin(accounts, eq(statements.accountId, accounts.id))
      .$dynamic();

    const conditions: any[] = [];

    if (filters.householdId) {
      // Filter by household members
      const householdMembersData = await db
        .select({ userId: householdMembers.userId })
        .from(householdMembers)
        .where(eq(householdMembers.householdId, filters.householdId));
      
      const userIds = householdMembersData.map(m => m.userId);
      if (userIds.length > 0) {
        conditions.push(inArray(transactions.userId, userIds));
      }
    }

    if (filters.userId) {
      conditions.push(eq(transactions.userId, filters.userId));
    }

    if (filters.categoryL1) {
      conditions.push(eq(transactions.categoryL1, filters.categoryL1 as any));
    }

    if (filters.periodMonth) {
      conditions.push(eq(statements.periodMonth, filters.periodMonth));
    }

    if (filters.search) {
      conditions.push(
        sql`(${transactions.merchantRaw} ILIKE ${`%${filters.search}%`} OR ${transactions.descriptionRich} ILIKE ${`%${filters.search}%`})`
      );
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    query = query.orderBy(desc(transactions.date));

    if (filters.limit) {
      query = query.limit(filters.limit);
    }

    if (filters.offset) {
      query = query.offset(filters.offset);
    }

    const result = await query;

    return result.map(r => ({
      ...r.transactions,
      user: r.users,
      statement: {
        ...r.statements,
        account: r.accounts,
      },
    }));
  }

  async getTransaction(id: string): Promise<Transaction | undefined> {
    const [transaction] = await db.select().from(transactions).where(eq(transactions.id, id));
    return transaction;
  }

  async updateTransaction(id: string, updates: any): Promise<Transaction> {
    const [updated] = await db
      .update(transactions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(transactions.id, id))
      .returning();
    return updated;
  }

  async deleteTransaction(id: string): Promise<void> {
    await db.delete(transactions).where(eq(transactions.id, id));
  }

  async getTransactionStats(householdId: string, periodMonth: string): Promise<{
    totalExpenses: number;
    totalTransactions: number;
    uncategorizedCount: number;
    feesAndInterest: number;
  }> {
    // Get household member IDs
    const householdMembersData = await db
      .select({ userId: householdMembers.userId })
      .from(householdMembers)
      .where(eq(householdMembers.householdId, householdId));
    
    const userIds = householdMembersData.map(m => m.userId);
    
    if (userIds.length === 0) {
      return { totalExpenses: 0, totalTransactions: 0, uncategorizedCount: 0, feesAndInterest: 0 };
    }

    // Get transactions for the period
    const transactionsData = await db
      .select()
      .from(transactions)
      .innerJoin(statements, eq(transactions.statementId, statements.id))
      .where(
        and(
          inArray(transactions.userId, userIds),
          eq(statements.periodMonth, periodMonth)
        )
      );

    const totalExpenses = transactionsData.reduce((sum, t) => sum + parseFloat(t.transactions.amountCLP || '0'), 0);
    const totalTransactions = transactionsData.length;
    const uncategorizedCount = transactionsData.filter(t => !t.transactions.categoryL1).length;
    const feesAndInterest = transactionsData
      .filter(t => t.transactions.categoryL1 === 'impuestos_intereses_comisiones')
      .reduce((sum, t) => sum + parseFloat(t.transactions.amountCLP || '0'), 0);

    return {
      totalExpenses,
      totalTransactions,
      uncategorizedCount,
      feesAndInterest,
    };
  }

  // Merchant dictionary operations
  async createMerchantRule(rule: InsertMerchantDictionary): Promise<MerchantDictionary> {
    const [newRule] = await db.insert(merchantsDictionary).values(rule).returning();
    return newRule;
  }

  async searchMerchantRule(merchantName: string): Promise<MerchantDictionary | undefined> {
    const [rule] = await db
      .select()
      .from(merchantsDictionary)
      .where(sql`${merchantName} ILIKE '%' || ${merchantsDictionary.pattern} || '%'`)
      .limit(1);
    return rule;
  }
}

export const storage = new DatabaseStorage();
