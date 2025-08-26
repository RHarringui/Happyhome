import fs from 'fs';
import path from 'path';
import pdf from 'pdf-parse';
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
      // Get the statement info to determine file type
      const statement = await storage.getStatement(statementId);
      if (!statement) {
        throw new Error(`Statement not found: ${statementId}`);
      }

      const fileType = statement.fileType.toLowerCase();
      let transactions: ParsedTransaction[] = [];

      if (fileType === 'pdf') {
        transactions = await this.processPDF(filePath);
      } else if (fileType === 'csv') {
        transactions = await this.processCSV(filePath);
      } else {
        throw new Error(`Unsupported file type: ${fileType}`);
      }

      console.log(`Extracted ${transactions.length} transactions from ${filePath}`);

      // Get account info for userId
      const account = await storage.getAccount(accountId);
      if (!account) {
        throw new Error(`Account not found: ${accountId}`);
      }

      // Process each transaction with AI classification
      for (const transaction of transactions) {
        let classification;
        try {
          classification = await this.classifier.classifyTransaction(
            transaction.description,
            transaction.amount,
            transaction.date.toISOString(),
            account.type
          );
        } catch (aiError: any) {
          console.warn('AI classification failed, using fallback:', aiError?.message || 'Unknown error');
          // Fallback classification when AI fails
          classification = {
            merchantNormalized: transaction.description,
            description: transaction.description,
            categoryL1: 'compras_retail', // default category
            categoryL2: 'sin_clasificar',
            confidence: 0.5
          };
        }

        const transactionData: InsertTransaction = {
          statementId,
          date: transaction.date,
          merchantRaw: transaction.description,
          merchantNormalized: classification.merchantNormalized,
          descriptionRich: classification.description,
          amountCLP: transaction.amount.toString(),
          categoryL1: classification.categoryL1 as any,
          categoryL2: classification.categoryL2,
          userId: account.userId,
          aiConfidence: (classification.confidence || 0.5).toFixed(2),
          aiProcessed: true
        };

        await storage.createTransaction(transactionData);
      }
      
      // Calculate and log total processed amount for verification
      const totalAmount = transactions.reduce((sum, t) => sum + t.amount, 0);
      console.log(`Total amount processed: ${totalAmount} CLP (${transactions.length} transactions)`);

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
    try {
      console.log(`Processing PDF: ${filePath}`);
      
      const dataBuffer = fs.readFileSync(filePath);
      const pdfData = await pdf(dataBuffer);
      const text = pdfData.text;
      
      console.log('PDF text extracted, length:', text.length);
      
      return this.parseTransactionsFromText(text);
    } catch (error: any) {
      console.error('Error processing PDF:', error);
      throw new Error(`Failed to process PDF: ${error?.message || 'Unknown error'}`);
    }
  }

  private parseTransactionsFromText(text: string): ParsedTransaction[] {
    const transactions: ParsedTransaction[] = [];
    const lines = text.split('\n').map(line => line.trim()).filter(line => line.length > 0);
    
    // Common patterns for Chilean bank statements
    const datePatterns = [
      /\b(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})\b/g, // DD/MM/YYYY or DD-MM-YYYY
      /\b(\d{2,4})[\/\-](\d{1,2})[\/\-](\d{1,2})\b/g, // YYYY/MM/DD or YYYY-MM-DD
    ];
    
    // Amount patterns (Chilean peso format)
    const amountPatterns = [
      /([\+\-]?)\$?([\d\.]+(?:,\d{2})?)/g, // $1.234.567,89 or 1.234.567,89
      /([\+\-]?)([\d,]+(?:\.\d{2})?)/g,    // 1,234,567.89
    ];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Skip headers and footers
      if (this.isHeaderOrFooter(line)) {
        continue;
      }
      
      const transaction = this.parseTransactionLine(line);
      if (transaction) {
        transactions.push(transaction);
      } else {
        // Try multi-line transaction (some banks split transactions across lines)
        const multiLineTransaction = this.parseMultiLineTransaction(lines, i);
        if (multiLineTransaction) {
          transactions.push(multiLineTransaction);
          // Skip the lines we've already processed
          i += multiLineTransaction.linesConsumed - 1;
        }
      }
    }
    
    console.log(`Parsed ${transactions.length} transactions from PDF text`);
    return transactions;
  }
  
  private parseTransactionLine(line: string): ParsedTransaction | null {
    try {
      // Try different line formats common in Chilean banks
      
      // Format 1: Date Description Amount
      let match = line.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\s+(.+?)\s+([\+\-]?\$?[\d\.\,]+)$/i);
      if (match) {
        const [, dateStr, description, amountStr] = match;
        const date = this.parseDate(dateStr);
        const amount = this.parseAmount(amountStr);
        
        if (date && amount !== null) {
          return {
            date,
            description: description.trim(),
            amount,
            type: amount < 0 ? 'debit' : 'credit',
            rawData: line
          };
        }
      }
      
      // Format 2: Date Type Description Amount
      match = line.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})\s+(\w+)\s+(.+?)\s+([\+\-]?\$?[\d\.\,]+)$/i);
      if (match) {
        const [, dateStr, type, description, amountStr] = match;
        const date = this.parseDate(dateStr);
        const amount = this.parseAmount(amountStr);
        
        if (date && amount !== null) {
          return {
            date,
            description: `${type} ${description}`.trim(),
            amount,
            type: amount < 0 ? 'debit' : 'credit',
            rawData: line
          };
        }
      }
      
      // Format 3: More flexible pattern for various formats
      const dateMatch = line.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/);
      const amountMatch = line.match(/([\+\-]?\$?[\d\.\,]+)(?:\s|$)/);
      
      if (dateMatch && amountMatch) {
        const date = this.parseDate(dateMatch[1]);
        const amount = this.parseAmount(amountMatch[1]);
        
        if (date && amount !== null) {
          // Extract description (everything between date and amount)
          let description = line
            .replace(dateMatch[0], '')
            .replace(amountMatch[0], '')
            .trim();
          
          if (description.length > 0) {
            return {
              date,
              description,
              amount,
              type: amount < 0 ? 'debit' : 'credit',
              rawData: line
            };
          }
        }
      }
      
      return null;
    } catch (error) {
      console.warn(`Failed to parse transaction line: ${line}`, error);
      return null;
    }
  }
  
  private parseMultiLineTransaction(lines: string[], startIndex: number): (ParsedTransaction & { linesConsumed: number }) | null {
    // Look for transactions that span multiple lines
    const currentLine = lines[startIndex];
    const nextLine = lines[startIndex + 1];
    
    if (!nextLine) return null;
    
    const combinedLine = `${currentLine} ${nextLine}`;
    const transaction = this.parseTransactionLine(combinedLine);
    
    if (transaction) {
      return {
        ...transaction,
        linesConsumed: 2,
        rawData: combinedLine
      };
    }
    
    return null;
  }
  
  private parseDate(dateStr: string): Date | null {
    try {
      // Handle different date formats
      const cleanDateStr = dateStr.trim();
      
      // DD/MM/YYYY or DD-MM-YYYY
      let match = cleanDateStr.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
      if (match) {
        let [, day, month, year] = match;
        if (year.length === 2) {
          year = '20' + year; // Assume 20xx for 2-digit years
        }
        const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        if (!isNaN(date.getTime())) {
          return date;
        }
      }
      
      // YYYY/MM/DD or YYYY-MM-DD
      match = cleanDateStr.match(/(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
      if (match) {
        const [, year, month, day] = match;
        const date = new Date(parseInt(year), parseInt(month) - 1, parseInt(day));
        if (!isNaN(date.getTime())) {
          return date;
        }
      }
      
      return null;
    } catch (error) {
      console.warn(`Failed to parse date: ${dateStr}`, error);
      return null;
    }
  }
  
  private parseAmount(amountStr: string): number | null {
    try {
      // Clean the amount string
      let cleanAmount = amountStr.trim();
      
      // Remove currency symbols
      cleanAmount = cleanAmount.replace(/[\$CLP]/g, '');
      
      // Determine if it's negative
      const isNegative = cleanAmount.includes('-') || cleanAmount.startsWith('(');
      
      // Remove sign indicators
      cleanAmount = cleanAmount.replace(/[\+\-\(\)]/g, '');
      
      // Handle Chilean format: 1.234.567,89
      if (cleanAmount.includes(',') && cleanAmount.lastIndexOf(',') > cleanAmount.lastIndexOf('.')) {
        // Replace dots (thousands separator) and comma (decimal separator)
        cleanAmount = cleanAmount.replace(/\./g, '').replace(',', '.');
      } else {
        // Handle US format: 1,234,567.89 or simple: 1234567
        cleanAmount = cleanAmount.replace(/,/g, '');
      }
      
      const amount = parseFloat(cleanAmount);
      
      if (isNaN(amount)) {
        return null;
      }
      
      // Convert to integer (cents) and apply sign
      return Math.round(amount * (isNegative ? -1 : 1));
    } catch (error) {
      console.warn(`Failed to parse amount: ${amountStr}`, error);
      return null;
    }
  }
  
  private isHeaderOrFooter(line: string): boolean {
    const lowerLine = line.toLowerCase();
    
    // Common header/footer patterns in Chilean bank statements
    const patterns = [
      /banco.*chile/i,
      /santander/i,
      /bci/i,
      /estado.*cuenta/i,
      /período/i,
      /página/i,
      /page/i,
      /total.*período/i,
      /saldo.*anterior/i,
      /saldo.*actual/i,
      /fecha.*emisi/i,
      /rut/i,
      /cliente/i,
      /^\s*\d+\s*$/, // Page numbers
      /www\./i,
      /contacto/i,
      /servicio.*cliente/i
    ];
    
    return patterns.some(pattern => pattern.test(line));
  }

  private async processCSV(filePath: string): Promise<ParsedTransaction[]> {
    try {
      const csvContent = fs.readFileSync(filePath, 'utf-8');
      const lines = csvContent.split('\n').filter(line => line.trim());
      
      if (lines.length === 0) {
        console.log('CSV file is empty');
        return [];
      }
      
      // Auto-detect CSV format by examining headers
      const header = lines[0].toLowerCase();
      const transactions: ParsedTransaction[] = [];
      
      // Skip header row
      const dataLines = lines.slice(1);
      
      for (const line of dataLines) {
        if (!line.trim()) continue;
        
        const transaction = this.parseCSVLine(line, header);
        if (transaction) {
          transactions.push(transaction);
        }
      }
      
      console.log(`Parsed ${transactions.length} transactions from CSV`);
      return transactions;
    } catch (error) {
      console.error('Error processing CSV:', error);
      throw error;
    }
  }
  
  private parseCSVLine(line: string, header: string): ParsedTransaction | null {
    try {
      // Handle both comma and semicolon separated values
      const separator = line.includes(';') ? ';' : ',';
      const columns = this.parseCSVColumns(line, separator);
      
      if (columns.length < 3) {
        console.warn(`Insufficient columns in CSV line: ${line}`);
        return null;
      }
      
      // Try to auto-detect column positions based on content
      let dateIndex = -1;
      let descriptionIndex = -1;
      let amountIndex = -1;
      
      // Find date column (look for date-like patterns)
      for (let i = 0; i < columns.length; i++) {
        if (this.parseDate(columns[i])) {
          dateIndex = i;
          break;
        }
      }
      
      // Find amount column (look for number-like patterns)
      for (let i = columns.length - 1; i >= 0; i--) {
        if (this.parseAmount(columns[i]) !== null) {
          amountIndex = i;
          break;
        }
      }
      
      // Description is typically the longest text column
      let maxLength = 0;
      for (let i = 0; i < columns.length; i++) {
        if (i !== dateIndex && i !== amountIndex && columns[i].length > maxLength) {
          maxLength = columns[i].length;
          descriptionIndex = i;
        }
      }
      
      // Fallback to positional detection if auto-detection fails
      if (dateIndex === -1 || amountIndex === -1 || descriptionIndex === -1) {
        // Common formats:
        // Date, Description, Amount
        // Date, Description, Amount, Type
        // Date, Type, Description, Amount
        if (columns.length >= 3) {
          dateIndex = 0;
          descriptionIndex = columns.length === 3 ? 1 : (columns.length === 4 ? 1 : 2);
          amountIndex = columns.length === 3 ? 2 : (columns.length === 4 ? 2 : 3);
        }
      }
      
      if (dateIndex >= 0 && descriptionIndex >= 0 && amountIndex >= 0) {
        const date = this.parseDate(columns[dateIndex]);
        const description = columns[descriptionIndex]?.trim() || 'Transacción sin descripción';
        const amount = this.parseAmount(columns[amountIndex]);
        
        if (date && amount !== null) {
          return {
            date,
            description,
            amount,
            type: amount < 0 ? 'debit' : 'credit',
            rawData: line
          };
        }
      }
      
      console.warn(`Could not parse CSV line: ${line}`);
      return null;
    } catch (error) {
      console.warn(`Failed to parse CSV line: ${line}`, error);
      return null;
    }
  }
  
  private parseCSVColumns(line: string, separator: string): string[] {
    const columns: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === separator && !inQuotes) {
        columns.push(current.trim().replace(/^"|"$/g, ''));
        current = '';
      } else {
        current += char;
      }
    }
    
    // Add the last column
    columns.push(current.trim().replace(/^"|"$/g, ''));
    
    return columns;
  }
}

export const fileProcessor = new FileProcessor();