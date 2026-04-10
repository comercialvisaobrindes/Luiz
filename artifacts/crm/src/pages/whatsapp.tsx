import { useListWhatsappConnections, getListWhatsappConnectionsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Smartphone, QrCode, PowerOff } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

export default function Whatsapp() {
  const { data: connections, isLoading } = useListWhatsappConnections({ query: { queryKey: getListWhatsappConnectionsQueryKey() } });

  return (
    <div className="flex h-full flex-col p-8 space-y-6 overflow-y-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Conexões WhatsApp</h1>
          <p className="text-muted-foreground">Vincule seus números de WhatsApp</p>
        </div>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="mr-2 h-4 w-4" />
          Adicionar Conexão
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {isLoading ? (
          Array.from({ length: 2 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="space-y-2">
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-4 w-20" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-10 w-full mt-4" />
              </CardContent>
            </Card>
          ))
        ) : connections?.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-lg bg-muted/20">
            <Smartphone className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
            <h3 className="text-lg font-medium">Nenhuma conexão</h3>
            <p className="text-sm text-muted-foreground mb-4">Adicione uma conexão para começar a atender.</p>
            <Button variant="outline">Adicionar WhatsApp</Button>
          </div>
        ) : (
          connections?.map((conn) => (
            <Card key={conn.id} className="relative overflow-hidden">
              {conn.isDefault && (
                <div className="absolute top-0 right-0 bg-primary text-primary-foreground text-[10px] font-bold px-2 py-1 uppercase rounded-bl-lg z-10">
                  Padrão
                </div>
              )}
              <CardHeader className="pb-4 border-b bg-muted/20">
                <CardTitle className="flex items-center gap-2">
                  <Smartphone className="h-5 w-5 text-muted-foreground" />
                  {conn.name}
                </CardTitle>
                <CardDescription className="flex items-center gap-2 mt-2">
                  <span className="font-medium text-foreground">{conn.phoneNumber || "Número desconhecido"}</span>
                  <Badge 
                    variant="outline" 
                    className={`ml-auto ${
                      conn.status === 'CONNECTED' ? 'border-green-500 text-green-500' : 
                      conn.status === 'qrcode' ? 'border-amber-500 text-amber-500' : 
                      'border-red-500 text-red-500'
                    }`}
                  >
                    {conn.status}
                  </Badge>
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-4 flex items-center justify-between gap-2">
                {conn.status === 'qrcode' ? (
                  <Button variant="outline" className="w-full">
                    <QrCode className="mr-2 h-4 w-4" />
                    Ler QR Code
                  </Button>
                ) : (
                  <Button variant="outline" className="w-full text-destructive hover:bg-destructive/10">
                    <PowerOff className="mr-2 h-4 w-4" />
                    Desconectar
                  </Button>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
