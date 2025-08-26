import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { CreditCard, Building, Wallet } from "lucide-react";

const accountFormSchema = z.object({
  accountName: z.string().min(1, "El nombre de la cuenta es requerido"),
  bank: z.string().min(1, "El banco es requerido"),
  type: z.enum(["credit_national", "credit_international", "debit", "line_of_credit"], {
    required_error: "Selecciona el tipo de cuenta",
  }),
  last4: z.string().min(4, "Últimos 4 dígitos requeridos").max(4, "Solo 4 dígitos"),
});

type AccountFormData = z.infer<typeof accountFormSchema>;

interface AccountModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  householdId: string;
}

const ACCOUNT_TYPES = [
  {
    value: "credit_national",
    label: "Tarjeta de Crédito Nacional",
    icon: CreditCard,
    description: "Visa, Mastercard nacional"
  },
  {
    value: "credit_international",
    label: "Tarjeta de Crédito Internacional", 
    icon: CreditCard,
    description: "Visa, Mastercard internacional"
  },
  {
    value: "debit",
    label: "Cuenta Corriente/Débito",
    icon: Wallet,
    description: "Cuenta corriente, vista, RUT"
  },
  {
    value: "line_of_credit",
    label: "Línea de Crédito",
    icon: Building,
    description: "Línea de crédito, avance"
  }
];

const BANKS = [
  "Banco de Chile",
  "Banco Santander",
  "BancoEstado",
  "Banco BCI",
  "Banco Security",
  "Banco Falabella",
  "Banco Ripley",
  "Banco Itaú",
  "Scotiabank",
  "Banco Consorcio",
  "Banco Internacional",
  "Banco Edwards",
  "Banco de Crédito",
  "Banco París",
  "Coopeuch",
  "Otro"
];

export default function AccountModal({ open, onOpenChange, householdId }: AccountModalProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<AccountFormData>({
    resolver: zodResolver(accountFormSchema),
    defaultValues: {
      accountName: "",
      bank: "",
      type: undefined as any,
      last4: "",
    },
  });

  const createAccountMutation = useMutation({
    mutationFn: async (data: AccountFormData) => {
      setIsLoading(true);
      return await apiRequest("/api/accounts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...data,
          householdId,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/accounts"] });
      toast({
        title: "Cuenta agregada",
        description: "La cuenta ha sido agregada exitosamente.",
      });
      form.reset();
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Error al agregar la cuenta",
        variant: "destructive",
      });
    },
    onSettled: () => {
      setIsLoading(false);
    },
  });

  const onSubmit = (data: AccountFormData) => {
    createAccountMutation.mutate(data);
  };

  const selectedType = form.watch("type");
  const selectedTypeConfig = ACCOUNT_TYPES.find(type => type.value === selectedType);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]" data-testid="modal-add-account">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Agregar Nueva Cuenta
          </DialogTitle>
          <DialogDescription>
            Agrega una tarjeta o cuenta bancaria para poder subir sus cartolas mensuales.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Tipo de Cuenta</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-account-type">
                        <SelectValue placeholder="Selecciona el tipo de cuenta" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ACCOUNT_TYPES.map((type) => {
                        const Icon = type.icon;
                        return (
                          <SelectItem key={type.value} value={type.value}>
                            <div className="flex items-center gap-2">
                              <Icon className="h-4 w-4" />
                              <div>
                                <div className="font-medium">{type.label}</div>
                                <div className="text-xs text-muted-foreground">{type.description}</div>
                              </div>
                            </div>
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="bank"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Banco</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-bank">
                        <SelectValue placeholder="Selecciona tu banco" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {BANKS.map((bank) => (
                        <SelectItem key={bank} value={bank}>
                          {bank}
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
              name="accountName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nombre de la Cuenta</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="Ej: Visa Principal, Cuenta Corriente"
                      data-testid="input-account-name"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="last4"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Últimos 4 dígitos</FormLabel>
                  <FormControl>
                    <Input
                      placeholder="1234"
                      maxLength={4}
                      pattern="[0-9]{4}"
                      data-testid="input-last4"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {selectedTypeConfig && (
              <div className="p-3 bg-blue-50 rounded-lg text-sm">
                <div className="flex items-center gap-2 mb-1">
                  <selectedTypeConfig.icon className="h-4 w-4 text-blue-600" />
                  <span className="font-medium text-blue-800">{selectedTypeConfig.label}</span>
                </div>
                <p className="text-blue-700 text-xs">
                  {selectedTypeConfig.description}
                </p>
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel-account"
                disabled={isLoading}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isLoading}
                data-testid="button-save-account"
              >
                {isLoading ? "Guardando..." : "Guardar Cuenta"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}