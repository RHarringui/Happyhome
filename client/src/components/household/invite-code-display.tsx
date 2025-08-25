import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Copy, Users, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import type { HouseholdWithMembers } from "@shared/schema";

interface InviteCodeDisplayProps {
  household: HouseholdWithMembers;
  userRole: "admin" | "member";
}

export default function InviteCodeDisplay({ household, userRole }: InviteCodeDisplayProps) {
  const { toast } = useToast();
  const [showCode, setShowCode] = useState(false);

  const copyInviteCode = async () => {
    if (!household.inviteCode) return;
    
    try {
      await navigator.clipboard.writeText(household.inviteCode);
      toast({
        title: "Código copiado",
        description: "El código de invitación ha sido copiado al portapapeles",
      });
    } catch (error) {
      console.error("Error copying to clipboard:", error);
      toast({
        title: "Error",
        description: "No se pudo copiar el código",
        variant: "destructive",
      });
    }
  };

  if (userRole !== "admin") {
    return null;
  }

  return (
    <Card data-testid="card-invite-code">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Código de Invitación
        </CardTitle>
        <CardDescription>
          Comparte este código para que otros puedan unirse a tu hogar
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Input
              value={showCode ? household.inviteCode || "" : "••••••••"}
              readOnly
              className="pr-20 font-mono text-lg tracking-widest text-center"
              data-testid="input-invite-code-display"
            />
            <div className="absolute inset-y-0 right-0 flex items-center pr-2">
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowCode(!showCode)}
                className="h-8 w-8 p-0"
                data-testid="button-toggle-code"
                title={showCode ? "Ocultar código" : "Mostrar código"}
              >
                {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          <Button
            onClick={copyInviteCode}
            size="sm"
            variant="outline"
            data-testid="button-copy-code"
            disabled={!household.inviteCode}
          >
            <Copy className="h-4 w-4 mr-1" />
            Copiar
          </Button>
        </div>
        
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Miembros actuales: {household.members?.length || 0}</span>
          <Badge variant="secondary" data-testid="badge-admin-role">
            Administrador
          </Badge>
        </div>
        
        <div className="p-3 bg-blue-50 rounded-lg text-sm text-blue-800">
          <p className="font-medium mb-1">💡 Cómo invitar a alguien:</p>
          <ol className="space-y-1 text-xs">
            <li>1. Comparte este código con la persona</li>
            <li>2. Que haga clic en "Unirse a hogar" (botón + usuario)</li>
            <li>3. Que ingrese el código y confirme</li>
          </ol>
        </div>
      </CardContent>
    </Card>
  );
}