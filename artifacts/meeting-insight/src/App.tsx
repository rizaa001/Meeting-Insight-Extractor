import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@workspace/replit-auth-web";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/dashboard";
import Meetings from "@/pages/meetings";
import MeetingDetail from "@/pages/meeting-detail";
import UploadMeeting from "@/pages/upload";
import ActionItems from "@/pages/action-items";
import NotFound from "@/pages/not-found";
import { Mic } from "lucide-react";
import { Button } from "@/components/ui/button";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 30_000,
    },
  },
});

function LoginPage() {
  const { login } = useAuth();
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center space-y-8">
        <div className="flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary flex items-center justify-center shadow-lg">
            <Mic className="w-8 h-8 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Meeting Insight</h1>
            <p className="text-muted-foreground mt-1">AI-powered meeting analysis</p>
          </div>
        </div>
        <div className="bg-card border border-border rounded-2xl p-8 space-y-4">
          <h2 className="text-xl font-semibold text-foreground">Welcome back</h2>
          <p className="text-sm text-muted-foreground">
            Sign in to access your private meeting workspace. All your meetings, transcripts, and insights are securely tied to your account.
          </p>
          <Button className="w-full" size="lg" onClick={login}>
            Sign in to continue
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Your data is private — only you can see your meetings.
        </p>
      </div>
    </div>
  );
}

function AuthGate() {
  const { isLoading, isAuthenticated } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground">
          <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <span>Loading...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/meetings" component={Meetings} />
        <Route path="/meetings/:id" component={MeetingDetail} />
        <Route path="/upload" component={UploadMeeting} />
        <Route path="/action-items" component={ActionItems} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthGate />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
