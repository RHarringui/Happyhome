import fs from 'fs';
import path from 'path';
import { storage } from './storage';
import { TransactionClassifier } from './ai/transaction-classifier';
import type { InsertTransaction } from '@shared/schema';

interface ParsedTransaction {
  date: Date;
  description: string;
  amount: number;
  type: 'debit' | 'credit';
  rawData?: string;
}

export class FileProcessor {
  private classifier: TransactionClassifier;

  constructor() {
    this.classifier = new TransactionClassifier();
  }

  async processStatement(filePath: string, accountId: string, statementId: string): Promise<void> {
    try {
      const fileExtension = path.extname(filePath).toLowerCase();
      let transactions: ParsedTransaction[] = [];

      if (fileExtension === '.pdf') {
        transactions = await this.processPDF(filePath);
      } else if (fileExtension === '.csv') {
        transactions = await this.processCSV(filePath);
      } else {
        throw new Error(`Unsupported file type: ${fileExtension}`);
      }

      console.log(`Extracted ${transactions.length} transactions from ${filePath}`);

      // Get account info for userId
      const account = await storage.getAccount(accountId);
      if (!account) {
        throw new Error(`Account not found: ${accountId}`);
      }

      // Process each transaction with AI classification
      for (const transaction of transactions) {
        const classification = await this.classifier.classifyTransaction(
          transaction.description,
          transaction.amount,
          new Date(transaction.date),
          account.type
        );

        const transactionData: InsertTransaction = {
          statementId,
          date: transaction.date,
          description: transaction.description,
          normalizedDescription: classification.description,
          amount: transaction.amount,
          type: transaction.type,
          categoryL1: classification.categoryL1 as any,
          categoryL2: classification.categoryL2,
          userId: account.userId,
          rawData: transaction.rawData
        };

        await storage.createTransaction(transactionData);
      }

      console.log(`Successfully processed and stored ${transactions.length} transactions`);

      // Clean up the uploaded file
      try {
        fs.unlinkSync(filePath);
      } catch (error) {
        console.warn(`Failed to delete uploaded file: ${filePath}`, error);
      }

    } catch (error) {
      console.error('Error processing statement:', error);
      throw error;
    }
  }

  private async processPDF(filePath: string): Promise<ParsedTransaction[]> {
    // For now, return mock data for PDF processing
    // In production, you would use a PDF parsing library like pdf-parse
    console.log(`Processing PDF: ${filePath}`);
    
    // Mock PDF transaction extraction
    return [
      {
        date: new Date('2024-01-15'),
        description: 'COMPRA SUPERMERCADO XYZ',
        amount: -45990,
        type: 'debit',
        rawData: 'PDF line: 15/01/2024 COMPRA SUPERMERCADO XYZ -$45.990'
      },
      {
        date: new Date('2024-01-16'),
        description: 'PAGO SERVICIOS ABC',
        amount: -25000,
        type: 'debit',
        rawData: 'PDF line: 16/01/2024 PAGO SERVICIOS ABC -$25.000'
      }
    ];
  }

  private async processCSV(filePath: string): Promise<ParsedTransaction[]> {
    try {
      const csvContent = fs.readFileSync(filePath, 'utf-8');
      const lines = csvContent.split('\n').filter(line => line.trim());
      
      // Skip header row
      const dataLines = lines.slice(1);
      const transactions: ParsedTransaction[] = [];

      for (const line of dataLines) {
        const columns = line.split(',').map(col => col.trim().replace(/"/g, ''));
        
        if (columns.length >= 4) {
          // Assuming CSV format: Date, Description, Amount, Type
          const [dateStr, description, amountStr, typeStr] = columns;
          
          try {
            const date = new Date(dateStr);
            const amount = parseFloat(amountStr.replace(/[^\d.-]/g, ''));
            const type = typeStr.toLowerCase().includes('debito') || amount < 0 ? 'debit' : 'credit';

            transactions.push({
              date,
              description: description.trim(),
              amount: Math.round(amount), // Convert to cents
              type,
              rawData: line
            });
          } catch (error) {
            console.warn(`Failed to parse CSV line: ${line}`, error);
          }
        }
      }

      return transactions;
    } catch (error) {
      console.error('Error processing CSV:', error);
      throw error;
    }
  }
}

export const fileProcessor = new FileProcessor();