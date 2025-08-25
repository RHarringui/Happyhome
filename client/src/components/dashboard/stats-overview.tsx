import { Card, CardContent } from "@/components/ui/card";
import { TrendingUp, CreditCard, AlertTriangle, Percent } from "lucide-react";

interface StatsOverviewProps {
  stats?: {
    totalExpenses: number;
    totalTransactions: number;
    uncategorizedCount: number;
    feesAndInterest: number;
  };
  isLoading: boolean;
}

export default function StatsOverview({ stats, isLoading }: StatsOverviewProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('es-CL', {
      style: 'currency',
      currency: 'CLP',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="animate-pulse" data-testid={`skeleton-stat-${i}`}>
            <CardContent className="p-5">
              <div className="flex items-center">
                <div className="w-8 h-8 bg-gray-200 rounded-lg mr-5"></div>
                <div className="flex-1">
                  <div className="h-4 bg-gray-200 rounded w-24 mb-2"></div>
                  <div className="h-6 bg-gray-200 rounded w-32"></div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const statCards = [
    {
      title: "Total Gastos",
      value: formatCurrency(stats?.totalExpenses || 0),
      icon: TrendingUp,
      iconColor: "text-green-600",
      bgColor: "bg-green-100",
      testId: "stat-total-expenses",
    },
    {
      title: "Transacciones", 
      value: stats?.totalTransactions?.toString() || "0",
      icon: CreditCard,
      iconColor: "text-blue-600",
      bgColor: "bg-blue-100",
      testId: "stat-total-transactions",
    },
    {
      title: "Sin Categorizar",
      value: stats?.uncategorizedCount?.toString() || "0",
      icon: AlertTriangle,
      iconColor: "text-yellow-600",
      bgColor: "bg-yellow-100",
      testId: "stat-uncategorized",
    },
    {
      title: "Intereses/Com.",
      value: formatCurrency(stats?.feesAndInterest || 0),
      icon: Percent,
      iconColor: "text-red-600",
      bgColor: "bg-red-100",
      testId: "stat-fees-interest",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8" data-testid="stats-overview">
      {statCards.map((stat) => (
        <Card key={stat.title} className="overflow-hidden shadow-sm" data-testid={stat.testId}>
          <CardContent className="p-5">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className={`w-8 h-8 ${stat.bgColor} rounded-lg flex items-center justify-center`}>
                  <stat.icon className={`h-5 w-5 ${stat.iconColor}`} />
                </div>
              </div>
              <div className="ml-5 w-0 flex-1">
                <dl>
                  <dt className="text-sm font-medium text-gray-500 truncate">
                    {stat.title}
                  </dt>
                  <dd className="text-lg font-medium text-gray-900" data-testid={`${stat.testId}-value`}>
                    {stat.value}
                  </dd>
                </dl>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
