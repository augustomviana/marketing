//frontend/src/pages/settings/tabs/MembersTab.tsx

/**
 * MembersTab.tsx – Aba de Gerenciamento de Membros do Sistema
 * ------------------------------------------------------------------
 * Funções:
 *  - Listar membros ativos da organização
 *  - Alterar função (ADMIN, EDITOR, VIEWER)
 *  - Alterar status (ACTIVE, INACTIVE, PENDING)
 *  - Somente ADMIN pode editar
 */

import React, { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ShieldCheck } from "lucide-react";
import { getMembers, updateMember } from "@/services/memberService";
import { toast } from "sonner";

export interface Member {
  userId: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
  role: "ADMIN" | "EDITOR" | "VIEWER";
  status: "ACTIVE" | "INACTIVE" | "PENDING";
  invitedBy?: {
    id: string;
    name: string;
    email: string;
  };
  invitedAt?: string;
  acceptedAt?: string;
  createdAt: string;
}

export const MembersTab = () => {
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    fetchMembers();
  }, []);

  async function fetchMembers() {
    try {
      setLoading(true);
      const data = await getMembers();
      setMembers(data);
    } catch (error) {
      toast.error("Erro ao carregar membros.");
    } finally {
      setLoading(false);
    }
  }

  async function handleChange(userId: string, field: "role" | "status", value: string) {
    try {
      setSavingId(userId);
      const payload = { [field]: value };
      await updateMember(userId, payload);
      setMembers(prev =>
        prev.map(m => (m.userId === userId ? { ...m, ...payload } : m))
      );
      toast.success("Membro atualizado.");
    } catch (error) {
      toast.error("Erro ao atualizar membro.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold flex items-center gap-2">
        <ShieldCheck size={20} /> Gerenciar Membros
      </h2>

      {loading ? (
        <div className="flex items-center gap-2 text-muted-foreground">
          <Loader2 className="animate-spin" /> Carregando membros...
        </div>
      ) : (
        members.map((m) => (
          <Card key={m.userId}>
            <CardContent className="py-4 flex justify-between items-center flex-wrap gap-4">
              <div>
                <div className="font-medium">{m.user.name}</div>
                <div className="text-sm text-muted-foreground">{m.user.email}</div>
                {m.invitedBy && (
                  <div className="text-xs text-muted-foreground mt-1">
                    Convidado por: {m.invitedBy.name}
                  </div>
                )}
              </div>

              <div className="flex gap-4 items-center">
                <Select
                  value={m.role}
                  disabled={savingId === m.userId}
                  onValueChange={(val) => handleChange(m.userId, "role", val)}
                >
                  <SelectTrigger className="w-[120px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ADMIN">Admin</SelectItem>
                    <SelectItem value="EDITOR">Editor</SelectItem>
                    <SelectItem value="VIEWER">Viewer</SelectItem>
                  </SelectContent>
                </Select>

                <Select
                  value={m.status}
                  disabled={savingId === m.userId}
                  onValueChange={(val) => handleChange(m.userId, "status", val)}
                >
                  <SelectTrigger className="w-[120px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Ativo</SelectItem>
                    <SelectItem value="INACTIVE">Inativo</SelectItem>
                    <SelectItem value="PENDING">Pendente</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
};

export default MembersTab;
