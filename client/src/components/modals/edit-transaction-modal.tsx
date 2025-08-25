import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { apiRequest } from "@/lib/queryClient";
import type { TransactionWithDetails } from "@shared/schema";

interface EditTransactionModalProps {
  transaction: TransactionWithDetails;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

const categoryL1Options = [
  { value: "alimentacion", label: "Alimentación" },
  { value: "transporte", label: "Transporte" },
  { value: "salud", label: "Salud" },
  { value: "vivienda_servicios", label: "Vivienda/Servicios" },
  { value: "ocio", label: "Ocio" },
  { value: "compras_retail", label: "Compras/Retail" },
  { value: "viajes", label: "Viajes" },
  { value: "impuestos_intereses_comisiones", label: "Impuestos/Intereses/Comisiones" },
  { value: "donaciones", label: "Donaciones" },
  { value: "no_gasto", label: "No Gasto" },
];

const categoryL2Options: Record<string, string[]> = {
  alimentacion: ["Delivery", "Supermercado", "Restaurante", "Cafetería"],
  transporte: ["Combustible", "Transporte Público", "Taxi/Uber", "Mantenimiento Vehículo"],
  salud: ["Farmacia", "Consulta Médica", "Exámenes", "Seguro de Salud"],
  vivienda_servicios: ["Electricidad", "Agua", "Gas", "Internet", "Telefonía"],
  ocio: ["Entretenimiento", "Deportes", "Streaming", "Juegos"],
  compras_retail: ["Ropa", "Electrónicos", "Hogar", "Libros"],
  viajes: ["Pasajes", "Alojamiento", "Tours", "Equipaje"],
  impuestos_intereses_comisiones: ["Impuestos", "Intereses", "Comisiones Bancarias"],
  donaciones: ["Caridad", "Fundaciones", "Iglesia"],
  no_gasto: ["Transferencias", "Pagos de Deudas", "Inversiones"],
};

const formSchema = z.object({
  merchantRaw: z.string().min(1, "El comercio es requerido"),
  descriptionRich: z.string().optional(),
  categoryL1: z.enum([
    "alimentacion", "transporte", "salud", "vivienda_servicios", 
    "ocio", "compras_retail", "viajes", "impuestos_intereses_comisiones", 
    "donaciones", "no_gasto"
  ]).optional(),
  categoryL2: z.string().optional(),
  amountCLP: z.string().min(1, "El monto es requerido"),
  notes: z.string().optional(),
});

type FormData = z.infer<typeof formSchema>;

export default function EditTransactionModal({
  transaction,
  isOpen,
  onClose,
  onUpdate,
}: EditTransactionModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      merchantRaw: transaction.merchantRaw || "",
      descriptionRich: transaction.descriptionRich || "",
      categoryL1: transaction.categoryL1 || undefined,
      categoryL2: transaction.categoryL2 || "",
      amountCLP: transaction.amountCLP || "",
      notes: transaction.notes || "",
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: FormData) => {
      await apiRequest("PUT", `/api/transactions/${transaction.id}`, data);
    },
    onSuccess: () => {
      toast({
        title: "Transacción actualizada",
        description: "Los cambios han sido guardados correctamente.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      onUpdate();
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error al actualizar",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    updateMutation.mutate(data);
  };

  const selectedCategoryL1 = form.watch("categoryL1");

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg" data-testid="modal-edit-transaction">
        <DialogHeader>
          <DialogTitle>Editar Transacción</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="merchantRaw"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Comercio/Descripción</FormLabel>
                  <FormControl>
                    <Input {...field} data-testid="input-merchant" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="descriptionRich"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Descripción Detallada</FormLabel>
                  <FormControl>
                    <Input {...field} data-testid="input-description" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="categoryL1"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categoría L1</FormLabel>
                    <Select 
                      onValueChange={(value) => {
                        field.onChange(value);
                        form.setValue("categoryL2", ""); // Reset L2 when L1 changes
                      }} 
                      value={field.value}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-category-l1">
                          <SelectValue placeholder="Seleccionar categoría" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {categoryL1Options.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="categoryL2"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Categoría L2</FormLabel>
                    <Select 
                      onValueChange={field.onChange} 
                      value={field.value}
                      disabled={!selectedCategoryL1}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-category-l2">
                          <SelectValue placeholder="Seleccionar subcategoría" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {selectedCategoryL1 && categoryL2Options[selectedCategoryL1]?.map((option) => (
                          <SelectItem key={option} value={option}>
                            {option}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="amountCLP"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Monto CLP</FormLabel>
                  <FormControl>
                    <Input 
                      {...field} 
                      type="number" 
                      step="0.01"
                      data-testid="input-amount"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notas Adicionales</FormLabel>
                  <FormControl>
                    <Textarea 
                      {...field} 
                      rows={3}
                      placeholder="Notas adicionales sobre esta transacción..."
                      data-testid="textarea-notes"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end space-x-2 pt-4">
              <Button 
                type="button" 
                variant="outline" 
                onClick={onClose}
                data-testid="button-cancel"
              >
                Cancelar
              </Button>
              <Button 
                type="submit" 
                disabled={updateMutation.isPending}
                data-testid="button-save"
              >
                {updateMutation.isPending ? "Guardando..." : "Guardar Cambios"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
