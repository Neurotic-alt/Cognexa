import {useEffect} from "react";
import {useStore,useToday} from "@/lib/store";
import {allChatStore,allChatSessionsStore,settingsStore} from "@/lib/data/stores";
import { expireSessions } from "@/lib/chat-sessions";
import {expireChats,reviewDue} from "@/lib/study-privacy";
import { lockZoom } from "@/lib/mobile-zoom";
import { useStorageWarning } from "@/lib/store";
import { accountLoadBlocked, signOutStudent, accountGeneration, useSyncStatus } from "@/lib/data/cloud-sync";
import { FocusClock } from "./FocusClock";
import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { Logo } from "./Logo";
import { WelcomeGate } from "./WelcomeGate";
import { ThemeToggle } from "./ThemeToggle";

export function AppShell({ children }: { children: ReactNode }) {
  const sync = useSyncStatus();
  const prefs=useStore(settingsStore);
  const today=useToday();
  const ready=sync.state==="saved"||sync.state==="guest";
  useEffect(() => lockZoom(), []);
  useEffect(()=>{
    if(!ready||!today)return;
    const current=settingsStore.get();
    if(current.retentionMonths && current.saveChatHistory){
      const rows=allChatStore.get(), next=expireChats(rows,current.retentionMonths,new Date());
      if(next.length!==rows.length || next.some((m,i)=>m!==rows[i]))allChatStore.set(()=>next);
      const chats=allChatSessionsStore.get(), kept=expireSessions(chats,current.retentionMonths,new Date());
      if(kept.length!==chats.length || kept.some((s,i)=>s!==chats[i]))allChatSessionsStore.set(()=>kept);
    }
    const stamp=new Date().toISOString();
    if(current.reviewAfter && current.lastVisit?.slice(0,10)!==stamp.slice(0,10)){
      settingsStore.set(s=>({...s,lastVisit:stamp,reviewPending:!!s.reviewPending||reviewDue(s.lastVisit,s.reviewAfter,new Date())}));
    }
  },[ready,today,prefs?.reviewAfter,prefs?.retentionMonths]);
  const storageWarning = useStorageWarning();
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <SidebarInset className="min-w-0 bg-transparent">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-1 sm:gap-3 border-b bg-background/65 px-2 sm:px-4 backdrop-blur-xl">
            <SidebarTrigger
              aria-label="Toggle navigation"
              className="text-muted-foreground hover:text-foreground"
            />
            <Logo className="hidden sm:flex md:hidden" />
            <FocusClock key={accountGeneration()} />
            <ThemeToggle />
          </header>
          <div className="mx-auto w-full max-w-7xl flex-1 px-2 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
            <WelcomeGate>
              {prefs?.reviewPending && ready && <div className="mb-4 rounded-xl border p-4">
                Welcome back. You asked to review your saved data after a break.
                <a className="mx-2 underline" href="/settings">Privacy settings</a>
                <button className="underline" onClick={()=>settingsStore.set(s=>({...s,reviewPending:false}))}>Keep my account</button>
              </div>}
              {storageWarning && <p role="alert" className="mb-4 rounded-xl border border-warning p-3 text-sm">
                Browser storage is full or blocked. Recent changes may disappear when you reload. Download your progress from Settings.
              </p>}
              {sync.state === "loading" ? <p role="status">Loading your study records…</p> :
                accountLoadBlocked() ? <section role="alert" className="surface-card space-y-3 p-5">
                  <h2 className="font-medium">We couldn’t load your study records</h2>
                  <p>Reconnect and try again. Editing is paused to protect saved progress.</p>
                  <button className="rounded-lg border p-2" onClick={() => window.location.reload()}>Retry</button>
                  <button className="ml-2 p-2" onClick={() => void signOutStudent().catch(() => window.alert("Sign-out failed."))}>Sign out</button>
                </section> : <div key={accountGeneration()}>{children}</div>}
            </WelcomeGate>
          </div>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
