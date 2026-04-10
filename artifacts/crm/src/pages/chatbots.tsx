import { useListChatbots, getListChatbotsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Bot, Power, PowerOff, MoreVertical } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

export default function Chatbots() {
  const { data: chatbots, isLoading } = useListChatbots({ query: { queryKey: getListChatbotsQueryKey() } });

  return (
    <div className="flex h-full flex-col p-8 space-y-6 overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Chatbots</h1>
          <p className="text-muted-foreground">Fluxos de automação de atendimento</p>
        </div>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="mr-2 h-4 w-4" />
          Criar Chatbot
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="space-y-2">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-24" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-20 w-full" />
              </CardContent>
            </Card>
          ))
        ) : chatbots?.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-lg bg-muted/20">
            <Bot className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
            <h3 className="text-lg font-medium">Nenhum chatbot</h3>
            <p className="text-sm text-muted-foreground mb-4">Crie fluxos de atendimento automático.</p>
            <Button variant="outline">Criar Chatbot</Button>
          </div>
        ) : (
          chatbots?.map((bot) => (
            <Card key={bot.id} className="relative overflow-hidden flex flex-col">
              <CardHeader className="pb-4">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Bot className="h-5 w-5 text-muted-foreground" />
                      {bot.name}
                    </CardTitle>
                    <CardDescription className="mt-1 flex items-center gap-2">
                      {bot.isActive ? (
                        <Badge variant="outline" className="text-green-500 border-green-500">Ativo</Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">Inativo</Badge>
                      )}
                      <span className="text-xs text-muted-foreground uppercase">{bot.triggerType}</span>
                    </CardDescription>
                  </div>
                  <Button variant="ghost" size="icon" className="-mr-2 -mt-2">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-0 flex-1 flex flex-col justify-end">
                <div className="text-sm text-muted-foreground mb-4 bg-muted/50 p-3 rounded-md line-clamp-3">
                  {bot.greetingMessage || "Sem mensagem de saudação"}
                </div>
                <div className="flex items-center gap-2 mt-auto">
                  <Button variant="outline" className="w-full flex-1">
                    Editar Fluxo
                  </Button>
                  <Button variant="outline" size="icon" className={bot.isActive ? "text-red-500 hover:text-red-600 hover:bg-red-500/10" : "text-green-500 hover:text-green-600 hover:bg-green-500/10"}>
                    {bot.isActive ? <PowerOff className="h-4 w-4" /> : <Power className="h-4 w-4" />}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
