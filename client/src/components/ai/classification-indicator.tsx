import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Brain, Check, AlertTriangle, User } from "lucide-react";

interface ClassificationIndicatorProps {
  confidence?: number;
  aiProcessed?: boolean;
  userCorrected?: boolean;
  onReprocess?: () => void;
  isProcessing?: boolean;
}

export default function ClassificationIndicator({
  confidence,
  aiProcessed = false,
  userCorrected = false,
  onReprocess,
  isProcessing = false
}: ClassificationIndicatorProps) {
  const getConfidenceColor = (conf: number) => {
    if (conf >= 0.8) return "bg-green-100 text-green-800";
    if (conf >= 0.6) return "bg-yellow-100 text-yellow-800";
    return "bg-red-100 text-red-800";
  };

  const getConfidenceLabel = (conf: number) => {
    if (conf >= 0.8) return "Alta";
    if (conf >= 0.6) return "Media";
    return "Baja";
  };

  if (userCorrected) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
              <User className="h-3 w-3 mr-1" />
              Corregido
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>Esta transacción ha sido corregida por el usuario</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  if (!aiProcessed) {
    return (
      <div className="flex items-center gap-2">
        <Badge variant="outline" className="bg-gray-50 text-gray-600">
          Sin procesar
        </Badge>
        {onReprocess && (
          <Button
            size="sm"
            variant="outline"
            onClick={onReprocess}
            disabled={isProcessing}
            className="h-6 px-2 text-xs"
          >
            <Brain className="h-3 w-3 mr-1" />
            {isProcessing ? "Procesando..." : "Procesar"}
          </Button>
        )}
      </div>
    );
  }

  if (confidence !== undefined) {
    return (
      <div className="flex items-center gap-2">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge 
                variant="outline" 
                className={getConfidenceColor(confidence)}
              >
                <Brain className="h-3 w-3 mr-1" />
                IA: {getConfidenceLabel(confidence)} ({Math.round(confidence * 100)}%)
              </Badge>
            </TooltipTrigger>
            <TooltipContent>
              <p>Confianza de la clasificación automática: {Math.round(confidence * 100)}%</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        
        {confidence < 0.7 && onReprocess && (
          <Button
            size="sm"
            variant="outline"
            onClick={onReprocess}
            disabled={isProcessing}
            className="h-6 px-2 text-xs text-orange-600 hover:text-orange-700"
          >
            <AlertTriangle className="h-3 w-3 mr-1" />
            {isProcessing ? "Reprocesando..." : "Reajustar"}
          </Button>
        )}
      </div>
    );
  }

  return (
    <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
      <Check className="h-3 w-3 mr-1" />
      Procesado
    </Badge>
  );
}