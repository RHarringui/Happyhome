import * as XLSX from 'xlsx';
import { storage } from './storage';
import { TransactionClassifier } from './ai/transaction-classifier';
import type { Transaction, Account } from '@shared/schema';

interface ExcelReportFilters {
  startDate: string;
  endDate: string;
  selectedAccounts: string[];
  groupBy: "month" | "account" | "category";
  includeAIAnalysis: boolean;
}

interface AIAnalysis {
  spendingPatterns: string[];
  recommendations: string[];
  categoryInsights: { category: string; insight: string }[];
  monthlyTrends: { month: string; trend: string }[];
}

export class ExcelGenerator {
  private classifier: TransactionClassifier;

  constructor() {
    this.classifier = new TransactionClassifier();
  }

  async generateReport(filters: ExcelReportFilters, userId: string): Promise<Buffer> {
    try {
      // Fetch transactions within date range
      const startPeriod = filters.startDate.replace('-', '');
      const endPeriod = filters.endDate.replace('-', '');
      
      const transactions = await storage.getTransactions({
        userId,
        periodStart: startPeriod,
        periodEnd: endPeriod,
        accountIds: filters.selectedAccounts,
        limit: 10000
      });

      // Fetch account details
      const accounts = await Promise.all(
        filters.selectedAccounts.map(id => storage.getAccount(id))
      );
      const accountMap = new Map(accounts.filter(Boolean).map(acc => [acc!.id, acc!]));

      // Create workbook
      const workbook = XLSX.utils.book_new();

      // Create main transactions sheet
      this.addTransactionsSheet(workbook, transactions, accountMap);

      // Create summary sheet grouped by selection
      this.addSummarySheet(workbook, transactions, accountMap, filters.groupBy);

      // Add AI analysis if requested
      if (filters.includeAIAnalysis) {
        const aiAnalysis = await this.generateAIAnalysis(transactions);
        this.addAIAnalysisSheet(workbook, aiAnalysis);
      }

      // Add accounts sheet
      this.addAccountsSheet(workbook, Array.from(accountMap.values()));

      // Generate buffer
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      return buffer;

    } catch (error) {
      console.error('Error generating Excel report:', error);
      throw error;
    }
  }

  private addTransactionsSheet(workbook: XLSX.WorkBook, transactions: Transaction[], accountMap: Map<string, Account>) {
    const data = transactions.map(t => ({
      'Fecha': t.date.toLocaleDateString('es-CL'),
      'Descripción': t.description,
      'Descripción Normalizada': t.normalizedDescription || '',
      'Monto': t.amount,
      'Tipo': t.type === 'debit' ? 'Débito' : 'Crédito',
      'Categoría L1': t.categoryL1 || '',
      'Categoría L2': t.categoryL2 || '',
      'Cuenta': accountMap.get(t.statementId)?.accountName || 'N/A',
      'Banco': accountMap.get(t.statementId)?.bank || 'N/A'
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    
    // Auto-size columns
    const cols = Object.keys(data[0] || {}).map(() => ({ wch: 20 }));
    worksheet['!cols'] = cols;

    XLSX.utils.book_append_sheet(workbook, worksheet, 'Transacciones');
  }

  private addSummarySheet(workbook: XLSX.WorkBook, transactions: Transaction[], accountMap: Map<string, Account>, groupBy: string) {
    let summaryData: any[] = [];

    if (groupBy === 'month') {
      const monthlyData = new Map<string, { debits: number; credits: number; count: number }>();
      
      transactions.forEach(t => {
        const month = t.date.toISOString().substring(0, 7);
        const current = monthlyData.get(month) || { debits: 0, credits: 0, count: 0 };
        
        if (t.type === 'debit') {
          current.debits += Math.abs(t.amount);
        } else {
          current.credits += t.amount;
        }
        current.count++;
        
        monthlyData.set(month, current);
      });

      summaryData = Array.from(monthlyData.entries()).map(([month, data]) => ({
        'Mes': month,
        'Total Débitos': data.debits,
        'Total Créditos': data.credits,
        'Balance': data.credits - data.debits,
        'Cantidad Transacciones': data.count
      }));

    } else if (groupBy === 'category') {
      const categoryData = new Map<string, { amount: number; count: number }>();
      
      transactions.forEach(t => {
        const category = t.categoryL1 || 'Sin Categoría';
        const current = categoryData.get(category) || { amount: 0, count: 0 };
        current.amount += Math.abs(t.amount);
        current.count++;
        categoryData.set(category, current);
      });

      summaryData = Array.from(categoryData.entries()).map(([category, data]) => ({
        'Categoría': category,
        'Total Gastado': data.amount,
        'Cantidad Transacciones': data.count,
        'Promedio por Transacción': Math.round(data.amount / data.count)
      }));

    } else if (groupBy === 'account') {
      const accountData = new Map<string, { debits: number; credits: number; count: number }>();
      
      transactions.forEach(t => {
        const account = accountMap.get(t.statementId);
        const accountName = account?.accountName || 'Cuenta Desconocida';
        const current = accountData.get(accountName) || { debits: 0, credits: 0, count: 0 };
        
        if (t.type === 'debit') {
          current.debits += Math.abs(t.amount);
        } else {
          current.credits += t.amount;
        }
        current.count++;
        
        accountData.set(accountName, current);
      });

      summaryData = Array.from(accountData.entries()).map(([account, data]) => ({
        'Cuenta': account,
        'Total Débitos': data.debits,
        'Total Créditos': data.credits,
        'Balance': data.credits - data.debits,
        'Cantidad Transacciones': data.count
      }));
    }

    const worksheet = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Resumen');
  }

  private async generateAIAnalysis(transactions: Transaction[]): Promise<AIAnalysis> {
    // Generate AI insights about spending patterns
    const totalSpent = transactions
      .filter(t => t.type === 'debit')
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);

    const categorySpending = new Map<string, number>();
    transactions.filter(t => t.type === 'debit').forEach(t => {
      const category = t.categoryL1 || 'sin_categoria';
      categorySpending.set(category, (categorySpending.get(category) || 0) + Math.abs(t.amount));
    });

    const topCategories = Array.from(categorySpending.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    return {
      spendingPatterns: [
        `Gasto total analizado: $${totalSpent.toLocaleString('es-CL')}`,
        `Promedio por transacción: $${Math.round(totalSpent / transactions.length).toLocaleString('es-CL')}`,
        `Categoría con mayor gasto: ${topCategories[0]?.[0] || 'N/A'} ($${topCategories[0]?.[1]?.toLocaleString('es-CL') || '0'})`
      ],
      recommendations: [
        totalSpent > 500000 ? 'Considera revisar gastos en categorías principales' : 'Patrón de gasto dentro del rango normal',
        topCategories.length > 0 ? `Oportunidad de ahorro en ${topCategories[0][0]}` : 'Continúa monitoreando tus gastos',
        'Mantén un registro regular de transacciones para mejor control'
      ],
      categoryInsights: topCategories.map(([cat, amount]) => ({
        category: cat,
        insight: `$${amount.toLocaleString('es-CL')} representa ${Math.round((amount / totalSpent) * 100)}% del gasto total`
      })),
      monthlyTrends: [
        { month: 'Actual', trend: 'Análisis basado en período seleccionado' }
      ]
    };
  }

  private addAIAnalysisSheet(workbook: XLSX.WorkBook, analysis: AIAnalysis) {
    const data = [
      { Tipo: 'PATRONES DE GASTO', Descripción: '' },
      ...analysis.spendingPatterns.map(pattern => ({ Tipo: 'Patrón', Descripción: pattern })),
      { Tipo: '', Descripción: '' },
      { Tipo: 'RECOMENDACIONES', Descripción: '' },
      ...analysis.recommendations.map(rec => ({ Tipo: 'Recomendación', Descripción: rec })),
      { Tipo: '', Descripción: '' },
      { Tipo: 'INSIGHTS POR CATEGORÍA', Descripción: '' },
      ...analysis.categoryInsights.map(insight => ({ Tipo: insight.category, Descripción: insight.insight }))
    ];

    const worksheet = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Análisis IA');
  }

  private addAccountsSheet(workbook: XLSX.WorkBook, accounts: Account[]) {
    const data = accounts.map(account => ({
      'Nombre': account.accountName || '',
      'Banco': account.bank,
      'Tipo': account.type,
      'Últimos 4': account.last4 || '',
      'Fecha Creación': account.createdAt?.toLocaleDateString('es-CL') || ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Cuentas');
  }
}

export const excelGenerator = new ExcelGenerator();