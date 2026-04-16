import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { AppLayout } from "@/components/layout/app-layout";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { ThemeProvider } from "@/hooks/use-theme";
import { Lock } from "lucide-react";
import { can, profileLabel, type PermissionKey } from "@/lib/permissions";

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
import PainelUsuarios from "@/pages/painel-usuarios";

const queryClient = new QueryClient();

const Spinner = () => (
  <div className="flex h-screen w-screen items-center justify-center bg-[#0d0f10]">
    <div className="flex flex-col items-center gap-3">
      <div className="h-8 w-8 rounded-full border-2 border-[#22c55e] border-t-transparent animate-spin" />
      <span className="text-sm text-zinc-500">Carregando...</span>
    </div>
  </div>
);

function AccessDenied() {
  const { user } = useAuth();
  return (
    <div className="flex flex-col items-center justify-center h-full gap-5 text-center p-8">
      <div className="h-16 w-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
        <Lock className="h-8 w-8 text-red-400" />
      </div>
      <div>
        <h2 className="text-lg font-bold text-white mb-1">Acesso Restrito</h2>
        <p className="text-sm text-zinc-400 max-w-xs">
          Seu perfil de <span className="text-zinc-200 font-medium">{profileLabel(user?.profile)}</span> não tem permissão para acessar esta seção.
        </p>
        <p className="text-xs text-zinc-600 mt-2">Entre em contato com um administrador para solicitar acesso.</p>
      </div>
    </div>
  );
}

function ProtectedRoute({ component: Component, permission }: { component: React.ComponentType; permission?: PermissionKey }) {
  const { user, isLoading } = useAuth();
  const hasToken = !!localStorage.getItem("crm_token");

  if (isLoading || (!user && hasToken)) return <Spinner />;
  if (!user) return <Redirect to="/login" />;
  if (permission && !can(user, permission)) return <AccessDenied />;

  return <Component />;
}

function Router() {
  return (
    <AppLayout>
      <Switch>
        <Route path="/login" component={Login} />
        <Route path="/">
          <ProtectedRoute component={Dashboard} permission="dashboard" />
        </Route>
        <Route path="/relatorios">
          <ProtectedRoute component={Relatorios} permission="relatorios" />
        </Route>
        <Route path="/conversas">
          <ProtectedRoute component={Conversas} permission="conversas" />
        </Route>
        <Route path="/crm">
          <ProtectedRoute component={Crm} permission="crm" />
        </Route>
        <Route path="/contatos">
          <ProtectedRoute component={Contatos} permission="contatos" />
        </Route>
        <Route path="/database">
          <ProtectedRoute component={DatabasePage} permission="database" />
        </Route>
        <Route path="/agenda">
          <ProtectedRoute component={Agenda} permission="agenda" />
        </Route>
        <Route path="/canais">
          <ProtectedRoute component={Canais} permission="canais" />
        </Route>
        <Route path="/webhooks">
          <ProtectedRoute component={Webhooks} permission="webhooks" />
        </Route>
        <Route path="/configuracoes">
          <ProtectedRoute component={Configuracoes} permission="configuracoes" />
        </Route>
        <Route path="/usuarios">
          <ProtectedRoute component={PainelUsuarios} />
        </Route>
        <Route path="/users">
          <ProtectedRoute component={Users} permission="usuarios" />
        </Route>
        <Route path="/filas">
          <Redirect to="/setores" />
        </Route>
        <Route path="/setores">
          <ProtectedRoute component={Queues} permission="configuracoes" />
        </Route>
        <Route path="/tags">
          <ProtectedRoute component={TagsPage} permission="tags" />
        </Route>
        <Route path="/chatbots">
          <ProtectedRoute component={Chatbots} permission="chatbots" />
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
