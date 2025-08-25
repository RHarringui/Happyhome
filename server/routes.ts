import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { 
  insertHouseholdSchema, 
  insertAccountSchema, 
  insertTransactionSchema,
  insertMerchantDictionarySchema
} from "@shared/schema";
import multer from "multer";
import path from "path";
import { z } from "zod";

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['.pdf', '.csv'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and CSV files are allowed'));
    }
  },
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Household routes
  app.post('/api/households', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const householdData = insertHouseholdSchema.parse({
        ...req.body,
        createdBy: userId,
      });
      
      const household = await storage.createHousehold(householdData);
      res.json(household);
    } catch (error) {
      console.error("Error creating household:", error);
      res.status(400).json({ message: "Failed to create household" });
    }
  });

  app.get('/api/households', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const households = await storage.getUserHouseholds(userId);
      res.json(households);
    } catch (error) {
      console.error("Error fetching households:", error);
      res.status(500).json({ message: "Failed to fetch households" });
    }
  });

  app.get('/api/households/:id', isAuthenticated, async (req: any, res) => {
    try {
      const household = await storage.getHousehold(req.params.id);
      if (!household) {
        return res.status(404).json({ message: "Household not found" });
      }
      res.json(household);
    } catch (error) {
      console.error("Error fetching household:", error);
      res.status(500).json({ message: "Failed to fetch household" });
    }
  });

  // Account routes
  app.post('/api/accounts', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const accountData = insertAccountSchema.parse({
        ...req.body,
        userId,
      });
      
      const account = await storage.createAccount(accountData);
      res.json(account);
    } catch (error) {
      console.error("Error creating account:", error);
      res.status(400).json({ message: "Failed to create account" });
    }
  });

  app.get('/api/accounts', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const accounts = await storage.getUserAccounts(userId);
      res.json(accounts);
    } catch (error) {
      console.error("Error fetching accounts:", error);
      res.status(500).json({ message: "Failed to fetch accounts" });
    }
  });

  // File upload route
  app.post('/api/statements/upload', isAuthenticated, upload.single('file'), async (req: any, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const { accountId, periodMonth } = req.body;
      
      if (!accountId || !periodMonth) {
        return res.status(400).json({ message: "Account ID and period month are required" });
      }

      // Verify account belongs to user
      const account = await storage.getAccount(accountId);
      if (!account || account.userId !== req.user.claims.sub) {
        return res.status(403).json({ message: "Account not found or access denied" });
      }

      const statement = await storage.createStatement({
        accountId,
        periodMonth,
        fileName: req.file.originalname,
        fileType: path.extname(req.file.originalname).toLowerCase().substring(1),
      });

      // TODO: Process the uploaded file and extract transactions
      // For now, return the statement
      res.json({ message: "File uploaded successfully", statement });
    } catch (error) {
      console.error("Error uploading file:", error);
      res.status(500).json({ message: "Failed to upload file" });
    }
  });

  // Transaction routes
  app.get('/api/transactions', isAuthenticated, async (req: any, res) => {
    try {
      const filters = {
        householdId: req.query.householdId as string,
        userId: req.query.userId as string,
        categoryL1: req.query.categoryL1 as string,
        periodMonth: req.query.periodMonth as string,
        search: req.query.search as string,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 50,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
      };

      const transactions = await storage.getTransactions(filters);
      res.json(transactions);
    } catch (error) {
      console.error("Error fetching transactions:", error);
      res.status(500).json({ message: "Failed to fetch transactions" });
    }
  });

  app.post('/api/transactions', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const transactionData = insertTransactionSchema.parse({
        ...req.body,
        userId,
      });
      
      const transaction = await storage.createTransaction(transactionData);
      res.json(transaction);
    } catch (error) {
      console.error("Error creating transaction:", error);
      res.status(400).json({ message: "Failed to create transaction" });
    }
  });

  app.put('/api/transactions/:id', isAuthenticated, async (req: any, res) => {
    try {
      const updates = z.object({
        merchantRaw: z.string().optional(),
        descriptionRich: z.string().optional(),
        categoryL1: z.enum([
          "alimentacion", "transporte", "salud", "vivienda_servicios", 
          "ocio", "compras_retail", "viajes", "impuestos_intereses_comisiones", 
          "donaciones", "no_gasto"
        ]).optional(),
        categoryL2: z.string().optional(),
        amountCLP: z.string().optional(),
        notes: z.string().optional(),
      }).parse(req.body);

      const transaction = await storage.updateTransaction(req.params.id, updates);
      res.json(transaction);
    } catch (error) {
      console.error("Error updating transaction:", error);
      res.status(400).json({ message: "Failed to update transaction" });
    }
  });

  app.delete('/api/transactions/:id', isAuthenticated, async (req: any, res) => {
    try {
      await storage.deleteTransaction(req.params.id);
      res.json({ message: "Transaction deleted successfully" });
    } catch (error) {
      console.error("Error deleting transaction:", error);
      res.status(500).json({ message: "Failed to delete transaction" });
    }
  });

  // Stats route
  app.get('/api/stats/:householdId/:periodMonth', isAuthenticated, async (req: any, res) => {
    try {
      const { householdId, periodMonth } = req.params;
      const stats = await storage.getTransactionStats(householdId, periodMonth);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ message: "Failed to fetch stats" });
    }
  });

  // Merchant dictionary routes
  app.post('/api/merchants', isAuthenticated, async (req: any, res) => {
    try {
      const merchantData = insertMerchantDictionarySchema.parse(req.body);
      const merchant = await storage.createMerchantRule(merchantData);
      res.json(merchant);
    } catch (error) {
      console.error("Error creating merchant rule:", error);
      res.status(400).json({ message: "Failed to create merchant rule" });
    }
  });

  app.get('/api/merchants/search/:name', isAuthenticated, async (req: any, res) => {
    try {
      const merchant = await storage.searchMerchantRule(req.params.name);
      res.json(merchant || null);
    } catch (error) {
      console.error("Error searching merchant:", error);
      res.status(500).json({ message: "Failed to search merchant" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
