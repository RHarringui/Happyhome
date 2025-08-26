import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/layout/navigation";
// import PeriodSelector, { type ReportFilters } from "@/components/reports/period-selector";
import TransactionEditorModal from "@/components/modals/transaction-editor-modal";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { TrendingUp, Download, Calendar, Users, Edit } from "lucide-react";
// import { apiRequest } from "@/lib/queryClient";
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

const accountTypeLabels: Record<string, string> = {
  credit_national: "TC Nacional",
  credit_international: "TC Internacional", 
  debit: "Cta Corriente",
  line_of_credit: "Línea de Crédito"
};

export default function ReportsPage() {
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("2025-01");
  const [endDate, setEndDate] = useState<string>("2025-01");
  const [selectedAccountTypes, setSelectedAccountTypes] = useState<string[]>([]);
  const [selectedAccountIds, setSelectedAccountIds] = useState<string[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [viewType, setViewType] = useState<"table" | "charts">("table");
  // const [currentFilters, setCurrentFilters] = useState<ReportFilters | null>(null);
  const [selectedTransaction, setSelectedTransaction] = useState<TransactionWithDetails | null>(null);
  const [isTransactionEditorOpen, setIsTransactionEditorOpen] = useState(false);
  // const [filteredTransactions, setFilteredTransactions] = useState<TransactionWithDetails[]>([]);
  const { toast } = useToast();

  const { data: households = [] } = useQuery<HouseholdWithMembers[]>({
    queryKey: ["/api/households"],
    retry: false,
  });

  const { data: accounts = [] } = useQuery<Account[]>({
    queryKey: ["/api/accounts"],
    retry: false,
  });

  const { data: allTransactions = [] } = useQuery<TransactionWithDetails[]>({
    queryKey: ["/api/transactions", selectedHouseholdId],
    queryFn: async () => {
      if (!selectedHouseholdId) return [];
      
      const params = new URLSearchParams({
        householdId: selectedHouseholdId,
        limit: "10000", // Get all transactions
      });
      
      const response = await fetch(`/api/transactions?${params}`);
      if (!response.ok) throw new Error(`${response.status}: ${response.statusText}`);
      return response.json();
    },
    enabled: !!selectedHouseholdId,
    retry: false,
  });

  // Get current household to show members
  const currentHousehold = households.find(h => h.id === selectedHouseholdId);
  
  // Filter transactions based on current filters
  const filteredTransactionsList = allTransactions.filter(transaction => {
    // Date filter
    const transactionDate = new Date(transaction.date);
    const startDateObj = new Date(startDate + '-01');
    const endDateObj = new Date(endDate + '-31'); // End of month
    
    if (transactionDate < startDateObj || transactionDate > endDateObj) {
      return false;
    }
    
    // Account type filter
    if (selectedAccountTypes.length > 0 && !selectedAccountTypes.includes(transaction.statement.account.type)) {
      return false;
    }
    
    // Account ID filter
    if (selectedAccountIds.length > 0 && !selectedAccountIds.includes(transaction.statement.account.id)) {
      return false;
    }
    
    // User filter
    if (selectedUserIds.length > 0 && !selectedUserIds.includes(transaction.userId)) {
      return false;
    }
    
    return true;
  });
  
  // Calculate stats from filtered transactions
  const stats = {
    totalExpenses: filteredTransactionsList.reduce((sum, t) => sum + Math.abs(parseFloat(t.amountCLP || '0')), 0),
    totalTransactions: filteredTransactionsList.length,
    uncategorizedCount: filteredTransactionsList.filter(t => !t.categoryL1).length,
    totalByAccountType: selectedAccountTypes.reduce((acc, type) => {
      acc[type] = filteredTransactionsList
        .filter(t => t.statement.account.type === type)
        .reduce((sum, t) => sum + Math.abs(parseFloat(t.amountCLP || '0')), 0);
      return acc;
    }, {} as Record<string, number>)
  };

  // Process data for charts from filtered transactions
  const categoryData = Object.entries(
    filteredTransactionsList
      .filter(t => t.categoryL1)
      .reduce((acc, transaction) => {
        const category = categoryL1Labels[transaction.categoryL1!] || transaction.categoryL1!;
        acc[category] = (acc[category] || 0) + Math.abs(parseFloat(transaction.amountCLP || '0'));
        return acc;
      }, {} as Record<string, number>)
  )
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  const personData = Object.entries(
    filteredTransactionsList.reduce((acc, transaction) => {
      const person = `${transaction.user.firstName} ${transaction.user.lastName}`.trim() || transaction.user.email || 'Usuario';
      acc[person] = (acc[person] || 0) + Math.abs(parseFloat(transaction.amountCLP || '0'));
      return acc;
    }, {} as Record<string, number>)
  )
    .map(([person, amount]) => ({ person, amount }))
    .sort((a, b) => b.amount - a.amount);
  
  const accountTypeData = selectedAccountTypes.map(type => ({
    type: accountTypeLabels[type] || type,
    amount: stats.totalByAccountType[type] || 0
  }));

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      minimumFractionDigits: 0,
    }).format(value);
  };


  const handleAccountTypeToggle = (type: string, checked: boolean) => {
    if (checked) {
      setSelectedAccountTypes(prev => [...prev, type]);
    } else {
      setSelectedAccountTypes(prev => prev.filter(t => t !== type));
    }
  };
  
  const handleAccountToggle = (accountId: string, checked: boolean) => {
    if (checked) {
      setSelectedAccountIds(prev => [...prev, accountId]);
    } else {
      setSelectedAccountIds(prev => prev.filter(id => id !== accountId));
    }
  };
  
  const handleUserToggle = (userId: string, checked: boolean) => {
    if (checked) {
      setSelectedUserIds(prev => [...prev, userId]);
    } else {
      setSelectedUserIds(prev => prev.filter(id => id !== userId));
    }
  };
  
  const handleExportExcel = () => {
    // Create enhanced CSV content with all requested columns
    const headers = ["Fecha", "Proveedor", "Descripción", "Categoría", "Monto CLP", "Fuente (Tarjeta)", "Editable"];
    const csvContent = [
      headers.join(","),
      ...filteredTransactionsList.map(t => [
        new Date(t.date).toLocaleDateString('es-CL'),
        `"${t.merchantNormalized || t.merchantRaw}"`,
        `"${t.descriptionRich || t.merchantRaw}"`,
        `"${categoryL1Labels[t.categoryL1!] || t.categoryL1 || 'Sin categorizar'}"`,
        t.amountCLP || '0',
        `"${accountTypeLabels[t.statement.account.type] || t.statement.account.type}"`,
        "Sí"
      ].join(","))
    ].join("\n");

    // Download CSV (Excel compatible)
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `reporte_completo_${startDate}_${endDate}_${Date.now()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast({
      title: "Reporte exportado",
      description: `Se exportaron ${filteredTransactionsList.length} transacciones`,
    });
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
              <Button 
                variant={viewType === "table" ? "default" : "outline"}
                onClick={() => setViewType("table")}
                data-testid="button-view-table"
              >
                Vista Tabla
              </Button>
              <Button 
                variant={viewType === "charts" ? "default" : "outline"}
                onClick={() => setViewType("charts")}
                data-testid="button-view-charts"
              >
                Vista Gráficos
              </Button>
              <Button 
                onClick={handleExportExcel} 
                disabled={filteredTransactionsList.length === 0}
                data-testid="button-export"
              >
                <Download className="h-4 w-4 mr-2" />
                Exportar Excel ({filteredTransactionsList.length})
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
            {/* Enhanced Filters */}
            <Card data-testid="card-filters">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Filtros de Reporte
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Date Range */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Mes Inicio</label>
                    <input
                      type="month"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      data-testid="input-start-date"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Mes Fin</label>
                    <input
                      type="month"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      data-testid="input-end-date"
                    />
                  </div>
                </div>
                
                {/* User Filters */}
                {currentHousehold && currentHousehold.members && currentHousehold.members.length > 0 && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-3">
                      Filtrar por Usuario
                      {currentHousehold.members.length === 1 && (
                        <span className="text-xs text-gray-500 ml-2">(Solo hay un miembro en este hogar)</span>
                      )}
                    </label>
                    
                    {currentHousehold.members.length === 1 ? (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                        <div className="flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id={`user-${currentHousehold.members[0].userId}`}
                            checked={selectedUserIds.includes(currentHousehold.members[0].userId)}
                            onChange={(e) => handleUserToggle(currentHousehold.members[0].userId, e.target.checked)}
                            className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                            data-testid={`checkbox-user-${currentHousehold.members[0].userId}`}
                          />
                          <label htmlFor={`user-${currentHousehold.members[0].userId}`} className="text-sm font-medium text-gray-700 cursor-pointer">
                            {currentHousehold.members[0].user?.firstName && currentHousehold.members[0].user?.lastName 
                              ? `${currentHousehold.members[0].user.firstName} ${currentHousehold.members[0].user.lastName}`
                              : currentHousehold.members[0].user?.email || `Usuario ${currentHousehold.members[0].userId.slice(0, 8)}`}
                          </label>
                        </div>
                        <p className="text-xs text-blue-600 mt-2">
                          Puedes invitar más miembros a tu hogar para ver aquí más opciones de filtrado.
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {currentHousehold.members.map((member) => (
                          <div key={member.userId} className="flex items-center space-x-2">
                            <input
                              type="checkbox"
                              id={`user-${member.userId}`}
                              checked={selectedUserIds.includes(member.userId)}
                              onChange={(e) => handleUserToggle(member.userId, e.target.checked)}
                              className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                              data-testid={`checkbox-user-${member.userId}`}
                            />
                            <label htmlFor={`user-${member.userId}`} className="text-sm font-medium text-gray-700 cursor-pointer">
                              {member.user?.firstName && member.user?.lastName 
                                ? `${member.user.firstName} ${member.user.lastName}`
                                : member.user?.email || `Usuario ${member.userId.slice(0, 8)}`}
                            </label>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Account Type Filters */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">Tipos de Cuenta</label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {Object.entries(accountTypeLabels).map(([type, label]) => (
                      <div key={type} className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id={`type-${type}`}
                          checked={selectedAccountTypes.includes(type)}
                          onChange={(e) => handleAccountTypeToggle(type, e.target.checked)}
                          className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                          data-testid={`checkbox-type-${type}`}
                        />
                        <label htmlFor={`type-${type}`} className="text-sm font-medium text-gray-700 cursor-pointer">
                          {label}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
                
                {/* Account Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-3">Cuentas Específicas</label>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-48 overflow-y-auto border rounded-lg p-3">
                    {accounts.map((account) => (
                      <div key={account.id} className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id={`account-${account.id}`}
                          checked={selectedAccountIds.includes(account.id)}
                          onChange={(e) => handleAccountToggle(account.id, e.target.checked)}
                          className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                          data-testid={`checkbox-account-${account.id}`}
                        />
                        <label htmlFor={`account-${account.id}`} className="text-sm font-medium text-gray-700 cursor-pointer">
                          <div>
                            <div className="font-medium">{account.accountName || `${account.bank} ****${account.last4}`}</div>
                            <div className="text-xs text-gray-500">{accountTypeLabels[account.type]} - {account.bank}</div>
                          </div>
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Card data-testid="card-total-expenses">
                <CardContent className="pt-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <TrendingUp className="h-8 w-8 text-green-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-500">Total Facturado</p>
                      <p className="text-2xl font-bold text-gray-900" data-testid="text-total-expenses">
                        {formatCurrency(stats.totalExpenses)}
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
                      <p className="text-sm font-medium text-gray-500">Movimientos</p>
                      <p className="text-2xl font-bold text-gray-900" data-testid="text-total-transactions">
                        {stats.totalTransactions}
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
                      <p className="text-sm font-medium text-gray-500">Promedio</p>
                      <p className="text-2xl font-bold text-gray-900" data-testid="text-avg-transaction">
                        {formatCurrency(
                          stats.totalTransactions 
                            ? (stats.totalExpenses / stats.totalTransactions) 
                            : 0
                        )}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card data-testid="card-period-range">
                <CardContent className="pt-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <Calendar className="h-8 w-8 text-orange-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-500">Período</p>
                      <p className="text-lg font-bold text-gray-900" data-testid="text-period-range">
                        {startDate === endDate ? startDate : `${startDate} - ${endDate}`}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Account Type Summary */}
            {selectedAccountTypes.length > 0 && (
              <Card data-testid="card-account-summary">
                <CardHeader>
                  <CardTitle>Resumen por Tipo de Cuenta</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {accountTypeData.map((item) => (
                      <div key={item.type} className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-sm font-medium text-gray-500">{item.type}</p>
                        <p className="text-xl font-bold text-gray-900">{formatCurrency(item.amount)}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Charts View */}
            {viewType === "charts" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Bar Chart */}
                <Card data-testid="card-bar-chart">
                  <CardHeader>
                    <CardTitle>Gastos por Categoría</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={400}>
                      <BarChart data={categoryData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis 
                          dataKey="category" 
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
                    <CardTitle>Distribución por Persona</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={400}>
                      <PieChart>
                        <Pie
                          data={personData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="amount"
                          nameKey="person"
                        >
                          {personData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(value) => formatCurrency(Number(value))} />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Complete Transactions Table */}
            {viewType === "table" && (
              <Card data-testid="card-all-transactions">
                <CardHeader>
                  <CardTitle className="flex items-center justify-between">
                    <span>Todos los Movimientos ({filteredTransactionsList.length})</span>
                    <span className="text-sm font-normal text-gray-500">
                      Total: {formatCurrency(stats.totalExpenses)}
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Fecha
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Proveedor
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Descripción
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Categoría
                          </th>
                          <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Monto
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Fuente
                          </th>
                          <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Editar
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {filteredTransactionsList
                          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                          .map((transaction, index) => (
                            <tr 
                              key={transaction.id} 
                              className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}
                              data-testid={`row-transaction-${index}`}
                            >
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                {new Date(transaction.date).toLocaleDateString('es-CL')}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 max-w-xs truncate">
                                {transaction.merchantNormalized || transaction.merchantRaw}
                              </td>
                              <td className="px-4 py-3 text-sm text-gray-900 max-w-xs truncate">
                                {transaction.descriptionRich || transaction.merchantRaw}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm">
                                {transaction.categoryL1 ? (
                                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                    {categoryL1Labels[transaction.categoryL1]}
                                  </span>
                                ) : (
                                  <span className="text-gray-400 text-xs">Sin categorizar</span>
                                )}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 text-right font-medium">
                                {formatCurrency(Math.abs(parseFloat(transaction.amountCLP || '0')))}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                  {accountTypeLabels[transaction.statement.account.type]}
                                </span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-center text-sm font-medium">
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
                        {filteredTransactionsList.length === 0 && (
                          <tr>
                            <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                              No hay transacciones que coincidan con los filtros seleccionados.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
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
