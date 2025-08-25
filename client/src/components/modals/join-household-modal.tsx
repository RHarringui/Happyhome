import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Users } from "lucide-react";

interface JoinHouseholdModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function JoinHouseholdModal({ open, onOpenChange }: JoinHouseholdModalProps) {
  const [inviteCode, setInviteCode] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const joinMutation = useMutation({
    mutationFn: async (data: { inviteCode: string }) => {
      const response = await fetch("/api/households/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(`${response.status}: ${error.message}`);
      }
      return response.json();
    },
    onSuccess: (household) => {
      toast({
        title: "¡Te has unido al hogar!",
        description: `Ahora eres miembro de "${household.name}"`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/households"] });
      onOpenChange(false);
      setInviteCode("");
    },
    onError: (error: any) => {
      let message = "Error al unirse al hogar";
      if (error.message.includes("404")) {
        message = "Código de invitación no válido";
      } else if (error.message.includes("400")) {
        message = "Ya eres miembro de este hogar";
      }
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) {
      toast({
        title: "Código requerido",
        description: "Por favor ingresa un código de invitación",
        variant: "destructive",
      });
      return;
    }
    joinMutation.mutate({ inviteCode: inviteCode.trim().toUpperCase() });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" data-testid="modal-join-household">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Unirse a un hogar
          </DialogTitle>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="inviteCode">Código de invitación</Label>
            <Input
              id="inviteCode"
              data-testid="input-invite-code"
              placeholder="Ej: ABC12345"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              maxLength={8}
              className="uppercase placeholder:normal-case"
            />
            <p className="text-sm text-muted-foreground">
              Pide el código de invitación al administrador del hogar
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              data-testid="button-cancel"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={joinMutation.isPending || !inviteCode.trim()}
              data-testid="button-join"
            >
              {joinMutation.isPending ? "Uniéndose..." : "Unirse"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}