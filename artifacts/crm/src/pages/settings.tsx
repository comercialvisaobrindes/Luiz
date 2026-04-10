import { useGetSettings, getGetSettingsQueryKey, useUpdateSettings } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useState, useEffect } from "react";

export default function Settings() {
  const { data: settings, isLoading } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const updateSettings = useUpdateSettings();
  const { toast } = useToast();

  const [companyName, setCompanyName] = useState("");
  const [allowSignup, setAllowSignup] = useState(false);
  const [chatbotEnabled, setChatbotEnabled] = useState(false);

  useEffect(() => {
    if (settings) {
      setCompanyName(settings.companyName);
      setAllowSignup(settings.allowSignup);
      setChatbotEnabled(settings.chatbotEnabled);
    }
  }, [settings]);

  const handleSave = async () => {
    try {
      await updateSettings.mutateAsync({ data: { companyName, allowSignup, chatbotEnabled } });
      toast({
        title: "Sucesso",
        description: "Configurações atualizadas com sucesso",
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Erro",
        description: "Não foi possível atualizar as configurações",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-full flex-col p-8 space-y-6">
        <div>
          <Skeleton className="h-8 w-48 mb-2" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-[400px] w-full max-w-2xl" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col p-8 space-y-6 overflow-y-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações do Sistema</h1>
        <p className="text-muted-foreground">Gerencie as preferências gerais do CRM</p>
      </div>

      <div className="grid gap-6 max-w-2xl">
        <Card>
          <CardHeader>
            <CardTitle>Geral</CardTitle>
            <CardDescription>Informações da sua empresa</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="companyName">Nome da Empresa</Label>
              <Input 
                id="companyName" 
                value={companyName} 
                onChange={(e) => setCompanyName(e.target.value)} 
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Acesso e Automação</CardTitle>
            <CardDescription>Regras do sistema e integrações</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-base">Permitir Cadastro de Agentes</Label>
                <p className="text-sm text-muted-foreground">
                  Novos agentes podem criar contas livremente (necessita aprovação após criação)
                </p>
              </div>
              <Switch checked={allowSignup} onCheckedChange={setAllowSignup} />
            </div>
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label className="text-base">Habilitar Chatbot Global</Label>
                <p className="text-sm text-muted-foreground">
                  Ativa o fluxo de chatbot antes de transferir para os agentes
                </p>
              </div>
              <Switch checked={chatbotEnabled} onCheckedChange={setChatbotEnabled} />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={updateSettings.isPending}>
            {updateSettings.isPending ? "Salvando..." : "Salvar Configurações"}
          </Button>
        </div>
      </div>
    </div>
  );
}
