import { PreparationGate } from "./Preparation";
import { accountGeneration } from "@/lib/data/cloud-sync";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { backend } from "@/lib/data/backend";
import { IntroGuide } from "./IntroGuide";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const GUEST_KEY = "cognexa-guest";
function guestSelected() {
  try { return window.localStorage.getItem(GUEST_KEY) === "1"; }
  catch { return false; }
}
const OPEN_PATHS = ["/auth", "/reset-password"];

/** Shows the welcome screen until the visitor signs in or chooses guest mode. */
export function WelcomeGate({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [state, setState] = useState<"checking" | "welcome" | "in">("checking");

  useEffect(() => {
    const guest = guestSelected();
    const supabase = backend();
    if (!supabase) { setState(guest ? "in" : "welcome"); return; }
    let authRevision = 0;
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      authRevision += 1;
      // A null INITIAL_SESSION may settle before getSession. Resolve the gate
      // for returning guests here too, since the older lookup is now stale.
      setState(session || guestSelected() ? "in" : "welcome");
    });
    const initialRevision = authRevision;
    void supabase.auth.getSession().then(({ data: sessionData }) => {
      // Preview session bridging can resolve this read after a newer auth event.
      if (authRevision !== initialRevision) return;
      setState(sessionData.session || guest ? "in" : "welcome");
    }).catch(() => {
      if (authRevision === initialRevision) setState(guest ? "in" : "welcome");
    });
    return () => {
      authRevision += 1;
      data.subscription.unsubscribe();
    };
  }, []);

  if (OPEN_PATHS.includes(pathname)) return <>{children}</>;
  if (state === "in")
    return (
      <PreparationGate key={accountGeneration()}>
        {children}
        <IntroGuide />
      </PreparationGate>
    );
  if (state === "checking")
    return (
      <div className="flex min-h-[60vh] items-center justify-center" aria-label="Loading">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    );

  const guest = () => { try { window.localStorage.setItem(GUEST_KEY, "1"); } catch { /* Session only */ } setState("in"); };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background p-6">
      <header className="absolute inset-x-0 top-0 flex h-14 items-center justify-end px-4">
        <ThemeToggle />
      </header>
      <div className="w-full max-w-sm rounded-2xl border bg-card p-8 text-center shadow-card">
        <Logo className="justify-center" />
        <h1 className="mt-6 font-display text-2xl font-semibold tracking-tight">Welcome to Cognexa</h1>
        <p className="mt-2 text-muted-foreground">Intelligence meets education.</p>
        <div className="mt-8 grid gap-3">
          <Button asChild size="lg"><Link to="/auth">Sign In</Link></Button>
          <Button asChild size="lg" variant="outline"><a href="/auth?mode=sign-up">Create Account</a></Button>
          <Button size="lg" variant="ghost" onClick={guest}>Continue as Guest</Button>
        </div>
        <p className="mt-4 flex flex-wrap justify-center gap-3 text-xs underline"><a href="/privacy.html">Privacy policy</a><a href="/terms.html">Terms of use</a><a href="/delete-account.html">Delete account</a></p>
        <p className="mt-6 text-xs text-muted-foreground">
          Guests keep progress in this browser only. Sign in to save progress, chats and private files.
        </p>
      </div>
    </div>
  );
}
