import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertHouseholdSchema, type InsertHousehold } from "@shared/schema";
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
import { Button } from "@/components/ui/button";
import { apiRequest } from "@/lib/queryClient";

interface HouseholdModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type FormData = Pick<InsertHousehold, 'name'>;

const formSchema = insertHouseholdSchema.pick({ name: true });

export default function HouseholdModal({ isOpen, onClose }: HouseholdModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: FormData) => {
      const response = await apiRequest("POST", "/api/households", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Hogar creado exitosamente",
        description: "El nuevo hogar ha sido configurado.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/households"] });
      form.reset();
      onClose();
    },
    onError: (error) => {
      toast({
        title: "Error al crear hogar",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: FormData) => {
    createMutation.mutate(data);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md" data-testid="modal-household">
        <DialogHeader>
          <DialogTitle>Crear Nuevo Hogar</DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nombre del Hogar</FormLabel>
                  <FormControl>
                    <Input 
                      {...field} 
                      placeholder="ej: Familia González"
                      data-testid="input-household-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="text-sm text-gray-600 bg-blue-50 p-3 rounded-md">
              <p>
                <strong>Nota:</strong> Al crear un hogar, automáticamente serás asignado como administrador. 
                Podrás invitar a otros miembros más tarde.
              </p>
            </div>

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
                disabled={createMutation.isPending}
                data-testid="button-create"
              >
                {createMutation.isPending ? "Creando..." : "Crear Hogar"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
