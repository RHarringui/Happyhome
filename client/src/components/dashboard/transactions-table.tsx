import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Edit, Trash2, CheckCircle, AlertTriangle, Info } from "lucide-react";
import EditTransactionModal from "@/components/modals/edit-transaction-modal";
import type { TransactionWithDetails } from "@shared/schema";

interface TransactionsTableProps {
  transactions: TransactionWithDetails[];
  isLoading: boolean;
  onTransactionUpdate: () => void;
}

const categoryLabels: Record<string, string> = {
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

const sourceLabels: Record<string, { label: string; icon: string; color: string }> = {
  credit_national: { label: "TC Nacional", icon: "fas fa-credit-card", color: "text-blue-500" },
  credit_international: { label: "TC Internacional", icon: "fas fa-globe", color: "text-green-500" },
  debit: { label: "Cta. Corriente", icon: "fas fa-university", color: "text-purple-500" },
  line_of_credit: { label: "Línea de Crédito", icon: "fas fa-hand-holding-usd", color: "text-orange-500" },
};

const statusIcons = {
  OK: { icon: CheckCircle, color: "text-green-500", bgColor: "bg-green-100" },
  WARN: { icon: AlertTriangle, color: "text-yellow-500", bgColor: "bg-yellow-100" },
  INFO: { icon: Info, color: "text-blue-500", bgColor: "bg-blue-100" },
  ERROR: { icon: AlertTriangle, color: "text-red-500", bgColor: "bg-red-100" },
};

export default function TransactionsTable({ 
  transactions, 
  isLoading, 
  onTransactionUpdate 
}: TransactionsTableProps) {
  const [editingTransaction, setEditingTransaction] = useState<TransactionWithDetails | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const formatCurrency = (amount: string) => {
    const numAmount = parseFloat(amount || '0');
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      minimumFractionDigits: 0,
    }).format(numAmount);
  };

  const formatDate = (dateString: string | Date) => {
    const date = typeof dateString === 'string' ? new Date(dateString) : dateString;
    return date.toLocaleDateString('es-CL');
  };

  const getUserInitials = (firstName?: string | null, lastName?: string | null, email?: string | null) => {
    if (firstName && lastName) {
      return `${firstName[0]}${lastName[0]}`.toUpperCase();
    }
    if (firstName) {
      return firstName.substring(0, 2).toUpperCase();
    }
    if (email) {
      return email.substring(0, 2).toUpperCase();
    }
    return "U";
  };

  const getUserName = (user: TransactionWithDetails['user']) => {
    return `${user.firstName} ${user.lastName}`.trim() || user.email || "Usuario";
  };

  const getInitialsColor = (index: number) => {
    const colors = ["bg-blue-100 text-blue-600", "bg-pink-100 text-pink-600", "bg-green-100 text-green-600", "bg-yellow-100 text-yellow-600"];
    return colors[index % colors.length];
  };

  // Calculate pagination
  const totalPages = Math.ceil(transactions.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentTransactions = transactions.slice(startIndex, endIndex);

  // Calculate stats
  const statusCounts = transactions.reduce((acc, t) => {
    acc[t.reconciliationFlag || 'OK'] = (acc[t.reconciliationFlag || 'OK'] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  if (isLoading) {
    return (
      <Card className="shadow-sm" data-testid="card-transactions-loading">
        <CardHeader>
          <CardTitle>Transacciones Consolidadas</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="animate-pulse">
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 bg-gray-200 rounded"></div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="shadow-sm overflow-hidden" data-testid="card-transactions-table">
        <CardHeader className="border-b border-gray-200">
          <div className="flex items-center justify-between">
            <CardTitle>Transacciones Consolidadas</CardTitle>
            <div className="flex space-x-2">
              <Badge variant="secondary" className="bg-green-100 text-green-800">
                <CheckCircle className="h-3 w-3 mr-1" />
                {statusCounts.OK || 0} OK
              </Badge>
              {statusCounts.WARN > 0 && (
                <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  {statusCounts.WARN} WARN
                </Badge>
              )}
              {statusCounts.ERROR > 0 && (
                <Badge variant="secondary" className="bg-red-100 text-red-800">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  {statusCounts.ERROR} ERROR
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>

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
                  Comercio/Descripción
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Categoría
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Fuente
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Monto CLP
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Estado
                </th>
                <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {currentTransactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-gray-500">
                    <div className="flex flex-col items-center">
                      <AlertTriangle className="h-12 w-12 text-gray-300 mb-4" />
                      <h3 className="text-lg font-medium text-gray-900 mb-1">No hay transacciones</h3>
                      <p className="text-sm text-gray-500">
                        No se encontraron transacciones que coincidan con los filtros aplicados.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                currentTransactions.map((transaction, index) => {
                  const StatusIcon = statusIcons[transaction.reconciliationFlag || 'OK']?.icon || CheckCircle;
                  const statusColor = statusIcons[transaction.reconciliationFlag || 'OK']?.color || "text-green-500";
                  const statusBgColor = statusIcons[transaction.reconciliationFlag || 'OK']?.bgColor || "bg-green-100";
                  const sourceInfo = sourceLabels[transaction.statement.account.type];

                  return (
                    <tr 
                      key={transaction.id} 
                      className="hover:bg-gray-50 transition-colors"
                      data-testid={`row-transaction-${index}`}
                    >
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {formatDate(transaction.date)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center mr-3 ${getInitialsColor(index)}`}>
                            <span className="text-xs font-medium">
                              {getUserInitials(transaction.user.firstName, transaction.user.lastName, transaction.user.email)}
                            </span>
                          </div>
                          <span className="text-sm text-gray-900">
                            {getUserName(transaction.user)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 max-w-xs">
                        <div className="text-sm text-gray-900 font-medium truncate">
                          {transaction.counterpartyNormalized || transaction.merchantRaw}
                        </div>
                        {transaction.descriptionRich && (
                          <div className="text-sm text-gray-500 truncate">
                            {transaction.descriptionRich}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {transaction.categoryL1 ? (
                          <div>
                            <Badge variant="secondary" className="mb-1">
                              {categoryLabels[transaction.categoryL1] || transaction.categoryL1}
                            </Badge>
                            {transaction.categoryL2 && (
                              <div className="text-xs text-gray-500">
                                {transaction.categoryL2}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center">
                            <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-300">
                              Sin categorizar
                            </Badge>
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {sourceInfo ? (
                          <span className="inline-flex items-center text-xs text-gray-500">
                            <i className={`${sourceInfo.icon} ${sourceInfo.color} mr-1`}></i>
                            {sourceInfo.label}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-500">
                            {transaction.statement.account.type}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right font-medium">
                        {formatCurrency(transaction.amountCLP)}
                        {transaction.currencyOriginal !== 'CLP' && transaction.fxRate && (
                          <div className="text-xs text-gray-500">
                            {transaction.currencyOriginal} (TC: {transaction.fxRate})
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center">
                        <Badge variant="secondary" className={`${statusBgColor} ${statusColor} border-0`}>
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {transaction.reconciliationFlag || 'OK'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-medium">
                        <div className="flex items-center justify-center space-x-2">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => setEditingTransaction(transaction)}
                            data-testid={`button-edit-transaction-${index}`}
                          >
                            <Edit className="h-4 w-4 text-primary-600" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            data-testid={`button-delete-transaction-${index}`}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 border-t border-gray-200 sm:px-6" data-testid="pagination">
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <p className="text-sm text-gray-700">
                  Mostrando <span className="font-medium">{startIndex + 1}</span> a{' '}
                  <span className="font-medium">{Math.min(endIndex, transactions.length)}</span> de{' '}
                  <span className="font-medium">{transactions.length}</span> transacciones
                </p>
              </div>
              <div className="flex items-center space-x-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  data-testid="button-prev-page"
                >
                  Anterior
                </Button>
                
                <div className="flex space-x-1">
                  {[...Array(Math.min(5, totalPages))].map((_, i) => {
                    const page = i + 1;
                    return (
                      <Button
                        key={page}
                        variant={currentPage === page ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(page)}
                        data-testid={`button-page-${page}`}
                      >
                        {page}
                      </Button>
                    );
                  })}
                  {totalPages > 5 && (
                    <>
                      <span className="px-2 py-1 text-sm text-gray-500">...</span>
                      <Button
                        variant={currentPage === totalPages ? "default" : "outline"}
                        size="sm"
                        onClick={() => setCurrentPage(totalPages)}
                        data-testid={`button-page-${totalPages}`}
                      >
                        {totalPages}
                      </Button>
                    </>
                  )}
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  data-testid="button-next-page"
                >
                  Siguiente
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {editingTransaction && (
        <EditTransactionModal
          transaction={editingTransaction}
          isOpen={!!editingTransaction}
          onClose={() => setEditingTransaction(null)}
          onUpdate={onTransactionUpdate}
        />
      )}
    </>
  );
}
