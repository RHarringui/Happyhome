import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import Navigation from "@/components/layout/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Edit, Save, X } from "lucide-react";
import type { HouseholdWithMembers, MerchantDictionary } from "@shared/schema";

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

export default function CategoriesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>("");
  const [editingRule, setEditingRule] = useState<MerchantDictionary | null>(null);
  const [newRule, setNewRule] = useState({
    pattern: "",
    normalized: "",
    defaultCategoryL1: "",
    defaultCategoryL2: "",
    defaultDescription: "",
  });

  const { data: households = [] } = useQuery<HouseholdWithMembers[]>({
    queryKey: ["/api/households"],
    retry: false,
  });

  const { data: merchantRules = [] } = useQuery<MerchantDictionary[]>({
    queryKey: ["/api/merchants"],
    retry: false,
  });

  const createRuleMutation = useMutation({
    mutationFn: async (rule: typeof newRule) => {
      const response = await fetch('/api/merchants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rule),
        credentials: 'include',
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`${response.status}: ${error}`);
      }

      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Regla creada exitosamente",
        description: "La nueva regla de categorización ha sido guardada.",
      });
      setNewRule({
        pattern: "",
        normalized: "",
        defaultCategoryL1: "",
        defaultCategoryL2: "",
        defaultDescription: "",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/merchants"] });
    },
    onError: (error) => {
      toast({
        title: "Error al crear regla",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleCreateRule = () => {
    if (!newRule.pattern || !newRule.normalized || !newRule.defaultCategoryL1) {
      toast({
        title: "Datos incompletos",
        description: "Completa al menos el patrón, nombre normalizado y categoría L1.",
        variant: "destructive",
      });
      return;
    }

    createRuleMutation.mutate(newRule);
  };

  const handleCategoryL1Change = (value: string, isNewRule = true) => {
    if (isNewRule) {
      setNewRule(prev => ({
        ...prev,
        defaultCategoryL1: value,
        defaultCategoryL2: "", // Reset L2 when L1 changes
      }));
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navigation 
        households={households}
        selectedHouseholdId={selectedHouseholdId}
        onHouseholdChange={setSelectedHouseholdId}
      />
      
      <main className="max-w-6xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900">Gestión de Categorías</h2>
          <p className="mt-2 text-gray-600">
            Define reglas de categorización automática para comercios y transacciones.
          </p>
        </div>

        <div className="grid gap-6">
          {/* Create New Rule */}
          <Card data-testid="card-new-rule">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Plus className="h-5 w-5 mr-2" />
                Nueva Regla de Categorización
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="pattern">Patrón de Búsqueda</Label>
                  <Input
                    id="pattern"
                    placeholder="ej: UBER, JUMBO, SHELL"
                    value={newRule.pattern}
                    onChange={(e) => setNewRule(prev => ({ ...prev, pattern: e.target.value }))}
                    data-testid="input-pattern"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Texto que debe contener el nombre del comercio
                  </p>
                </div>

                <div>
                  <Label htmlFor="normalized">Nombre Normalizado</Label>
                  <Input
                    id="normalized"
                    placeholder="ej: Uber Eats, Supermercado Jumbo"
                    value={newRule.normalized}
                    onChange={(e) => setNewRule(prev => ({ ...prev, normalized: e.target.value }))}
                    data-testid="input-normalized"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Como aparecerá el nombre en los reportes
                  </p>
                </div>

                <div>
                  <Label htmlFor="category-l1">Categoría L1</Label>
                  <Select value={newRule.defaultCategoryL1} onValueChange={handleCategoryL1Change}>
                    <SelectTrigger data-testid="select-category-l1">
                      <SelectValue placeholder="Seleccionar categoría" />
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

                <div>
                  <Label htmlFor="category-l2">Categoría L2</Label>
                  <Select 
                    value={newRule.defaultCategoryL2} 
                    onValueChange={(value) => setNewRule(prev => ({ ...prev, defaultCategoryL2: value }))}
                    disabled={!newRule.defaultCategoryL1}
                  >
                    <SelectTrigger data-testid="select-category-l2">
                      <SelectValue placeholder="Seleccionar subcategoría" />
                    </SelectTrigger>
                    <SelectContent>
                      {newRule.defaultCategoryL1 && categoryL2Options[newRule.defaultCategoryL1]?.map((option) => (
                        <SelectItem key={option} value={option}>
                          {option}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="description">Descripción por Defecto</Label>
                <Textarea
                  id="description"
                  placeholder="ej: Delivery de comida a domicilio"
                  value={newRule.defaultDescription}
                  onChange={(e) => setNewRule(prev => ({ ...prev, defaultDescription: e.target.value }))}
                  data-testid="textarea-description"
                />
              </div>

              <div className="flex justify-end">
                <Button 
                  onClick={handleCreateRule}
                  disabled={createRuleMutation.isPending}
                  data-testid="button-create-rule"
                >
                  <Save className="h-4 w-4 mr-2" />
                  {createRuleMutation.isPending ? "Guardando..." : "Crear Regla"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Categories Overview */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {categoryL1Options.map((category) => (
              <Card key={category.value} className="text-center" data-testid={`card-category-${category.value}`}>
                <CardContent className="pt-4">
                  <div className="text-2xl font-bold text-primary-600 mb-2">
                    {merchantRules.filter(rule => rule.defaultCategoryL1 === category.value).length}
                  </div>
                  <div className="text-sm font-medium text-gray-900">{category.label}</div>
                  <div className="text-xs text-gray-500">reglas</div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Existing Rules */}
          <Card data-testid="card-existing-rules">
            <CardHeader>
              <CardTitle>Reglas Existentes ({merchantRules.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {merchantRules.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p>No hay reglas de categorización configuradas.</p>
                  <p className="text-sm">Crea tu primera regla arriba para comenzar.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Patrón
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Nombre Normalizado
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Categoría L1
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Categoría L2
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Descripción
                        </th>
                        <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Acciones
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {merchantRules.map((rule) => (
                        <tr key={rule.id} className="hover:bg-gray-50" data-testid={`row-rule-${rule.id}`}>
                          <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {rule.pattern}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {rule.normalized}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800">
                              {categoryL1Options.find(opt => opt.value === rule.defaultCategoryL1)?.label || rule.defaultCategoryL1}
                            </span>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {rule.defaultCategoryL2 || '-'}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-900 max-w-xs truncate">
                            {rule.defaultDescription || '-'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-center text-sm font-medium">
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              onClick={() => setEditingRule(rule)}
                              data-testid={`button-edit-rule-${rule.id}`}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
