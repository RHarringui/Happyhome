import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { transactionClassifier } from "./ai/transaction-classifier";
import { merchantLearningService } from "./ai/merchant-learning";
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

  // Join household with invite code
  app.post('/api/households/join', isAuthenticated, async (req: any, res) => {
    try {
      const { inviteCode } = z.object({
        inviteCode: z.string().min(1).max(8),
      }).parse(req.body);

      const userId = req.user.claims.sub;
      
      // Find household by invite code
      const household = await storage.getHouseholdByInviteCode(inviteCode);
      if (!household) {
        res.status(404).json({ message: "Código de invitación no válido" });
        return;
      }

      // Check if user is already a member
      const existingMembership = await storage.getHousehold(household.id);
      const isAlreadyMember = existingMembership?.members.some(m => m.userId === userId);
      
      if (isAlreadyMember) {
        res.status(400).json({ message: "Ya eres miembro de este hogar" });
        return;
      }

      // Join the household
      await storage.joinHousehold(household.id, userId);

      // Return the household details
      const updatedHousehold = await storage.getHousehold(household.id);
      res.json(updatedHousehold);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ message: 'Código de invitación requerido', errors: error.errors });
        return;
      }
      console.error("Error joining household:", error);
      res.status(500).json({ message: "Error al unirse al hogar" });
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
      const accountData = {
        ...req.body,
        userId,
      };
      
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

      // Process the uploaded file and extract transactions
      try {
        const { fileProcessor } = await import('./file-processor');
        await fileProcessor.processStatement(req.file.path, accountId, statement.id);
        res.json({ message: "File processed successfully", statement });
      } catch (processingError) {
        console.error("Error processing file:", processingError);
        res.json({ 
          message: "File uploaded but processing failed", 
          statement,
          warning: "File processing encountered errors"
        });
      }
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
        merchantNormalized: z.string().optional(),
        descriptionRich: z.string().optional(),
        categoryL1: z.enum([
          "alimentacion", "transporte", "salud", "vivienda_servicios", 
          "ocio", "compras_retail", "viajes", "impuestos_intereses_comisiones", 
          "donaciones", "no_gasto"
        ]).optional(),
        categoryL2: z.string().optional(),
        amountCLP: z.string().optional(),
        notes: z.string().optional(),
        userCorrected: z.boolean().optional(),
      }).parse(req.body);

      // If user is making corrections, learn from them
      if (updates.merchantNormalized || updates.categoryL1) {
        const existingTransaction = await storage.getTransaction(req.params.id);
        if (existingTransaction) {
          await merchantLearningService.learnFromUserCorrection(
            existingTransaction.merchantRaw,
            updates.merchantNormalized || existingTransaction.merchantNormalized || existingTransaction.merchantRaw,
            updates.descriptionRich || existingTransaction.descriptionRich || '',
            updates.categoryL1 || existingTransaction.categoryL1 || '',
            updates.categoryL2 || existingTransaction.categoryL2 || '',
            Number(existingTransaction.amountCLP) || 0
          );
          
          // Mark as user corrected
          updates.userCorrected = true;
        }
      }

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

  // AI Classification routes
  app.post('/api/ai/classify-transaction', isAuthenticated, async (req: any, res) => {
    try {
      const { merchantRaw, amount, date, statementType } = req.body;
      
      const classification = await transactionClassifier.classifyTransaction(
        merchantRaw,
        amount,
        date,
        statementType
      );
      
      res.json(classification);
    } catch (error) {
      console.error("Error classifying transaction:", error);
      res.status(500).json({ message: "Failed to classify transaction" });
    }
  });

  app.post('/api/ai/classify-batch', isAuthenticated, async (req: any, res) => {
    try {
      const { transactions } = req.body;
      
      const classifications = await transactionClassifier.batchClassifyTransactions(transactions);
      
      res.json(classifications);
    } catch (error) {
      console.error("Error in batch classification:", error);
      res.status(500).json({ message: "Failed to classify transactions" });
    }
  });

  app.post('/api/ai/learn-correction', isAuthenticated, async (req: any, res) => {
    try {
      const { 
        merchantRaw, 
        merchantNormalized, 
        description, 
        categoryL1, 
        categoryL2, 
        amount 
      } = req.body;
      
      await merchantLearningService.learnFromUserCorrection(
        merchantRaw,
        merchantNormalized,
        description,
        categoryL1,
        categoryL2,
        amount
      );
      
      res.json({ message: "Learning saved successfully" });
    } catch (error) {
      console.error("Error saving learning:", error);
      res.status(500).json({ message: "Failed to save learning" });
    }
  });

  app.get('/api/ai/learning-stats', isAuthenticated, async (req: any, res) => {
    try {
      const stats = await merchantLearningService.getLearningStats();
      res.json(stats);
    } catch (error) {
      console.error("Error getting learning stats:", error);
      res.status(500).json({ message: "Failed to get learning stats" });
    }
  });

  // File management routes
  app.get('/api/statements', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const householdId = req.query.householdId as string;

      if (householdId) {
        // Get statements for all accounts in the household
        const userAccounts = await storage.getUserAccounts(userId);
        const statementsWithDetails = [];

        for (const account of userAccounts) {
          const accountStatements = await storage.getStatements(account.id);
          for (const statement of accountStatements) {
            const transactionCount = await storage.getTransactionCount(statement.id);
            statementsWithDetails.push({
              ...statement,
              account,
              transactionCount
            });
          }
        }

        res.json(statementsWithDetails);
      } else {
        res.json([]);
      }
    } catch (error) {
      console.error("Error fetching statements:", error);
      res.status(500).json({ message: "Failed to fetch statements" });
    }
  });

  app.delete('/api/statements/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const statementId = req.params.id;

      // Verify statement belongs to user's account
      const statement = await storage.getStatement(statementId);
      if (!statement) {
        return res.status(404).json({ message: "Statement not found" });
      }

      const account = await storage.getAccount(statement.accountId);
      if (!account || account.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      // Delete the original file if it exists
      const fs = await import('fs');
      if (statement.filePath && fs.existsSync(statement.filePath)) {
        try {
          fs.unlinkSync(statement.filePath);
        } catch (error) {
          console.warn(`Failed to delete file: ${statement.filePath}`, error);
        }
      }

      // Delete all transactions for this statement first
      await storage.deleteTransactionsByStatement(statementId);
      
      // Then delete the statement
      await storage.deleteStatement(statementId);
      
      res.json({ message: "Statement and transactions deleted successfully" });
    } catch (error) {
      console.error("Error deleting statement:", error);
      res.status(500).json({ message: "Failed to delete statement" });
    }
  });

  // Test manual processing
  app.post('/api/statements/test-process', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const fs = await import('fs');
      
      // Get all statements for this user
      const userAccounts = await storage.getUserAccounts(userId);
      const allStatements = [];
      for (const account of userAccounts) {
        const accountStatements = await storage.getStatements(account.id);
        allStatements.push(...accountStatements);
      }
      
      if (allStatements.length === 0) {
        return res.json({ message: 'No statements found to process', results: [] });
      }
      
      const results = [];
      const { fileProcessor } = await import('./file-processor');
      
      for (const statement of allStatements) {
        try {
          // Check if file exists at the recorded path
          let filePath = statement.filePath;
          
          if (filePath && fs.existsSync(filePath)) {
            console.log(`Processing statement ${statement.id} from ${filePath}`);
            await fileProcessor.processStatement(filePath, statement.accountId, statement.id);
            results.push({ 
              statementId: statement.id, 
              fileName: statement.fileName,
              status: 'success' 
            });
          } else {
            // Try to find file in uploads directory by various naming patterns
            const uploadFiles = fs.readdirSync('uploads/');
            let foundFile = null;
            
            // Try different patterns
            for (const file of uploadFiles) {
              if (file.includes(statement.id) || 
                  file === statement.fileName ||
                  (statement.fileName && file.includes(statement.fileName.replace('.pdf', '')))) {
                foundFile = `uploads/${file}`;
                break;
              }
            }
            
            if (foundFile && fs.existsSync(foundFile)) {
              console.log(`Processing statement ${statement.id} from fallback file ${foundFile}`);
              await fileProcessor.processStatement(foundFile, statement.accountId, statement.id);
              results.push({ 
                statementId: statement.id, 
                fileName: statement.fileName,
                status: 'success (fallback path)' 
              });
            } else {
              results.push({ 
                statementId: statement.id, 
                fileName: statement.fileName,
                status: 'file not found',
                searchedPath: filePath || 'not specified'
              });
            }
          }
        } catch (error: any) {
          console.error(`Error processing ${statement.id}:`, error);
          results.push({ 
            statementId: statement.id, 
            fileName: statement.fileName,
            status: 'error', 
            error: error.message 
          });
        }
      }
      
      res.json({ 
        message: `Processing completed for ${allStatements.length} statements`, 
        results,
        totalStatements: allStatements.length,
        successCount: results.filter(r => r.status.includes('success')).length
      });
    } catch (error) {
      console.error("Error in test processing:", error);
      res.status(500).json({ message: "Failed test processing" });
    }
  });

  // Reprocess pending statements
  app.post('/api/statements/reprocess-pending', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      
      // Get all pending statements for this user
      const pendingStatements = await storage.getPendingStatements(userId);
      
      if (pendingStatements.length === 0) {
        return res.json({ message: "No pending statements to process", processed: 0 });
      }

      let processedCount = 0;
      const errors: string[] = [];

      for (const statement of pendingStatements) {
        try {
          // Find the original uploaded file
          const fs = await import('fs');
          let uploadPath: string | undefined;
          
          // First try to find by statement ID (exact match)
          const idFiles = fs.readdirSync('uploads/').filter((f: string) => f.startsWith(statement.id));
          if (idFiles.length > 0) {
            uploadPath = `uploads/${idFiles[0]}`;
          } else {
            // Find by upload time match (within 5 minutes)
            const statementTime = statement.uploadedAt ? new Date(statement.uploadedAt).getTime() : Date.now();
            const allFiles = fs.readdirSync('uploads/').map(f => `uploads/${f}`);
            
            uploadPath = allFiles.find((f: string) => {
              try {
                const fileTime = fs.statSync(f).birthtime.getTime();
                const timeDiff = Math.abs(fileTime - statementTime);
                console.log(`File ${f}: uploaded ${new Date(fileTime).toISOString()}, statement ${new Date(statementTime).toISOString()}, diff: ${timeDiff}ms`);
                return timeDiff < 300000; // Within 5 minutes
              } catch (e) {
                return false;
              }
            });
          }
          
          if (uploadPath) {
            console.log(`Processing statement ${statement.id} from file ${uploadPath}`);
            const { fileProcessor } = await import('./file-processor');
            await fileProcessor.processStatement(uploadPath, statement.accountId, statement.id);
            processedCount++;
          } else {
            errors.push(`File not found for statement ${statement.id}: ${statement.fileName}`);
          }
        } catch (error: any) {
          console.error(`Error processing statement ${statement.id}:`, error);
          errors.push(`${statement.fileName}: ${error.message}`);
        }
      }

      res.json({ 
        message: `Processed ${processedCount} statements`, 
        processed: processedCount,
        errors: errors.length > 0 ? errors : undefined
      });
    } catch (error) {
      console.error("Error reprocessing statements:", error);
      res.status(500).json({ message: "Failed to reprocess statements" });
    }
  });

  // Download statement file route
  app.get('/api/statements/:id/download', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const statementId = req.params.id;

      // Verify statement belongs to user's account
      const statement = await storage.getStatement(statementId);
      if (!statement) {
        return res.status(404).json({ message: "Statement not found" });
      }

      const account = await storage.getAccount(statement.accountId);
      if (!account || account.userId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      // Check if file exists
      const fs = await import('fs');
      if (!statement.filePath || !fs.existsSync(statement.filePath)) {
        return res.status(404).json({ message: "File not found" });
      }

      // Set appropriate headers for file download
      const fileName = statement.fileName;
      const mimeType = statement.fileType === 'pdf' ? 'application/pdf' : 'text/csv';
      
      res.setHeader('Content-Type', mimeType);
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      
      // Send the file
      const path = await import('path');
      res.sendFile(path.resolve(statement.filePath));
    } catch (error) {
      console.error("Error downloading statement:", error);
      res.status(500).json({ message: "Failed to download statement" });
    }
  });

  // Excel export route
  app.post('/api/reports/excel', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const filters = req.body;
      
      const { excelGenerator } = await import('./excel-generator');
      const buffer = await excelGenerator.generateReport(filters, userId);
      
      const filename = `reporte-financiero-${new Date().toISOString().split('T')[0]}.xlsx`;
      
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(buffer);
    } catch (error) {
      console.error("Error generating Excel report:", error);
      res.status(500).json({ message: "Failed to generate Excel report" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
