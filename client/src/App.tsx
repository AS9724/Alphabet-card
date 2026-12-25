import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Router as WouterRouter, Switch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { GameProvider } from "./contexts/GameContext";
import Home from "./pages/Home";
import Game from "./pages/Game";
import Tutorial from "./pages/Tutorial";

// Loaded only when someone plays online: it brings the Firebase library along
const Online = lazy(() => import("./pages/Online"));

// A relative base (vite build --base=./) means the game sits in a subfolder of a
// static site, where /game has no page of its own: route on the hash there.
const locationHook = import.meta.env.BASE_URL.startsWith(".")
  ? useHashLocation
  : undefined;

function Router() {
  // make sure to consider if you need authentication for certain routes
  return (
    <Switch>
      <Route path="/game">
        <Game />
      </Route>
      <Route path="/tutorial" component={Tutorial} />
      <Route path="/online/:word?">
        <Suspense fallback={null}>
          <Online />
        </Suspense>
      </Route>
      <Route path="/" component={Home} />
      <Route path="/404" component={NotFound} />
      {/* Final fallback route */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
      >
        <GameProvider>
          <TooltipProvider>
            <Toaster />
            <WouterRouter hook={locationHook}>
              <Router />
            </WouterRouter>
          </TooltipProvider>
        </GameProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
