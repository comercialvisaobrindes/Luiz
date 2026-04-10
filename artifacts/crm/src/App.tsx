import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { AppLayout } from "@/components/layout/app-layout";
import { AuthProvider, useAuth } from "@/hooks/use-auth";

// Pages
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
import Tickets from "@/pages/tickets";
import Contacts from "@/pages/contacts";
import Queues from "@/pages/queues";
import Whatsapp from "@/pages/whatsapp";
import Users from "@/pages/users";
import Settings from "@/pages/settings";
import QuickReplies from "@/pages/quick-replies";
import Chatbots from "@/pages/chatbots";

const queryClient = new QueryClient();

const Spinner = () => (
  <div className="flex h-screen w-screen items-center justify-center bg-background">
    <div className="flex flex-col items-center gap-3">
      <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      <span className="text-sm text-muted-foreground">Carregando...</span>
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
        <Route path="/tickets">
          <ProtectedRoute component={Tickets} />
        </Route>
        <Route path="/contacts">
          <ProtectedRoute component={Contacts} />
        </Route>
        <Route path="/queues">
          <ProtectedRoute component={Queues} />
        </Route>
        <Route path="/whatsapp">
          <ProtectedRoute component={Whatsapp} />
        </Route>
        <Route path="/users">
          <ProtectedRoute component={Users} />
        </Route>
        <Route path="/settings">
          <ProtectedRoute component={Settings} />
        </Route>
        <Route path="/quick-replies">
          <ProtectedRoute component={QuickReplies} />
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
  );
}

export default App;
