import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Search, Filter, X } from "lucide-react";
import type { HouseholdWithMembers } from "@shared/schema";

interface FiltersSearchProps {
  filters: {
    search: string;
    person: string;
    category: string;
    source: string;
  };
  onFiltersChange: (filters: {
    search: string;
    person: string;
    category: string;
    source: string;
  }) => void;
  households: HouseholdWithMembers[];
  selectedHouseholdId: string;
}

const categoryOptions = [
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

const sourceOptions = [
  { value: "credit_national", label: "TC Nacional" },
  { value: "credit_international", label: "TC Internacional" },
  { value: "debit", label: "Cuenta Corriente" },
  { value: "line_of_credit", label: "Línea de Crédito" },
];

export default function FiltersSearch({ 
  filters, 
  onFiltersChange, 
  households, 
  selectedHouseholdId 
}: FiltersSearchProps) {
  const selectedHousehold = households.find(h => h.id === selectedHouseholdId);
  const members = selectedHousehold?.members || [];

  const handleFilterChange = (key: string, value: string) => {
    onFiltersChange({
      ...filters,
      [key]: value,
    });
  };

  const clearFilters = () => {
    onFiltersChange({
      search: "",
      person: "all",
      category: "all",
      source: "all",
    });
  };

  const hasActiveFilters = filters.search || (filters.person && filters.person !== "all") || (filters.category && filters.category !== "all") || (filters.source && filters.source !== "all");

  return (
    <Card className="mb-8 shadow-sm" data-testid="card-filters-search">
      <CardContent className="pt-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0 lg:space-x-4">
          <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-4 flex-1">
            {/* Search Input */}
            <div className="relative flex-1 max-w-xs">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
              </div>
              <Input
                type="text"
                placeholder="Buscar transacciones..."
                value={filters.search}
                onChange={(e) => handleFilterChange("search", e.target.value)}
                className="pl-10"
                data-testid="input-search"
              />
            </div>
            
            {/* Person Filter */}
            <Select value={filters.person} onValueChange={(value) => handleFilterChange("person", value)}>
              <SelectTrigger className="w-full sm:w-48" data-testid="select-person">
                <SelectValue placeholder="Todas las personas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las personas</SelectItem>
                {members.map((member) => (
                  <SelectItem key={member.userId} value={member.userId}>
                    {`${member.user.firstName} ${member.user.lastName}`.trim() || member.user.email}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Category Filter */}
            <Select value={filters.category} onValueChange={(value) => handleFilterChange("category", value)}>
              <SelectTrigger className="w-full sm:w-48" data-testid="select-category">
                <SelectValue placeholder="Todas las categorías" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las categorías</SelectItem>
                {categoryOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Source Filter */}
            <Select value={filters.source} onValueChange={(value) => handleFilterChange("source", value)}>
              <SelectTrigger className="w-full sm:w-48" data-testid="select-source">
                <SelectValue placeholder="Todas las fuentes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las fuentes</SelectItem>
                {sourceOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Action Buttons */}
          <div className="flex space-x-2">
            <Button 
              variant="outline" 
              size="sm"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
              data-testid="button-clear-filters"
            >
              <X className="h-4 w-4 mr-1" />
              Limpiar
            </Button>
          </div>
        </div>

        {/* Active Filters Indicator */}
        {hasActiveFilters && (
          <div className="mt-4 flex flex-wrap gap-2">
            {filters.search && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
                Búsqueda: "{filters.search}"
              </span>
            )}
            {filters.person && filters.person !== "all" && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                Persona: {members.find(m => m.userId === filters.person)?.user.firstName || "Seleccionada"}
              </span>
            )}
            {filters.category && filters.category !== "all" && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                Categoría: {categoryOptions.find(c => c.value === filters.category)?.label || filters.category}
              </span>
            )}
            {filters.source && filters.source !== "all" && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                Fuente: {sourceOptions.find(s => s.value === filters.source)?.label || filters.source}
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
