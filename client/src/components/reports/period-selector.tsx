import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Calendar, Download, Filter } from "lucide-react";
import type { Account } from "@shared/schema";

interface PeriodSelectorProps {
  accounts: Account[];
  onGenerateReport: (filters: ReportFilters) => void;
  onExportExcel: (filters: ReportFilters) => void;
  isLoading?: boolean;
}

export interface ReportFilters {
  startDate: string;
  endDate: string;
  selectedAccounts: string[];
  groupBy: "month" | "account" | "category";
  includeAIAnalysis: boolean;
}

export default function PeriodSelector({ accounts, onGenerateReport, onExportExcel, isLoading }: PeriodSelectorProps) {
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
  const [groupBy, setGroupBy] = useState<"month" | "account" | "category">("month");
  const [includeAIAnalysis, setIncludeAIAnalysis] = useState(true);

  const handleAccountToggle = (accountId: string, checked: boolean) => {
    if (checked) {
      setSelectedAccounts(prev => [...prev, accountId]);
    } else {
      setSelectedAccounts(prev => prev.filter(id => id !== accountId));
    }
  };

  const handleSelectAllAccounts = () => {
    if (selectedAccounts.length === accounts.length) {
      setSelectedAccounts([]);
    } else {
      setSelectedAccounts(accounts.map(account => account.id));
    }
  };

  const getFilters = (): ReportFilters => ({
    startDate,
    endDate,
    selectedAccounts,
    groupBy,
    includeAIAnalysis
  });

  const isValidFilter = startDate && endDate && selectedAccounts.length > 0;

  return (
    <Card data-testid="card-period-selector">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Selector de Período y Fuentes
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Date Range */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="start-date">Fecha Inicio</Label>
            <Input
              id="start-date"
              type="month"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              data-testid="input-start-date"
            />
          </div>
          <div>
            <Label htmlFor="end-date">Fecha Fin</Label>
            <Input
              id="end-date"
              type="month"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              data-testid="input-end-date"
            />
          </div>
        </div>

        {/* Account Selection */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <Label>Cuentas a Incluir</Label>
            <Button
              variant="outline"
              size="sm"
              onClick={handleSelectAllAccounts}
              data-testid="button-select-all-accounts"
            >
              {selectedAccounts.length === accounts.length ? "Deseleccionar Todo" : "Seleccionar Todo"}
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-48 overflow-y-auto border rounded-lg p-3">
            {accounts.map((account) => (
              <div key={account.id} className="flex items-center space-x-2">
                <Checkbox
                  id={`account-${account.id}`}
                  checked={selectedAccounts.includes(account.id)}
                  onCheckedChange={(checked) => handleAccountToggle(account.id, checked as boolean)}
                  data-testid={`checkbox-account-${account.id}`}
                />
                <label
                  htmlFor={`account-${account.id}`}
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                >
                  <div>
                    <div className="font-medium">{account.accountName || `${account.bank} ****${account.last4}`}</div>
                    <div className="text-xs text-muted-foreground">{account.bank}</div>
                  </div>
                </label>
              </div>
            ))}
          </div>
          {accounts.length === 0 && (
            <p className="text-sm text-gray-500 text-center py-4">
              No hay cuentas disponibles. Agrega cuentas primero.
            </p>
          )}
        </div>

        {/* Analysis Options */}
        <div className="space-y-4">
          <div>
            <Label htmlFor="group-by">Agrupar Por</Label>
            <Select value={groupBy} onValueChange={(value: any) => setGroupBy(value)}>
              <SelectTrigger data-testid="select-group-by">
                <SelectValue placeholder="Selecciona agrupación" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="month">Mes</SelectItem>
                <SelectItem value="account">Cuenta</SelectItem>
                <SelectItem value="category">Categoría</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center space-x-2">
            <Checkbox
              id="include-ai"
              checked={includeAIAnalysis}
              onCheckedChange={(checked) => setIncludeAIAnalysis(checked as boolean)}
              data-testid="checkbox-include-ai"
            />
            <label
              htmlFor="include-ai"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
            >
              Incluir Análisis de IA
            </label>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <Button
            onClick={() => onGenerateReport(getFilters())}
            disabled={!isValidFilter || isLoading}
            className="flex-1"
            data-testid="button-generate-report"
          >
            <Filter className="h-4 w-4 mr-2" />
            {isLoading ? "Generando..." : "Generar Reporte"}
          </Button>
          <Button
            variant="outline"
            onClick={() => onExportExcel(getFilters())}
            disabled={!isValidFilter || isLoading}
            data-testid="button-export-excel"
          >
            <Download className="h-4 w-4 mr-2" />
            Exportar Excel
          </Button>
        </div>

        {/* Summary */}
        {isValidFilter && (
          <div className="bg-blue-50 p-3 rounded-lg text-sm">
            <p className="font-medium text-blue-800 mb-1">Resumen del Reporte:</p>
            <ul className="text-blue-700 space-y-1">
              <li>• Período: {startDate} a {endDate}</li>
              <li>• Cuentas: {selectedAccounts.length} seleccionadas</li>
              <li>• Agrupado por: {groupBy}</li>
              <li>• Análisis IA: {includeAIAnalysis ? "Incluido" : "No incluido"}</li>
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}