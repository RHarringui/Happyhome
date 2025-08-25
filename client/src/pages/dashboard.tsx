import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Navigation from "@/components/layout/navigation";
import StatsOverview from "@/components/dashboard/stats-overview";
import QuickUpload from "@/components/dashboard/quick-upload";
import FiltersSearch from "@/components/dashboard/filters-search";
import TransactionsTable from "@/components/dashboard/transactions-table";
import type { HouseholdWithMembers } from "@shared/schema";

export default function Dashboard() {
  const { toast } = useToast();
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>("");
  const [selectedPeriod, setSelectedPeriod] = useState<string>("2024-01");
  const [filters, setFilters] = useState({
    search: "",
    person: "all",
    category: "all",
    source: "all",
  });

  // Redirect to login if not authenticated
  useEffect(() => {
    // This effect handles the case where the user becomes unauthenticated while on the page
    // The main authentication check is in App.tsx routing
  }, []);

  const { 
    data: households, 
    isLoading: householdsLoading,
    error: householdsError
  } = useQuery<HouseholdWithMembers[]>({
    queryKey: ["/api/households"],
    retry: false,
  });

  const { 
    data: stats,
    isLoading: statsLoading 
  } = useQuery<{
    totalExpenses: number;
    totalTransactions: number;
    uncategorizedCount: number;
    feesAndInterest: number;
  }>({
    queryKey: ["/api/stats", selectedHouseholdId, selectedPeriod],
    enabled: !!selectedHouseholdId,
    retry: false,
  });

  const { 
    data: transactions = [],
    isLoading: transactionsLoading,
    refetch: refetchTransactions
  } = useQuery({
    queryKey: ["/api/transactions"],
    queryFn: async () => {
      const params = new URLSearchParams({
        limit: "50",
        offset: "0",
        ...(selectedHouseholdId && { householdId: selectedHouseholdId }),
        ...(selectedPeriod && { periodMonth: selectedPeriod }),
        ...(filters.person && filters.person !== "all" && { userId: filters.person }),
        ...(filters.category && filters.category !== "all" && { categoryL1: filters.category }),
        ...(filters.search && { search: filters.search }),
      });
      
      const response = await fetch(`/api/transactions?${params}`);
      if (!response.ok) throw new Error(`${response.status}: ${response.statusText}`);
      return response.json();
    },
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

  // Refetch transactions when filters change
  useEffect(() => {
    if (selectedHouseholdId) {
      refetchTransactions();
    }
  }, [selectedHouseholdId, selectedPeriod, filters, refetchTransactions]);

  const handleFiltersChange = (newFilters: typeof filters) => {
    setFilters(newFilters);
  };

  if (householdsLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navigation households={[]} selectedHouseholdId="" onHouseholdChange={() => {}} />
        <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-white p-5 rounded-lg shadow-sm">
                  <div className="h-6 bg-gray-200 rounded w-2/3"></div>
                </div>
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
        {/* Dashboard Header */}
        <div className="mb-8" data-testid="dashboard-header">
          <div className="md:flex md:items-center md:justify-between">
            <div className="flex-1 min-w-0">
              <h2 className="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl sm:truncate">
                Dashboard Financiero
              </h2>
              <div className="mt-1 flex flex-col sm:flex-row sm:flex-wrap sm:mt-0 sm:space-x-6">
                <div className="mt-2 flex items-center text-sm text-gray-500">
                  <i className="fas fa-calendar-alt mr-1"></i>
                  Período: <span className="font-medium ml-1" data-testid="text-selected-period">{selectedPeriod}</span>
                </div>
                <div className="mt-2 flex items-center text-sm text-gray-500">
                  <i className="fas fa-users mr-1"></i>
                  <span data-testid="text-household-member-count">
                    {households?.find(h => h.id === selectedHouseholdId)?.members.length || 0}
                  </span> integrantes
                </div>
              </div>
            </div>
            <div className="mt-4 flex md:mt-0 md:ml-4">
              <button 
                type="button" 
                className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
                data-testid="button-export-csv"
              >
                <i className="fas fa-download mr-2"></i>
                Exportar CSV
              </button>
            </div>
          </div>
        </div>

        <StatsOverview 
          stats={stats}
          isLoading={statsLoading}
        />

        <QuickUpload />

        <FiltersSearch 
          filters={filters}
          onFiltersChange={handleFiltersChange}
          households={households || []}
          selectedHouseholdId={selectedHouseholdId}
        />

        <TransactionsTable 
          transactions={transactions}
          isLoading={transactionsLoading}
          onTransactionUpdate={refetchTransactions}
        />
      </main>
    </div>
  );
}
