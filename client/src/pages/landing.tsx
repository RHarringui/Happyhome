import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Home, Upload, TrendingUp, Users, Shield, BarChart3 } from "lucide-react";

export default function Landing() {
  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 to-blue-100">
      {/* Navigation */}
      <nav className="bg-white/80 backdrop-blur-md shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <Home className="h-8 w-8 text-primary-500 mr-3" />
              <h1 className="text-xl font-bold text-gray-900">Stifler Hogares</h1>
            </div>
            <Button onClick={handleLogin} data-testid="button-login">
              Iniciar Sesión
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center">
          <h1 className="text-4xl font-bold text-gray-900 sm:text-5xl md:text-6xl">
            Conciliación Financiera
            <span className="text-primary-600"> para Hogares</span>
          </h1>
          <p className="mt-6 max-w-2xl mx-auto text-xl text-gray-600">
            Consolida automáticamente tus cartolas bancarias, categoriza gastos y obtén reportes detallados 
            para una gestión financiera familiar completa.
          </p>
          <div className="mt-8">
            <Button size="lg" onClick={handleLogin} className="mr-4" data-testid="button-get-started">
              Comenzar Ahora
            </Button>
            <Button variant="outline" size="lg" data-testid="button-learn-more">
              Conoce Más
            </Button>
          </div>
        </div>

        {/* Features */}
        <div className="mt-20 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          <Card data-testid="card-feature-upload">
            <CardContent className="pt-6">
              <div className="flex items-center justify-center w-12 h-12 bg-primary-100 rounded-lg mb-4">
                <Upload className="h-6 w-6 text-primary-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Subida Automática</h3>
              <p className="text-gray-600">
                Sube PDFs y CSVs de cartolas bancarias. Procesamiento automático de tarjetas de crédito, 
                cuentas corrientes y líneas de crédito.
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-feature-categorization">
            <CardContent className="pt-6">
              <div className="flex items-center justify-center w-12 h-12 bg-green-100 rounded-lg mb-4">
                <TrendingUp className="h-6 w-6 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Categorización Inteligente</h3>
              <p className="text-gray-600">
                Sistema de categorización automática con aprendizaje. Clasifica gastos en 
                Alimentación, Transporte, Salud y más.
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-feature-reports">
            <CardContent className="pt-6">
              <div className="flex items-center justify-center w-12 h-12 bg-blue-100 rounded-lg mb-4">
                <BarChart3 className="h-6 w-6 text-blue-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Reportes Detallados</h3>
              <p className="text-gray-600">
                Visualiza gastos por persona, categoría y período. Drill-down hasta el 
                nivel de transacción individual.
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-feature-household">
            <CardContent className="pt-6">
              <div className="flex items-center justify-center w-12 h-12 bg-purple-100 rounded-lg mb-4">
                <Users className="h-6 w-6 text-purple-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Gestión Familiar</h3>
              <p className="text-gray-600">
                Administra múltiples hogares. Cada integrante puede subir sus cartolas y 
                ver la consolidación familiar completa.
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-feature-reconciliation">
            <CardContent className="pt-6">
              <div className="flex items-center justify-center w-12 h-12 bg-orange-100 rounded-lg mb-4">
                <Shield className="h-6 w-6 text-orange-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Conciliación Stifler</h3>
              <p className="text-gray-600">
                Validación automática de bloques A-G vs total facturado. Detección de 
                discrepancias y alertas de conciliación.
              </p>
            </CardContent>
          </Card>

          <Card data-testid="card-feature-export">
            <CardContent className="pt-6">
              <div className="flex items-center justify-center w-12 h-12 bg-red-100 rounded-lg mb-4">
                <TrendingUp className="h-6 w-6 text-red-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Exportación Completa</h3>
              <p className="text-gray-600">
                Exporta datos a CSV o Excel. Integración con Google Sheets para 
                análisis avanzados y compartir con asesores.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
