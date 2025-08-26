import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Navigation from "@/components/layout/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Copy, Users, Eye, EyeOff, Crown, User, Calendar } from "lucide-react";
import type { HouseholdWithMembers } from "@shared/schema";

export default function Members() {
  const { toast } = useToast();
  const [selectedHouseholdId, setSelectedHouseholdId] = useState<string>("");
  const [showInviteCode, setShowInviteCode] = useState(false);

  const { 
    data: households, 
    isLoading: householdsLoading,
    error: householdsError
  } = useQuery<HouseholdWithMembers[]>({
    queryKey: ["/api/households"],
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

  const selectedHousehold = households?.find(h => h.id === selectedHouseholdId);
  const userRole = selectedHousehold?.members?.[0]?.role || "member"; // Simplified for now

  const copyInviteCode = async () => {
    if (!selectedHousehold?.inviteCode) return;
    
    try {
      await navigator.clipboard.writeText(selectedHousehold.inviteCode);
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

  const getInitials = (firstName?: string, lastName?: string, email?: string) => {
    if (firstName && lastName) {
      return `${firstName[0]}${lastName[0]}`.toUpperCase();
    }
    if (firstName) {
      return firstName.substring(0, 2).toUpperCase();
    }
    if (email) {
      return email.substring(0, 2).toUpperCase();
    }
    return "U";
  };

  const getMemberName = (member: any) => {
    if (member.user.firstName && member.user.lastName) {
      return `${member.user.firstName} ${member.user.lastName}`;
    }
    if (member.user.firstName) {
      return member.user.firstName;
    }
    return member.user.email || "Usuario";
  };

  if (householdsLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Navigation households={[]} selectedHouseholdId="" onHouseholdChange={() => {}} />
        <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {[...Array(2)].map((_, i) => (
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
        <div className="mb-8" data-testid="members-header">
          <div className="md:flex md:items-center md:justify-between">
            <div className="flex-1 min-w-0">
              <h2 className="text-2xl font-bold leading-7 text-gray-900 sm:text-3xl sm:truncate">
                Miembros del Hogar
              </h2>
              <div className="mt-1 flex flex-col sm:flex-row sm:flex-wrap sm:mt-0 sm:space-x-6">
                <div className="mt-2 flex items-center text-sm text-gray-500">
                  <Users className="mr-1 h-4 w-4" />
                  <span data-testid="text-household-name">
                    {selectedHousehold?.name || "Sin hogar seleccionado"}
                  </span>
                </div>
                <div className="mt-2 flex items-center text-sm text-gray-500">
                  <User className="mr-1 h-4 w-4" />
                  <span data-testid="text-member-count">
                    {selectedHousehold?.members?.length || 0} miembros
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Invite Code Card - Only for admins */}
          {userRole === "admin" && selectedHousehold && (
            <Card data-testid="card-invite-code">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Copy className="h-5 w-5" />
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
                      value={showInviteCode ? selectedHousehold.inviteCode || "" : "••••••••"}
                      readOnly
                      className="pr-20 font-mono text-lg tracking-widest text-center"
                      data-testid="input-invite-code-display"
                    />
                    <div className="absolute inset-y-0 right-0 flex items-center pr-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowInviteCode(!showInviteCode)}
                        className="h-8 w-8 p-0"
                        data-testid="button-toggle-code"
                        title={showInviteCode ? "Ocultar código" : "Mostrar código"}
                      >
                        {showInviteCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <Button
                    onClick={copyInviteCode}
                    size="sm"
                    variant="outline"
                    data-testid="button-copy-code"
                    disabled={!selectedHousehold.inviteCode}
                  >
                    <Copy className="h-4 w-4 mr-1" />
                    Copiar
                  </Button>
                </div>
                
                <div className="p-3 bg-blue-50 rounded-lg text-sm text-blue-800">
                  <p className="font-medium mb-1">💡 Cómo invitar a alguien:</p>
                  <ol className="space-y-1 text-xs">
                    <li>1. Comparte este código con la persona</li>
                    <li>2. Que haga clic en el botón de "Unirse a hogar" (👤+)</li>
                    <li>3. Que ingrese el código y confirme</li>
                  </ol>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Members List */}
          <Card data-testid="card-members-list">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Miembros Actuales
              </CardTitle>
              <CardDescription>
                Lista de todos los miembros de este hogar
              </CardDescription>
            </CardHeader>
            <CardContent>
              {selectedHousehold?.members && selectedHousehold.members.length > 0 ? (
                <div className="space-y-4">
                  {selectedHousehold.members.map((member) => (
                    <div 
                      key={member.id} 
                      className="flex items-center justify-between p-4 border rounded-lg"
                      data-testid={`member-${member.id}`}
                    >
                      <div className="flex items-center space-x-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={member.user.profileImageUrl || ""} />
                          <AvatarFallback className="bg-primary-500 text-white">
                            {getInitials(member.user.firstName || undefined, member.user.lastName || undefined, member.user.email || undefined)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-gray-900" data-testid={`text-member-name-${member.id}`}>
                            {getMemberName(member)}
                          </p>
                          <p className="text-sm text-gray-500" data-testid={`text-member-email-${member.id}`}>
                            {member.user.email}
                          </p>
                          <div className="flex items-center gap-2 mt-1">
                            <Calendar className="h-3 w-3 text-gray-400" />
                            <span className="text-xs text-gray-500">
                              Se unió {new Date(member.joinedAt || new Date()).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge 
                          variant={member.role === "admin" ? "default" : "secondary"}
                          data-testid={`badge-role-${member.id}`}
                        >
                          {member.role === "admin" && <Crown className="h-3 w-3 mr-1" />}
                          {member.role === "admin" ? "Administrador" : "Miembro"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Users className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <p>No hay miembros en este hogar</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}