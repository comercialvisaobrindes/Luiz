import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { AppLayout } from "@/components/layout/app-layout";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { ThemeProvider } from "@/hooks/use-theme";

import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import Conversas from "@/pages/conversas";
import Contatos from "@/pages/contacts";
import Relatorios from "@/pages/relatorios";
import Crm from "@/pages/crm";
import Canais from "@/pages/canais";
import Agenda from "@/pages/agenda";
import DatabasePage from "@/pages/database";
import Webhooks from "@/pages/webhooks";
import Configuracoes from "@/pages/configuracoes";
import Users from "@/pages/users";
import Queues from "@/pages/queues";
import TagsPage from "@/pages/tags";
import Chatbots from "@/pages/chatbots";

const queryClient = new QueryClient();

const Spinner = () => (
  <div className="flex h-screen w-screen items-center justify-center bg-[#0d0f10]">
    <div className="flex flex-col items-center gap-3">
      <div className="h-8 w-8 rounded-full border-2 border-[#22c55e] border-t-transparent animate-spin" />
      <span className="text-sm text-zinc-500">Carregando...</span>
    </div>
  </div>
);

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  const hasToken = !!localStorage.getItem("crm_token");

  if (isLoading || (!user && hasToken)) return <Spinner />;
  if (!user) return <Redirect to="/login" />;

  return <Component />;
}

function Router() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/">
          <ProtectedRoute component={Dashboard} />
        </Route>
        <Route path="/relatorios">
          <ProtectedRoute component={Relatorios} />
        </Route>
        <Route path="/conversas">
          <ProtectedRoute component={Conversas} />
        </Route>
        <Route path="/crm">
          <ProtectedRoute component={Crm} />
        </Route>
        <Route path="/contatos">
          <ProtectedRoute component={Contatos} />
        </Route>
        <Route path="/database">
          <ProtectedRoute component={DatabasePage} />
        </Route>
        <Route path="/agenda">
          <ProtectedRoute component={Agenda} />
        </Route>
        <Route path="/canais">
          <ProtectedRoute component={Canais} />
        </Route>
        <Route path="/webhooks">
          <ProtectedRoute component={Webhooks} />
        </Route>
        <Route path="/configuracoes">
          <ProtectedRoute component={Configuracoes} />
        </Route>
        <Route path="/users">
          <ProtectedRoute component={Users} />
        </Route>
        <Route path="/filas">
          <Redirect to="/setores" />
        </Route>
        <Route path="/setores">
          <ProtectedRoute component={Queues} />
        </Route>
        <Route path="/tags">
          <ProtectedRoute component={TagsPage} />
        </Route>
        <Route path="/chatbots">
          <ProtectedRoute component={Chatbots} />
        </Route>
        <Route component={NotFound} />
      </Switch>
    </AppLayout>
  );
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AuthProvider>
              <Router />
            </AuthProvider>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
