import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Navigation from "@/components/layout/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  CreditCard, 
  PlusCircle, 
  Edit, 
  Trash2, 
  Building,
  Wallet
} from "lucide-react";
import AccountModal from "@/components/modals/account-modal";
import type { HouseholdWithMembers, Account } from "@shared/schema";

export default function Accounts() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>("");
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);

  const { 
    data: households, 
    isLoading: householdsLoading,
    error: householdsError
  } = useQuery<HouseholdWithMembers[]>({
    queryKey: ["/api/households"],
    retry: false,
  });

  const { 
    data: accounts, 
    isLoading: accountsLoading,
    refetch: refetchAccounts
  } = useQuery<Account[]>({
    queryKey: ["/api/accounts"],
    retry: false,
  });

  // Handle unauthorized errors
  useEffect(() => {
    if (householdsError && isUnauthorizedError(householdsError as Error)) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [householdsError, toast]);

  // Set initial household selection
  useEffect(() => {
    if (households && households.length > 0 && !selectedHouseholdId) {
      setSelectedHouseholdId(households[0].id);
    }
  }, [households, selectedHouseholdId]);

  const getAccountTypeLabel = (type: string) => {
    const types = {
      credit_national: "Tarjeta de Crédito Nacional",
      credit_international: "Tarjeta de Crédito Internacional", 
      debit: "Tarjeta de Débito",
      line_of_credit: "Línea de Crédito"
    };
    return types[type as keyof typeof types] || type;
  };

  const getAccountTypeIcon = (type: string) => {
    if (type.includes("credit")) return <CreditCard className="h-5 w-5" />;
    if (type === "debit") return <Wallet className="h-5 w-5" />;
    return <Building className="h-5 w-5" />;
  };

  const getAccountTypeColor = (type: string) => {
    const colors = {
      credit_national: "bg-blue-50 text-blue-700 border-blue-200",
      credit_international: "bg-purple-50 text-purple-700 border-purple-200",
      debit: "bg-green-50 text-green-700 border-green-200",
      line_of_credit: "bg-orange-50 text-orange-700 border-orange-200"
    };
    return colors[type as keyof typeof colors] || "bg-gray-50 text-gray-700 border-gray-200";
  };

  if (householdsLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navigation households={[]} selectedHouseholdId="" onHouseholdChange={() => {}} />
        <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="bg-white p-5 rounded-lg shadow-sm h-48"></div>
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation 
        households={households || []}
        selectedHouseholdId={selectedHouseholdId}
        onHouseholdChange={setSelectedHouseholdId}
      />
      
      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="mb-8" data-testid="accounts-header">
          <div className="md:flex md:items-center md:justify-between">
            <div className="flex-1 min-w-0">
              <h2 className="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl sm:truncate">
                Cuentas y Tarjetas
              </h2>
              <div className="mt-1 flex flex-col sm:flex-row sm:flex-wrap sm:mt-0 sm:space-x-6">
                <div className="mt-2 flex items-center text-sm text-gray-500">
                  <CreditCard className="mr-1 h-4 w-4" />
                  <span data-testid="text-accounts-count">
                    {accounts?.length || 0} cuentas registradas
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 flex md:mt-0 md:ml-4">
              <Button 
                onClick={() => setIsAccountModalOpen(true)}
                data-testid="button-add-account"
                disabled={!selectedHouseholdId}
              >
                <PlusCircle className="h-4 w-4 mr-2" />
                Agregar Cuenta
              </Button>
            </div>
          </div>
        </div>

        {/* Accounts Grid */}
        {accountsLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse bg-white p-6 rounded-lg shadow-sm">
                <div className="h-6 bg-gray-200 rounded w-2/3 mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-1/2 mb-2"></div>
                <div className="h-4 bg-gray-200 rounded w-1/3"></div>
              </div>
            ))}
          </div>
        ) : accounts && accounts.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {accounts.map((account) => (
              <Card key={account.id} data-testid={`card-account-${account.id}`} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`p-2 rounded-lg ${getAccountTypeColor(account.type)}`}>
                        {getAccountTypeIcon(account.type)}
                      </div>
                      <div>
                        <CardTitle className="text-lg" data-testid={`text-account-name-${account.id}`}>
                          {account.accountName || `${account.bank} ****${account.last4}`}
                        </CardTitle>
                        <CardDescription data-testid={`text-account-bank-${account.id}`}>
                          {account.bank}
                        </CardDescription>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-500">Tipo:</span>
                      <Badge variant="outline" className={getAccountTypeColor(account.type)}>
                        {getAccountTypeLabel(account.type)}
                      </Badge>
                    </div>
                    
                    {account.last4 && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-gray-500">Últimos 4 dígitos:</span>
                        <span className="font-mono text-sm" data-testid={`text-account-last4-${account.id}`}>
                          ****{account.last4}
                        </span>
                      </div>
                    )}
                    
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-gray-500">Agregada:</span>
                      <span className="text-sm">
                        {new Date(account.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    
                    <div className="flex gap-2 pt-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="flex-1"
                        onClick={() => {
                          toast({
                            title: "Próximamente",
                            description: "La función de editar cuenta estará disponible pronto",
                          });
                        }}
                        data-testid={`button-edit-account-${account.id}`}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Editar
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="text-red-600 hover:bg-red-50"
                        onClick={() => {
                          toast({
                            title: "Próximamente",
                            description: "La función de eliminar cuenta estará disponible pronto",
                          });
                        }}
                        data-testid={`button-delete-account-${account.id}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="text-center py-12">
              <CreditCard className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No hay cuentas registradas</h3>
              <p className="text-gray-500 mb-6">
                Agrega tus tarjetas y cuentas bancarias para empezar a subir cartolas
              </p>
              <Button 
                onClick={() => setIsAccountModalOpen(true)}
                data-testid="button-add-first-account"
                disabled={!selectedHouseholdId}
              >
                <PlusCircle className="h-4 w-4 mr-2" />
                Agregar Primera Cuenta
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Account Modal */}
        <AccountModal
          open={isAccountModalOpen}
          onOpenChange={setIsAccountModalOpen}
          householdId={selectedHouseholdId}
        />
      </main>
    </div>
  );
}