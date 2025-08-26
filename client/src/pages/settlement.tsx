import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Navigation from "@/components/layout/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DollarSign, TrendingUp, TrendingDown, Calculator, Users } from "lucide-react";
import type { HouseholdWithMembers, TransactionWithDetails } from "@shared/schema";

interface UserBalance {
  userId: string;
  userName: string;
  totalPaid: number;
  totalShared: number;
  balance: number; // positive = owed money, negative = owes money
}

interface Settlement {
  from: string;
  fromName: string;
  to: string;
  toName: string;
  amount: number;
}

const accountTypeLabels: Record<string, string> = {
  credit_national: "TC Nacional",
  credit_international: "TC Internacional", 
  debit: "Cta Corriente",
  line_of_credit: "Línea de Crédito"
};

export default function SettlementPage() {
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("2025-01");
  const [endDate, setEndDate] = useState<string>("2025-02");

  const { data: households = [] } = useQuery<HouseholdWithMembers[]>({
    queryKey: ["/api/households"],
    retry: false,
  });

  const { data: allTransactions = [] } = useQuery<TransactionWithDetails[]>({
    queryKey: ["/api/transactions", selectedHouseholdId],
    queryFn: async () => {
      if (!selectedHouseholdId) return [];
      
      const params = new URLSearchParams({
        householdId: selectedHouseholdId,
        limit: "10000",
      });
      
      const response = await fetch(`/api/transactions?${params}`);
      if (!response.ok) throw new Error(`${response.status}: ${response.statusText}`);
      return response.json();
    },
    enabled: !!selectedHouseholdId,
    retry: false,
  });

  // Auto-select household
  React.useEffect(() => {
    if (households.length === 1 && !selectedHouseholdId) {
      setSelectedHouseholdId(households[0].id);
    }
  }, [households, selectedHouseholdId]);

  const currentHousehold = households.find(h => h.id === selectedHouseholdId);

  // Filter transactions by date range
  const filteredTransactions = allTransactions.filter(transaction => {
    const transactionDate = new Date(transaction.date);
    const start = new Date(startDate + "-01");
    const end = new Date(endDate + "-01");
    end.setMonth(end.getMonth() + 1); // End of selected month
    
    return transactionDate >= start && transactionDate < end;
  });

  // Calculate user balances
  const calculateUserBalances = (): UserBalance[] => {
    if (!currentHousehold?.members) return [];

    const userMap = new Map<string, UserBalance>();
    
    // Initialize all users
    currentHousehold.members.forEach(member => {
      const userName = member.user?.firstName && member.user?.lastName 
        ? `${member.user.firstName} ${member.user.lastName}`
        : member.user?.email || `Usuario ${member.userId.slice(0, 8)}`;
        
      userMap.set(member.userId, {
        userId: member.userId,
        userName,
        totalPaid: 0,
        totalShared: 0,
        balance: 0
      });
    });

    // Calculate what each user paid
    filteredTransactions.forEach(transaction => {
      const amount = Math.abs(parseFloat(transaction.amountCLP || "0"));
      const userBalance = userMap.get(transaction.userId);
      
      if (userBalance && amount > 0) {
        userBalance.totalPaid += amount;
      }
    });

    // Calculate total expenses
    const totalExpenses = Array.from(userMap.values()).reduce((sum, user) => sum + user.totalPaid, 0);
    const memberCount = currentHousehold.members.length;
    const sharePerPerson = totalExpenses / memberCount;

    // Set shared amount and calculate balance
    userMap.forEach(user => {
      user.totalShared = sharePerPerson;
      user.balance = user.totalPaid - sharePerPerson;
    });

    return Array.from(userMap.values()).sort((a, b) => b.balance - a.balance);
  };

  // Calculate optimal settlements
  const calculateSettlements = (balances: UserBalance[]): Settlement[] => {
    const settlements: Settlement[] = [];
    const creditors = balances.filter(b => b.balance > 0).sort((a, b) => b.balance - a.balance);
    const debtors = balances.filter(b => b.balance < 0).sort((a, b) => a.balance - b.balance);

    let i = 0, j = 0;
    
    while (i < creditors.length && j < debtors.length) {
      const creditor = creditors[i];
      const debtor = debtors[j];
      
      const amount = Math.min(creditor.balance, Math.abs(debtor.balance));
      
      if (amount > 0) {
        settlements.push({
          from: debtor.userId,
          fromName: debtor.userName,
          to: creditor.userId,
          toName: creditor.userName,
          amount
        });
        
        creditor.balance -= amount;
        debtor.balance += amount;
      }
      
      if (creditor.balance === 0) i++;
      if (debtor.balance === 0) j++;
    }

    return settlements;
  };

  const formatCurrency = (value: number): string => {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      minimumFractionDigits: 0,
    }).format(value);
  };

  const userBalances = calculateUserBalances();
  const settlements = calculateSettlements([...userBalances]); // Copy array to avoid mutation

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
              <h2 className="text-2xl font-bold text-gray-900">Liquidación de Deudas</h2>
              <p className="mt-2 text-gray-600">
                Calcula quién debe a quién y liquida los saldos pendientes
              </p>
            </div>
            <div className="flex items-center space-x-2">
              <Calculator className="h-6 w-6 text-blue-600" />
              <span className="text-lg font-medium text-gray-900">
                {currentHousehold?.name || "Selecciona un hogar"}
              </span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Filters */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Período de Análisis
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Mes Inicio</label>
                <input
                  type="month"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  data-testid="input-start-date"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Mes Fin</label>
                <input
                  type="month"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  data-testid="input-end-date"
                />
              </div>
              
              <div className="pt-4 border-t">
                <div className="text-sm text-gray-600">
                  <p><strong>Total transacciones:</strong> {filteredTransactions.length}</p>
                  <p><strong>Miembros del hogar:</strong> {currentHousehold?.members?.length || 0}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* User Balances */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Balances por Usuario
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {userBalances.map((user) => (
                  <div key={user.userId} className="border rounded-lg p-3">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-medium text-gray-900">{user.userName}</h4>
                      <Badge variant={user.balance > 0 ? "default" : user.balance < 0 ? "destructive" : "secondary"}>
                        {user.balance > 0 ? "Le deben" : user.balance < 0 ? "Debe" : "Balanceado"}
                      </Badge>
                    </div>
                    <div className="text-sm text-gray-600 space-y-1">
                      <div className="flex justify-between">
                        <span>Pagó:</span>
                        <span className="font-medium">{formatCurrency(user.totalPaid)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Su parte:</span>
                        <span>{formatCurrency(user.totalShared)}</span>
                      </div>
                      <div className="flex justify-between border-t pt-1">
                        <span className="font-medium">Balance:</span>
                        <span className={`font-medium ${user.balance > 0 ? 'text-green-600' : user.balance < 0 ? 'text-red-600' : 'text-gray-600'}`}>
                          {user.balance > 0 ? '+' : ''}{formatCurrency(user.balance)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
                
                {userBalances.length === 0 && (
                  <div className="text-center text-gray-500 py-4">
                    Selecciona un hogar para ver los balances
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Settlements */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Liquidaciones Sugeridas
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {settlements.map((settlement, index) => (
                  <div key={index} className="border rounded-lg p-3 bg-blue-50">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <TrendingDown className="h-4 w-4 text-red-500" />
                        <span className="text-sm font-medium text-gray-900">
                          {settlement.fromName}
                        </span>
                      </div>
                      <div className="text-sm text-gray-500">→</div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-medium text-gray-900">
                          {settlement.toName}
                        </span>
                        <TrendingUp className="h-4 w-4 text-green-500" />
                      </div>
                    </div>
                    <div className="text-center">
                      <span className="text-lg font-bold text-blue-600">
                        {formatCurrency(settlement.amount)}
                      </span>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="w-full mt-2"
                      onClick={() => {
                        // Here you could integrate with payment systems
                        alert(`${settlement.fromName} debe transferir ${formatCurrency(settlement.amount)} a ${settlement.toName}`)
                      }}
                    >
                      Marcar como Pagado
                    </Button>
                  </div>
                ))}
                
                {settlements.length === 0 && userBalances.length > 0 && (
                  <div className="text-center text-green-600 py-4">
                    <TrendingUp className="h-8 w-8 mx-auto mb-2" />
                    <p className="font-medium">¡Todo está balanceado!</p>
                    <p className="text-sm">No hay deudas pendientes</p>
                  </div>
                )}
                
                {userBalances.length === 0 && (
                  <div className="text-center text-gray-500 py-4">
                    Calcula los balances para ver las liquidaciones
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}