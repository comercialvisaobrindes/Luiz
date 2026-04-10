import { useState } from "react";
import { useListQueues, getListQueuesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, MoreHorizontal } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Queues() {
  const { data: queues, isLoading } = useListQueues({ query: { queryKey: getListQueuesQueryKey() } });
  
  return (
    <div className="flex h-full flex-col p-8 space-y-6 overflow-hidden">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Filas</h1>
          <p className="text-muted-foreground">Gerencie as filas de atendimento</p>
        </div>
        <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
          <Plus className="mr-2 h-4 w-4" />
          Nova Fila
        </Button>
      </div>

      <Card className="flex-1 overflow-hidden flex flex-col">
        <CardContent className="flex-1 p-0 overflow-auto">
          <Table>
            <TableHeader className="sticky top-0 bg-muted/50 z-10 backdrop-blur">
              <TableRow>
                <TableHead>Cor</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Mensagem de Saudação</TableHead>
                <TableHead className="w-[100px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell><Skeleton className="h-6 w-6 rounded-full" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-32" /></TableCell>
                    <TableCell><Skeleton className="h-6 w-64" /></TableCell>
                    <TableCell></TableCell>
                  </TableRow>
                ))
              ) : queues?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                    Nenhuma fila encontrada.
                  </TableCell>
                </TableRow>
              ) : (
                queues?.map((queue) => (
                  <TableRow key={queue.id}>
                    <TableCell>
                      <div 
                        className="h-6 w-6 rounded border shadow-sm"
                        style={{ backgroundColor: queue.color }}
                      />
                    </TableCell>
                    <TableCell className="font-medium">{queue.name}</TableCell>
                    <TableCell className="truncate max-w-md text-muted-foreground text-sm">
                      {queue.greetingMessage || "-"}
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
