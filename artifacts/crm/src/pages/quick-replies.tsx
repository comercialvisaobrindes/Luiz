import { useListQuickReplies, getListQuickRepliesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Search, Plus, MoreHorizontal } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function QuickReplies() {
  const { data: replies, isLoading } = useListQuickReplies({ query: { queryKey: getListQuickRepliesQueryKey() } });
  
  return (
    <div className="flex h-full flex-col p-8 space-y-6 overflow-hidden">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Respostas Rápidas</h1>
          <p className="text-muted-foreground">Gerencie os atalhos de mensagens</p>
        </div>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="mr-2 h-4 w-4" />
          Nova Resposta
        </Button>
      </div>

      <Card className="flex-1 overflow-hidden flex flex-col">
        <CardHeader className="py-4 border-b">
          <div className="relative w-72">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar atalhos..."
              className="pl-8 bg-background"
            />
          </div>
        </CardHeader>
        <CardContent className="flex-1 p-0 overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-muted/50 z-10 backdrop-blur">
              <TableRow>
                <TableHead className="w-[150px]">Atalho</TableHead>
                <TableHead>Mensagem</TableHead>
                <TableHead className="w-[100px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-6 w-24" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-full" /></TableCell>
                    <TableCell></TableCell>
                  </TableRow>
                ))
              ) : replies?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className="h-24 text-center text-muted-foreground">
                    Nenhuma resposta rápida encontrada.
                  </TableCell>
                </TableRow>
              ) : (
                replies?.map((reply) => (
                  <TableRow key={reply.id}>
                    <TableCell className="font-mono text-sm font-medium text-primary">
                      /{reply.shortcut}
                    </TableCell>
                    <TableCell className="truncate max-w-xl text-muted-foreground">
                      {reply.message}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
