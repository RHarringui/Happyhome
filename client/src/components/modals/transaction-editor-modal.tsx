import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from "@/components/ui/dialog";
import { apiRequest } from "@/lib/queryClient";
import type { TransactionWithDetails } from "@shared/schema";

interface TransactionEditorModalProps {
  transaction: TransactionWithDetails | null;
  isOpen: boolean;
  onClose: () => void;
}

const categoryL1Options = [
  { value: "alimentacion", label: "Alimentación" },
  { value: "transporte", label: "Transporte" },
  { value: "salud", label: "Salud" },
  { value: "vivienda_servicios", label: "Vivienda/Servicios" },
  { value: "ocio", label: "Ocio" },
  { value: "compras_retail", label: "Compras/Retail" },
  { value: "viajes", label: "Viajes" },
  { value: "impuestos_intereses_comisiones", label: "Impuestos/Int./Com." },
  { value: "donaciones", label: "Donaciones" },
  { value: "no_gasto", label: "No Gasto" },
];

export default function TransactionEditorModal({ 
  transaction, 
  isOpen, 
  onClose 
}: TransactionEditorModalProps) {
  const [formData, setFormData] = useState({
    merchantRaw: transaction?.merchantRaw || "",
    merchantNormalized: transaction?.merchantNormalized || "",
    descriptionRich: transaction?.descriptionRich || "",
    categoryL1: transaction?.categoryL1 || "",
    categoryL2: transaction?.categoryL2 || "",
    amountCLP: transaction?.amountCLP || "",
    notes: transaction?.notes || "",
  });

  const { toast } = useToast();
  const queryClient = useQueryClient();

  const updateTransactionMutation = useMutation({
    mutationFn: async (updates: any) => {
      if (!transaction) throw new Error("No transaction selected");
      return await apiRequest("PUT", `/api/transactions/${transaction.id}`, {
        ...updates,
        userCorrected: true
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      toast({
        title: "Transacción actualizada",
        description: "Los cambios se han guardado exitosamente",
      });
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: "No se pudo actualizar la transacción",
        variant: "destructive",
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateTransactionMutation.mutate(formData);
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  if (!transaction) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md" data-testid="modal-transaction-editor">
        <DialogHeader>
          <DialogTitle>Editar Transacción</DialogTitle>
          <DialogDescription>
            Modifica la información de esta transacción. Los cambios ayudan a mejorar la clasificación automática.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Merchant Raw */}
          <div>
            <Label htmlFor="merchantRaw">Comercio (Original)</Label>
            <Input
              id="merchantRaw"
              value={formData.merchantRaw}
              onChange={(e) => handleInputChange("merchantRaw", e.target.value)}
              placeholder="Nombre del comercio como aparece en el extracto"
              data-testid="input-merchant-raw"
            />
          </div>

          {/* Merchant Normalized */}
          <div>
            <Label htmlFor="merchantNormalized">Comercio (Normalizado)</Label>
            <Input
              id="merchantNormalized"
              value={formData.merchantNormalized}
              onChange={(e) => handleInputChange("merchantNormalized", e.target.value)}
              placeholder="Nombre normalizado del comercio"
              data-testid="input-merchant-normalized"
            />
          </div>

          {/* Description */}
          <div>
            <Label htmlFor="descriptionRich">Descripción</Label>
            <Textarea
              id="descriptionRich"
              value={formData.descriptionRich}
              onChange={(e) => handleInputChange("descriptionRich", e.target.value)}
              placeholder="Descripción detallada de la transacción"
              rows={3}
              data-testid="textarea-description"
            />
          </div>

          {/* Category L1 */}
          <div>
            <Label htmlFor="categoryL1">Categoría Principal</Label>
            <Select 
              value={formData.categoryL1} 
              onValueChange={(value) => handleInputChange("categoryL1", value)}
            >
              <SelectTrigger data-testid="select-category-l1">
                <SelectValue placeholder="Selecciona una categoría" />
              </SelectTrigger>
              <SelectContent>
                {categoryL1Options.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Category L2 */}
          <div>
            <Label htmlFor="categoryL2">Subcategoría</Label>
            <Input
              id="categoryL2"
              value={formData.categoryL2}
              onChange={(e) => handleInputChange("categoryL2", e.target.value)}
              placeholder="Subcategoría específica"
              data-testid="input-category-l2"
            />
          </div>

          {/* Amount */}
          <div>
            <Label htmlFor="amountCLP">Monto (CLP)</Label>
            <Input
              id="amountCLP"
              value={formData.amountCLP}
              onChange={(e) => handleInputChange("amountCLP", e.target.value)}
              placeholder="Monto en pesos chilenos"
              data-testid="input-amount"
            />
          </div>

          {/* Notes */}
          <div>
            <Label htmlFor="notes">Notas</Label>
            <Textarea
              id="notes"
              value={formData.notes}
              onChange={(e) => handleInputChange("notes", e.target.value)}
              placeholder="Notas adicionales"
              rows={2}
              data-testid="textarea-notes"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button 
              type="submit" 
              disabled={updateTransactionMutation.isPending}
              data-testid="button-save-transaction"
            >
              {updateTransactionMutation.isPending ? "Guardando..." : "Guardar Cambios"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}