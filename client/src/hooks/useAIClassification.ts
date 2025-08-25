import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface TransactionClassification {
  merchantNormalized: string;
  description: string;
  categoryL1: string;
  categoryL2: string;
  confidence: number;
}

interface ClassificationRequest {
  merchantRaw: string;
  amount: number;
  date: string;
  statementType?: string;
}

export function useAIClassification() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const classifyTransactionMutation = useMutation({
    mutationFn: async (data: ClassificationRequest): Promise<TransactionClassification> => {
      const response = await fetch(`/api/ai/classify-transaction`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error(`${response.status}: ${response.statusText}`);
      return response.json();
    },
    onError: (error) => {
      console.error("Error classifying transaction:", error);
      toast({
        title: "Error de clasificación",
        description: "No se pudo clasificar la transacción automáticamente",
        variant: "destructive",
      });
    },
  });

  const batchClassifyMutation = useMutation({
    mutationFn: async (transactions: ClassificationRequest[]): Promise<TransactionClassification[]> => {
      const response = await fetch(`/api/ai/classify-batch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transactions }),
      });
      if (!response.ok) throw new Error(`${response.status}: ${response.statusText}`);
      return response.json();
    },
    onSuccess: () => {
      // Invalidate transactions cache after batch processing
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      toast({
        title: "Clasificación completada",
        description: "Las transacciones han sido clasificadas automáticamente",
      });
    },
    onError: (error) => {
      console.error("Error in batch classification:", error);
      toast({
        title: "Error de clasificación masiva",
        description: "No se pudieron clasificar todas las transacciones",
        variant: "destructive",
      });
    },
  });

  const learnCorrectionMutation = useMutation({
    mutationFn: async (data: {
      merchantRaw: string;
      merchantNormalized: string;
      description: string;
      categoryL1: string;
      categoryL2: string;
      amount: number;
    }) => {
      const response = await fetch(`/api/ai/learn-correction`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error(`${response.status}: ${response.statusText}`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Aprendizaje guardado",
        description: "La corrección ha sido guardada para mejorar futuras clasificaciones",
      });
    },
    onError: (error) => {
      console.error("Error saving learning:", error);
      toast({
        title: "Error guardando aprendizaje",
        description: "No se pudo guardar la corrección para futuras clasificaciones",
        variant: "destructive",
      });
    },
  });

  return {
    classifyTransaction: classifyTransactionMutation.mutateAsync,
    isClassifying: classifyTransactionMutation.isPending,
    
    batchClassify: batchClassifyMutation.mutateAsync,
    isBatchClassifying: batchClassifyMutation.isPending,
    
    learnCorrection: learnCorrectionMutation.mutateAsync,
    isLearning: learnCorrectionMutation.isPending,
  };
}