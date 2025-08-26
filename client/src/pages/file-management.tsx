import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/layout/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle, 
  AlertDialogTrigger 
} from "@/components/ui/alert-dialog";
import { FileText, Trash2, Upload, Eye, Users, Calendar, Download, RefreshCw } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import type { HouseholdWithMembers, Account, Statement } from "@shared/schema";

interface StatementWithDetails extends Statement {
  account: Account;
  transactionCount?: number;
}

export default function FileManagementPage() {
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: households = [] } = useQuery<HouseholdWithMembers[]>({
    queryKey: ["/api/households"],
    retry: false,
  });

  const { data: accounts = [] } = useQuery<Account[]>({
    queryKey: ["/api/accounts"],
    retry: false,
  });

  const { data: statements = [] } = useQuery<StatementWithDetails[]>({
    queryKey: ["/api/statements", selectedHouseholdId],
    queryFn: async () => {
      if (!selectedHouseholdId) return [];
      
      const response = await fetch(`/api/statements?householdId=${selectedHouseholdId}`);
      if (!response.ok) throw new Error(`${response.status}: ${response.statusText}`);
      return response.json();
    },
    enabled: !!selectedHouseholdId,
    retry: false,
  });

  const deleteStatementMutation = useMutation({
    mutationFn: async (statementId: string) => {
      return await apiRequest("DELETE", `/api/statements/${statementId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/statements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      toast({
        title: "Archivo eliminado",
        description: "El archivo y sus transacciones han sido eliminados exitosamente",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo eliminar el archivo",
        variant: "destructive",
      });
    }
  });

  const handleDeleteStatement = (statementId: string) => {
    deleteStatementMutation.mutate(statementId);
  };

  const handleDownloadStatement = (statementId: string, fileName: string) => {
    const downloadUrl = `/api/statements/${statementId}/download`;
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast({
      title: "Descarga iniciada",
      description: `Descargando archivo: ${fileName}`,
    });
  };

  const reprocessPendingMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/statements/reprocess-pending', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) throw new Error('Failed to reprocess statements');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Reprocesamiento completado",
        description: `Se procesaron ${data.processed} archivos exitosamente`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/statements'] });
      queryClient.invalidateQueries({ queryKey: ['/api/transactions'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error al reprocesar",
        description: error?.message || "Error desconocido",
        variant: "destructive",
      });
    }
  });

  const testProcessMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch('/api/statements/test-process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) throw new Error('Failed to test process statements');
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Procesamiento de prueba completado",
        description: `Resultados: ${JSON.stringify(data.results)}`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/statements'] });
      queryClient.invalidateQueries({ queryKey: ['/api/transactions'] });
    },
    onError: (error: any) => {
      toast({
        title: "Error al procesar",
        description: error?.message || "Error desconocido",
        variant: "destructive",
      });
    }
  });

  const handleReprocessPending = () => {
    reprocessPendingMutation.mutate();
  };

  const handleTestProcess = () => {
    testProcessMutation.mutate();
  };

  const getAccountName = (accountId: string) => {
    const account = accounts.find(acc => acc.id === accountId);
    return account?.accountName || `${account?.bank} ****${account?.last4}` || 'Cuenta desconocida';
  };

  const getFileIcon = (fileType: string) => {
    return <FileText className="h-5 w-5" />;
  };

  const getStatusBadge = (status: string) => {
    const statusMap = {
      pending: { label: "Pendiente", variant: "secondary" as const },
      processed: { label: "Procesado", variant: "default" as const },
      validated: { label: "Validado", variant: "default" as const },
      error: { label: "Error", variant: "destructive" as const }
    };
    
    const statusInfo = statusMap[status as keyof typeof statusMap] || statusMap.pending;
    return <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>;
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
              <h2 className="text-2xl font-bold text-gray-900">Gestión de Archivos</h2>
              <p className="mt-2 text-gray-600">
                Administra todos los archivos subidos por los miembros del hogar.
              </p>
            </div>
            
            <div className="flex space-x-2">
              <Button 
                onClick={handleTestProcess}
                disabled={testProcessMutation.isPending}
                variant="outline"
                className="flex items-center space-x-2"
                data-testid="button-test-process"
              >
                <RefreshCw className={`h-4 w-4 ${testProcessMutation.isPending ? 'animate-spin' : ''}`} />
                <span>
                  {testProcessMutation.isPending ? 'Procesando...' : 'Procesar Ahora'}
                </span>
              </Button>
              
              <Button 
                onClick={handleReprocessPending}
                disabled={reprocessPendingMutation.isPending}
                variant="outline"
                className="flex items-center space-x-2"
                data-testid="button-reprocess-pending"
              >
                <RefreshCw className={`h-4 w-4 ${reprocessPendingMutation.isPending ? 'animate-spin' : ''}`} />
                <span>
                  {reprocessPendingMutation.isPending ? 'Procesando...' : 'Reprocesar Auto'}
                </span>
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
                Selecciona un hogar desde la navegación para ver los archivos.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center">
                    <FileText className="h-8 w-8 text-blue-600" />
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-500">Total Archivos</p>
                      <p className="text-2xl font-bold text-gray-900">{statements.length}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center">
                    <Calendar className="h-8 w-8 text-green-600" />
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-500">Procesados</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {statements.filter(s => s.reconciliationStatus === 'processed').length}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center">
                    <Users className="h-8 w-8 text-purple-600" />
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-500">Cuentas Activas</p>
                      <p className="text-2xl font-bold text-gray-900">
                        {new Set(statements.map(s => s.accountId)).size}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Files List */}
            <Card>
              <CardHeader>
                <CardTitle>Archivos Subidos</CardTitle>
              </CardHeader>
              <CardContent>
                {statements.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No hay archivos</h3>
                    <p className="text-gray-600">No se han subido archivos para este hogar.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Archivo
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Cuenta
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Período
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Estado
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Fecha Subida
                          </th>
                          <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Transacciones
                          </th>
                          <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Acciones
                          </th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {statements.map((statement) => (
                          <tr key={statement.id} data-testid={`row-statement-${statement.id}`}>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                {getFileIcon(statement.fileType)}
                                <div className="ml-3">
                                  <div className="text-sm font-medium text-gray-900">
                                    {statement.fileName}
                                  </div>
                                  <div className="text-sm text-gray-500">
                                    {statement.fileType.toUpperCase()}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {getAccountName(statement.accountId)}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {statement.periodMonth}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              {getStatusBadge(statement.reconciliationStatus || 'pending')}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {statement.uploadedAt ? new Date(statement.uploadedAt).toLocaleDateString('es-CL') : 'N/A'}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                              {statement.transactionCount || 0}
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-2">
                              <Button 
                                variant="outline" 
                                size="sm"
                                className="text-blue-600 hover:text-blue-800"
                                onClick={() => handleDownloadStatement(statement.id, statement.fileName)}
                                data-testid={`button-download-${statement.id}`}
                                title="Descargar archivo original"
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button 
                                    variant="outline" 
                                    size="sm"
                                    className="text-red-600 hover:text-red-800"
                                    data-testid={`button-delete-${statement.id}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>¿Eliminar archivo?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Esta acción eliminará permanentemente el archivo "{statement.fileName}" 
                                      y todas sus transacciones asociadas. Esta acción no se puede deshacer.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction 
                                      onClick={() => handleDeleteStatement(statement.id)}
                                      className="bg-red-600 hover:bg-red-700"
                                    >
                                      Eliminar
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}