import {toast} from "sonner";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  Network,
  BarChart3,
  Bot,
  CalendarDays,
  Cloud,
  CloudOff,
  LayoutDashboard,
  ListChecks,
  LogIn,
  LogOut,
  Settings,
} from "lucide-react";
import { signOutStudent, useSyncStatus } from "@/lib/data/cloud-sync";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Logo } from "./Logo";

export const NAV_ITEMS = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard, tour: "dashboard" },
  { title: "AI Companion", url: "/companion", icon: Bot, tour: "companion" },
  { title: "Quiz Studio", url: "/quiz", icon: ListChecks, tour: "quiz" },
  { title: "Revision Planner", url: "/planner", icon: CalendarDays, tour: "planner" },
  { title: "ErrorGraph", url: "/progress", icon: Network, tour: "errorgraph" },
  { title: "My Progress", url: "/progress", icon: BarChart3, tour: "progress" },
  { title: "Settings", url: "/settings", icon: Settings, tour: "settings" },
] as const;

export function AppSidebar() {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const isGraph = useRouterState({ select: s => s.location.searchStr.includes("view=errorgraph") });
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 py-4">
        <Logo compact={collapsed} />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.url && (item.url !== '/progress' || (item.tour === 'errorgraph') === isGraph);
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={active}
                      tooltip={item.title}
                      className="h-10 rounded-lg text-sidebar-foreground transition-colors data-[active=true]:bg-primary data-[active=true]:font-semibold data-[active=true]:text-primary-foreground data-[active=true]:shadow-glow data-[active=true]:[&_svg]:text-primary-foreground"
                    >
                      <Link to={item.url} search={item.tour==="errorgraph"?{view:"errorgraph"}:{}} data-tour={item.tour} onClick={() => setOpenMobile(false)}>
                        <item.icon />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-3">
        <AccountBox collapsed={collapsed} onNavigate={() => setOpenMobile(false)} />
      </SidebarFooter>
    </Sidebar>
  );
}

const STATE_TEXT = {
  loading: "Loading your saved data…",
  saving: "Saving…",
  saved: "Saved to your account",
  error: "Couldn't save — will retry on your next change",
} as const;

function AccountBox({ collapsed, onNavigate }: { collapsed: boolean; onNavigate: () => void }) {
  const sync = useSyncStatus();
  if (sync.state === "guest") {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton asChild tooltip="Sign in to save" className="h-10 rounded-lg">
            <Link to="/auth" onClick={onNavigate}>
              <LogIn />
              <span>Sign in to save your progress</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }
  const Icon = sync.state === "error" ? CloudOff : Cloud;
  return (
    <SidebarMenu>
      {!collapsed && (
        <li className="list-none px-2 pb-1 text-xs text-muted-foreground">
          <p className="truncate font-medium text-foreground">{sync.email ?? "Signed in"}</p>
          <p className="mt-0.5 flex items-center gap-1.5">
            <Icon className={sync.state === "error" ? "size-3.5 text-warning" : "size-3.5 text-success"} />
            {STATE_TEXT[sync.state]}
          </p>
        </li>
      )}
      <SidebarMenuItem>
        <SidebarMenuButton tooltip="Sign out" className="h-10 rounded-lg" onClick={() => void signOutStudent().catch(()=>toast.error('Could not sign out. Check saves in Settings and retry.'))}>
          <LogOut />
          <span>Sign out</span>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
