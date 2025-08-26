import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/layout/navigation";
import PeriodSelector, { type ReportFilters } from "@/components/reports/period-selector";
import TransactionEditorModal from "@/components/modals/transaction-editor-modal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, Download, Calendar, Users, Edit } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { HouseholdWithMembers, TransactionWithDetails, Account } from "@shared/schema";

const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#f97316', '#06b6d4', '#84cc16'];

const categoryL1Labels: Record<string, string> = {
  alimentacion: "Alimentación",
  transporte: "Transporte",
  salud: "Salud",
  vivienda_servicios: "Vivienda/Servicios",
  ocio: "Ocio",
  compras_retail: "Compras/Retail",
  viajes: "Viajes",
  impuestos_intereses_comisiones: "Impuestos/Int./Com.",
  donaciones: "Donaciones",
  no_gasto: "No Gasto",
};

export default function ReportsPage() {
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>("");
  const [selectedPeriod, setSelectedPeriod] = useState<string>("2025-01");
  const [viewType, setViewType] = useState<"category" | "person" | "month">("category");
  const [currentFilters, setCurrentFilters] = useState<ReportFilters | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionWithDetails | null>(null);
  const [isTransactionEditorOpen, setIsTransactionEditorOpen] = useState(false);
  const { toast } = useToast();

  const { data: households = [] } = useQuery<HouseholdWithMembers[]>({
    queryKey: ["/api/households"],
    retry: false,
  });

  const { data: accounts = [] } = useQuery<Account[]>({
    queryKey: ["/api/accounts"],
    retry: false,
  });

  const { data: transactions = [] } = useQuery<TransactionWithDetails[]>({
    queryKey: ["/api/transactions", selectedHouseholdId, selectedPeriod],
    queryFn: async () => {
      if (!selectedHouseholdId) return [];
      
      const params = new URLSearchParams({
        householdId: selectedHouseholdId,
        periodMonth: selectedPeriod,
        limit: "1000",
      });
      
      const response = await fetch(`/api/transactions?${params}`);
      if (!response.ok) throw new Error(`${response.status}: ${response.statusText}`);
      return response.json();
    },
    enabled: !!selectedHouseholdId,
    retry: false,
  });

  const { data: stats } = useQuery<{
    totalExpenses: number;
    totalTransactions: number;
    uncategorizedCount: number;
    feesAndInterest: number;
  }>({
    queryKey: ["/api/stats", selectedHouseholdId, selectedPeriod],
    enabled: !!selectedHouseholdId,
    retry: false,
  });

  // Process data for charts
  const categoryData = Object.entries(
    transactions
      .filter(t => t.categoryL1)
      .reduce((acc, transaction) => {
        const category = categoryL1Labels[transaction.categoryL1!] || transaction.categoryL1!;
        acc[category] = (acc[category] || 0) + parseFloat(transaction.amountCLP || '0');
        return acc;
      }, {} as Record<string, number>)
  )
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const personData = Object.entries(
    transactions.reduce((acc, transaction) => {
      const person = `${transaction.user.firstName} ${transaction.user.lastName}`.trim() || transaction.user.email || 'Usuario';
      acc[person] = (acc[person] || 0) + parseFloat(transaction.amountCLP || '0');
      return acc;
    }, {} as Record<string, number>)
  )
    .map(([person, amount]) => ({ person, amount }))
    .sort((a, b) => b.amount - a.amount);

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      minimumFractionDigits: 0,
    }).format(value);
  };

  const excelExportMutation = useMutation({
    mutationFn: async (filters: ReportFilters) => {
      const response = await apiRequest("POST", "/api/reports/excel", filters);
      return response.blob();
    },
    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reporte-financiero-${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Excel exportado",
        description: "El reporte se ha descargado exitosamente",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo generar el reporte Excel",
        variant: "destructive",
      });
    }
  });

  const handleGenerateReport = (filters: ReportFilters) => {
    setCurrentFilters(filters);
    toast({
      title: "Reporte generado",
      description: "Los filtros se han aplicado correctamente",
    });
  };

  const handleExportExcel = (filters: ReportFilters) => {
    excelExportMutation.mutate(filters);
  };

  const handleExport = () => {
    // Create CSV content
    const headers = ["Fecha", "Persona", "Comercio", "Categoría L1", "Categoría L2", "Monto CLP", "Fuente"];
    const csvContent = [
      headers.join(","),
      ...transactions.map(t => [
        new Date(t.date).toLocaleDateString('es-CL'),
        `"${t.user.firstName} ${t.user.lastName}".trim()`,
        `"${t.merchantRaw}"`,
        categoryL1Labels[t.categoryL1!] || t.categoryL1 || '',
        t.categoryL2 || '',
        t.amountCLP || '0',
        t.statement.account.type
      ].join(","))
    ].join("\n");

    // Download CSV
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `reporte_${selectedPeriod}_${Date.now()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation 
        households={households}
        selectedHouseholdId={selectedHouseholdId}
        onHouseholdChange={setSelectedHouseholdId}
      />
      
      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Reportes y Analytics</h2>
              <p className="mt-2 text-gray-600">
                Analiza gastos por categoría, persona y período.
              </p>
            </div>
            <div className="flex space-x-4">
              <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
                <SelectTrigger className="w-40" data-testid="select-period">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="2024-01">Enero 2024</SelectItem>
                  <SelectItem value="2023-12">Diciembre 2023</SelectItem>
                  <SelectItem value="2023-11">Noviembre 2023</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={handleExport} data-testid="button-export">
                <Download className="h-4 w-4 mr-2" />
                Exportar CSV
              </Button>
            </div>
          </div>
        </div>

        {!selectedHouseholdId ? (
          <Card data-testid="card-no-household">
            <CardContent className="pt-6 text-center">
              <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Selecciona un Hogar</h3>
              <p className="text-gray-600">
                Selecciona un hogar desde la navegación para ver los reportes.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Period and Account Selector */}
            <PeriodSelector
              accounts={accounts}
              onGenerateReport={handleGenerateReport}
              onExportExcel={handleExportExcel}
              isLoading={excelExportMutation.isPending}
            />

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card data-testid="card-total-expenses">
                <CardContent className="pt-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <TrendingUp className="h-8 w-8 text-green-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-500">Total Gastos</p>
                      <p className="text-2xl font-bold text-gray-900" data-testid="text-total-expenses">
                        {formatCurrency(stats?.totalExpenses || 0)}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card data-testid="card-total-transactions">
                <CardContent className="pt-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <Calendar className="h-8 w-8 text-blue-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-500">Transacciones</p>
                      <p className="text-2xl font-bold text-gray-900" data-testid="text-total-transactions">
                        {stats?.totalTransactions || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card data-testid="card-avg-transaction">
                <CardContent className="pt-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <TrendingUp className="h-8 w-8 text-purple-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-500">Gasto Promedio</p>
                      <p className="text-2xl font-bold text-gray-900" data-testid="text-avg-transaction">
                        {formatCurrency(
                          stats?.totalTransactions 
                            ? (stats.totalExpenses / stats.totalTransactions) 
                            : 0
                        )}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card data-testid="card-uncategorized">
                <CardContent className="pt-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <Calendar className="h-8 w-8 text-orange-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-500">Sin Categorizar</p>
                      <p className="text-2xl font-bold text-gray-900" data-testid="text-uncategorized">
                        {stats?.uncategorizedCount || 0}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* View Type Selector */}
            <Card data-testid="card-view-selector">
              <CardContent className="pt-6">
                <div className="flex space-x-4">
                  <Button 
                    variant={viewType === "category" ? "default" : "outline"}
                    onClick={() => setViewType("category")}
                    data-testid="button-view-category"
                  >
                    Por Categoría
                  </Button>
                  <Button 
                    variant={viewType === "person" ? "default" : "outline"}
                    onClick={() => setViewType("person")}
                    data-testid="button-view-person"
                  >
                    Por Persona
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Bar Chart */}
              <Card data-testid="card-bar-chart">
                <CardHeader>
                  <CardTitle>
                    Gastos {viewType === "category" ? "por Categoría" : "por Persona"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart data={viewType === "category" ? categoryData : personData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis 
                        dataKey={viewType === "category" ? "category" : "person"} 
                        angle={-45}
                        textAnchor="end"
                        height={80}
                      />
                      <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}k`} />
                      <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                      <Bar dataKey="amount" fill="#2563eb" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>

              {/* Pie Chart */}
              <Card data-testid="card-pie-chart">
                <CardHeader>
                  <CardTitle>
                    Distribución {viewType === "category" ? "por Categoría" : "por Persona"}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={400}>
                    <PieChart>
                      <Pie
                        data={viewType === "category" ? categoryData.slice(0, 8) : personData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="amount"
                        nameKey={viewType === "category" ? "category" : "person"}
                      >
                        {(viewType === "category" ? categoryData.slice(0, 8) : personData).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            {/* Top Transactions */}
            <Card data-testid="card-top-transactions">
              <CardHeader>
                <CardTitle>Transacciones Principales</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Fecha
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Persona
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Comercio
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Categoría
                        </th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Monto
                        </th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Acciones
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {transactions
                        .sort((a, b) => parseFloat(b.amountCLP || '0') - parseFloat(a.amountCLP || '0'))
                        .slice(0, 10)
                        .map((transaction, index) => (
                          <tr key={transaction.id} data-testid={`row-transaction-${index}`}>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {new Date(transaction.date).toLocaleDateString('es-CL')}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {`${transaction.user.firstName} ${transaction.user.lastName}`.trim()}
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-900">
                              {transaction.merchantRaw}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm">
                              {transaction.categoryL1 ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
                                  {categoryL1Labels[transaction.categoryL1]}
                                </span>
                              ) : (
                                <span className="text-gray-400">Sin categorizar</span>
                              )}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right font-medium">
                              {formatCurrency(parseFloat(transaction.amountCLP || '0'))}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => {
                                  setSelectedTransaction(transaction);
                                  setIsTransactionEditorOpen(true);
                                }}
                                data-testid={`button-edit-transaction-${index}`}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      <TransactionEditorModal 
        transaction={selectedTransaction}
        isOpen={isTransactionEditorOpen}
        onClose={() => {
          setIsTransactionEditorOpen(false);
          setSelectedTransaction(null);
        }}
      />
    </div>
  );
}
