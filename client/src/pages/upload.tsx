import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/layout/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Upload, File, CheckCircle, AlertCircle } from "lucide-react";
import type { HouseholdWithMembers, Account } from "@shared/schema";

export default function UploadPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>("");
  const [selectedAccountId, setSelectedAccountId] = useState<string>("");
  const [selectedPeriod, setSelectedPeriod] = useState<string>("");
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);

  const { data: households = [] } = useQuery<HouseholdWithMembers[]>({
    queryKey: ["/api/households"],
    retry: false,
  });

  const { data: accounts = [] } = useQuery<Account[]>({
    queryKey: ["/api/accounts"],
    retry: false,
  });

  const uploadMutation = useMutation({
    mutationFn: async (data: { file: File; accountId: string; periodMonth: string }) => {
      const formData = new FormData();
      formData.append('file', data.file);
      formData.append('accountId', data.accountId);
      formData.append('periodMonth', data.periodMonth);

      const response = await fetch('/api/statements/upload', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`${response.status}: ${error}`);
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Archivo subido exitosamente",
        description: "El archivo ha sido procesado correctamente.",
      });
      setUploadedFiles([]);
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
    },
    onError: (error) => {
      toast({
        title: "Error al subir archivo",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleFileSelect = (files: FileList | null) => {
    if (!files) return;
    
    const newFiles = Array.from(files).filter(file => {
      const isValidType = file.name.toLowerCase().endsWith('.pdf') || file.name.toLowerCase().endsWith('.csv');
      const isValidSize = file.size <= 10 * 1024 * 1024; // 10MB
      
      if (!isValidType) {
        toast({
          title: "Tipo de archivo no válido",
          description: `${file.name} - Solo se permiten archivos PDF y CSV`,
          variant: "destructive",
        });
        return false;
      }
      
      if (!isValidSize) {
        toast({
          title: "Archivo muy grande",
          description: `${file.name} - El tamaño máximo es 10MB`,
          variant: "destructive",
        });
        return false;
      }
      
      return true;
    });
    
    setUploadedFiles(prev => [...prev, ...newFiles]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    handleFileSelect(e.dataTransfer.files);
  };

  const handleUpload = () => {
    if (!selectedAccountId || !selectedPeriod || uploadedFiles.length === 0) {
      toast({
        title: "Datos incompletos",
        description: "Selecciona cuenta, período y archivos antes de subir.",
        variant: "destructive",
      });
      return;
    }

    uploadedFiles.forEach(file => {
      uploadMutation.mutate({
        file,
        accountId: selectedAccountId,
        periodMonth: selectedPeriod,
      });
    });
  };

  const removeFile = (index: number) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation 
        households={households}
        selectedHouseholdId={selectedHouseholdId}
        onHouseholdChange={setSelectedHouseholdId}
      />
      
      <main className="max-w-4xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Subir Cartolas</h2>
          <p className="mt-2 text-gray-600">
            Sube tus cartolas bancarias para procesar y categorizar automáticamente las transacciones.
          </p>
        </div>

        <div className="grid gap-6">
          {/* Configuration */}
          <Card data-testid="card-upload-config">
            <CardHeader>
              <CardTitle>Configuración de Subida</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="account-select">Cuenta</Label>
                  <Select value={selectedAccountId} onValueChange={setSelectedAccountId}>
                    <SelectTrigger data-testid="select-account">
                      <SelectValue placeholder="Seleccionar cuenta" />
                    </SelectTrigger>
                    <SelectContent>
                      {accounts.map((account) => (
                        <SelectItem key={account.id} value={account.id}>
                          {account.accountName || `${account.bank} - ${account.type}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label htmlFor="period-input">Período (YYYY-MM)</Label>
                  <Input 
                    id="period-input"
                    type="month"
                    value={selectedPeriod}
                    onChange={(e) => setSelectedPeriod(e.target.value)}
                    data-testid="input-period"
                  />
                </div>
                
                <div className="flex items-end">
                  <Button 
                    onClick={handleUpload}
                    disabled={!selectedAccountId || !selectedPeriod || uploadedFiles.length === 0 || uploadMutation.isPending}
                    data-testid="button-upload"
                  >
                    {uploadMutation.isPending ? "Subiendo..." : "Subir Archivos"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* File Upload */}
          <Card data-testid="card-file-upload">
            <CardContent className="pt-6">
              <div 
                className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-primary-400 transition-colors duration-200"
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onDragEnter={(e) => e.preventDefault()}
                data-testid="area-file-drop"
              >
                <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <div className="space-y-2">
                  <label htmlFor="file-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-primary-600 hover:text-primary-500">
                    <span>Selecciona archivos</span>
                    <input 
                      id="file-upload" 
                      name="file-upload" 
                      type="file" 
                      className="sr-only" 
                      multiple 
                      accept=".pdf,.csv"
                      onChange={(e) => handleFileSelect(e.target.files)}
                      data-testid="input-file-upload"
                    />
                  </label>
                  <p className="text-gray-600">o arrastra y suelta aquí</p>
                </div>
                <p className="text-xs text-gray-500 mt-2">PDF, CSV hasta 10MB</p>
              </div>

              {/* Supported file types */}
              <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                  <span>TC Nacional</span>
                </div>
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <span>TC Internacional</span>
                </div>
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <div className="w-3 h-3 bg-purple-500 rounded-full"></div>
                  <span>Cuenta Corriente</span>
                </div>
                <div className="flex items-center space-x-2 text-sm text-gray-600">
                  <div className="w-3 h-3 bg-orange-500 rounded-full"></div>
                  <span>Línea de Crédito</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Selected Files */}
          {uploadedFiles.length > 0 && (
            <Card data-testid="card-selected-files">
              <CardHeader>
                <CardTitle>Archivos Seleccionados ({uploadedFiles.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {uploadedFiles.map((file, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center space-x-3">
                        <File className="h-5 w-5 text-gray-500" />
                        <div>
                          <p className="text-sm font-medium text-gray-900">{file.name}</p>
                          <p className="text-xs text-gray-500">
                            {(file.size / 1024 / 1024).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => removeFile(index)}
                          data-testid={`button-remove-file-${index}`}
                        >
                          Remover
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
