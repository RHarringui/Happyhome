import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Upload, CloudUpload, CreditCard, Globe, Building, DollarSign } from "lucide-react";
import { useLocation } from "wouter";
import type { Account } from "@shared/schema";

export default function QuickUpload() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [isDragOver, setIsDragOver] = useState(false);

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
    if (!files || files.length === 0) return;

    const file = files[0];
    
    // Validate file type
    const isValidType = file.name.toLowerCase().endsWith('.pdf') || file.name.toLowerCase().endsWith('.csv');
    if (!isValidType) {
      toast({
        title: "Tipo de archivo no válido",
        description: "Solo se permiten archivos PDF y CSV",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "Archivo muy grande",
        description: "El tamaño máximo permitido es 10MB",
        variant: "destructive",
      });
      return;
    }

    // For demo purposes, we'll redirect to the upload page with better UI
    setLocation("/upload");
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    handleFileSelect(e.dataTransfer.files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const accountTypeIcons = {
    credit_national: { icon: CreditCard, color: "text-blue-500" },
    credit_international: { icon: Globe, color: "text-green-500" },
    debit: { icon: Building, color: "text-purple-500" },
    line_of_credit: { icon: DollarSign, color: "text-orange-500" },
  };

  const accountTypeLabels = {
    credit_national: "TC Nacional",
    credit_international: "TC Internacional", 
    debit: "Cuenta Corriente",
    line_of_credit: "Línea de Crédito",
  };

  return (
    <Card className="mb-8 shadow-sm" data-testid="card-quick-upload">
      <CardHeader>
        <CardTitle className="flex items-center">
          <Upload className="h-5 w-5 text-primary-500 mr-2" />
          Subir Nueva Cartola
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div 
          className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors duration-200 ${
            isDragOver 
              ? "border-primary-400 bg-primary-50" 
              : "border-gray-300 hover:border-primary-400"
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          data-testid="drop-area"
        >
          <div className="space-y-3">
            <CloudUpload className="mx-auto h-12 w-12 text-gray-400" />
            <div className="space-y-1">
              <label htmlFor="quick-file-upload" className="relative cursor-pointer font-medium text-primary-600 hover:text-primary-500">
                <span>Selecciona archivos</span>
                <input 
                  id="quick-file-upload" 
                  name="quick-file-upload" 
                  type="file" 
                  className="sr-only" 
                  multiple 
                  accept=".pdf,.csv"
                  onChange={(e) => handleFileSelect(e.target.files)}
                  data-testid="input-quick-upload"
                />
              </label>
              <p className="text-gray-600">o arrastra y suelta aquí</p>
            </div>
            <p className="text-xs text-gray-500">PDF, CSV hasta 10MB</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          {Object.entries(accountTypeIcons).map(([type, { icon: Icon, color }]) => (
            <div key={type} className="flex items-center space-x-2 text-sm text-gray-600">
              <Icon className={`h-4 w-4 ${color}`} />
              <span>{accountTypeLabels[type as keyof typeof accountTypeLabels]}</span>
            </div>
          ))}
        </div>

        {accounts.length === 0 && (
          <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
            <p className="text-sm text-yellow-800">
              <strong>Nota:</strong> Necesitas configurar al menos una cuenta antes de subir archivos.
            </p>
          </div>
        )}

        <div className="mt-6 flex justify-center">
          <Button onClick={() => setLocation("/files")} data-testid="button-go-to-upload">
            <Upload className="h-4 w-4 mr-2" />
            Ir a Gestión Completa
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
