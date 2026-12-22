"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Download,
  HandHeart,
  HelpCircle,
  Home,
  Info,
  Library,
  Mail,
  Menu,
  Mic2,
  MoreHorizontal,
  Search,
  Settings,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/Logo";
import { usePrefetch } from "@/hooks/use-prefetch";
import { useAudioPlayer } from "@/contexts/AudioPlayerContext";
import { useVisualViewport } from "@/hooks/useVisualViewport";
import { GlobalSearch } from "@/components/layout/GlobalSearch";
import { SaveToPlaylistDialog } from "@/components/listen/SaveToPlaylistDialog";
import { ReciterAvatar } from "@/components/listen/ReciterAvatar";
import { getReciterShortName } from "@/lib/quran-api";
import { useUserData } from "@/lib/user-data/store";
import { useWatchingSurah } from "@/lib/watch-state";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

// --- Sidebar state ----------------------------------------------------------

interface SidebarContextType {
  /** Desktop sidebar shows full labels (otherwise the narrow rail). */
  isExpanded: boolean;
  setIsExpanded: (value: boolean) => void;
  isSearchOpen: boolean;
  setSearchOpen: (value: boolean) => void;
}

const SidebarContext = createContext<SidebarContextType | undefined>(undefined);
const EXPANDED_KEY = "tilawa_sidebar_expanded";

export const useSidebar = () => {
  const context = useContext(SidebarContext);
  if (!context) throw new Error("useSidebar must be used within SidebarProvider");
  return context;
};

export const SidebarProvider = ({ children }: { children: ReactNode }) => {
  const [isExpanded, setExpandedState] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);

  // A script in <head> sets html[data-sidebar] before the first paint (expanded
  // by default on wide screens, then the reader's choice). CSS draws the panel
  // from that attribute, so it never jumps; this state only mirrors it.
  useEffect(() => {
    setExpandedState(document.documentElement.dataset.sidebar === "expanded");
  }, []);

  const setIsExpanded = useCallback((value: boolean) => {
    setExpandedState(value);
    document.documentElement.dataset.sidebar = value ? "expanded" : "rail";
    try { localStorage.setItem(EXPANDED_KEY, String(value)); } catch { /* storage blocked */ }
  }, []);

  // "/" or Ctrl/Cmd+K opens search, as on most video sites.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if ((event.key === "k" && (event.metaKey || event.ctrlKey)) || (event.key === "/" && !typing)) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <SidebarContext.Provider value={{ isExpanded, setIsExpanded, isSearchOpen, setSearchOpen }}>
      {children}
    </SidebarContext.Provider>
  );
};

// --- Navigation --------------------------------------------------------------

interface NavItem { icon: LucideIcon; label: string; path: string }

const primaryNav: NavItem[] = [
  { icon: Home, label: "Home", path: "/" },
  { icon: Mic2, label: "Reciters", path: "/reciters" },
  { icon: Library, label: "Library", path: "/library" },
  { icon: Download, label: "Downloads", path: "/downloads" },
];

const studyNav: NavItem[] = [
  { icon: BookOpen, label: "Read", path: "/read" },
  { icon: Sparkles, label: "Ask AI", path: "/ai" },
];

const moreNav: NavItem[] = [
  { icon: Settings, label: "Settings", path: "/settings" },
  { icon: HelpCircle, label: "Help", path: "/help" },
  { icon: Info, label: "About", path: "/about" },
  { icon: Mail, label: "Contact", path: "/contact" },
  { icon: HandHeart, label: "Donate", path: "/donate" },
];

const mobileTabs: NavItem[] = [
  { icon: Home, label: "Home", path: "/" },
  { icon: BookOpen, label: "Read", path: "/read" },
  { icon: Sparkles, label: "Ask AI", path: "/ai" },
  { icon: Library, label: "Library", path: "/library" },
  { icon: Download, label: "Downloads", path: "/downloads" },
];

const isActivePath = (pathname: string, path: string) =>
  path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);

// --- Top bar -------------------------------------------------------------------

const TopBar = ({ desktopOnly = false }: { desktopOnly?: boolean }) => {
  const { isExpanded, setIsExpanded, setSearchOpen } = useSidebar();

  return (
    <header className={cn("sticky top-0 z-50 h-14", desktopOnly ? "hidden md:flex" : "flex", " shrink-0 items-center gap-2 bg-background/95 px-2 backdrop-blur supports-[backdrop-filter]:bg-background/80 md:gap-4 md:px-4")}>
      <div className="flex items-center gap-1 md:w-56 md:shrink-0">
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          aria-label={isExpanded ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={isExpanded}
          className="hidden h-10 w-10 place-items-center rounded-full text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:grid"
        >
          <Menu className="h-5 w-5" />
        </button>
        <Link href="/" className="flex items-center rounded-lg px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="TilawaNow home">
          <Logo iconClassName="w-7 h-7 p-1" textClassName="font-semibold text-foreground text-[17px] tracking-tight" disableAnimation />
        </Link>
      </div>

      {/* Desktop: a search field that opens the search panel. */}
      <div className="hidden flex-1 justify-center md:flex">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex h-10 w-full max-w-xl items-center gap-3 rounded-full border border-border bg-muted/40 px-4 text-left text-sm text-muted-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Search className="h-4 w-4 shrink-0" />
          <span className="flex-1 truncate">Search surahs, verses or reciters</span>
          <kbd className="hidden rounded border border-border px-1.5 text-[11px] font-medium lg:inline">/</kbd>
        </button>
      </div>

      <div className="ml-auto flex items-center gap-1 md:ml-0 md:w-56 md:justify-end">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Search"
          className="grid h-10 w-10 place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:hidden"
        >
          <Search className="h-5 w-5" />
        </button>
        <Link
          href="/settings"
          aria-label="Settings"
          className="grid h-10 w-10 place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Settings className="h-5 w-5" />
        </Link>
      </div>
    </header>
  );
};

// --- Desktop sidebar ----------------------------------------------------------

const SidebarLink = ({ item, expanded }: { item: NavItem; expanded: boolean }) => {
  const pathname = usePathname() ?? "/";
  const { prefetchRoute } = usePrefetch();
  const active = isActivePath(pathname, item.path);
  const Icon = item.icon;

  return (
    <Link
      href={item.path}
      onMouseEnter={() => prefetchRoute(item.path)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center rounded-xl outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        expanded ? "h-10 gap-5 px-3 text-sm" : "h-16 flex-col justify-center gap-1.5 text-[10px]",
        active ? "bg-muted font-medium text-foreground" : "text-foreground/80 hover:bg-muted/60",
      )}
    >
      <Icon className={cn("h-5 w-5 shrink-0", active && "text-foreground")} strokeWidth={active ? 2.4 : 2} />
      <span className="truncate">{item.label}</span>
    </Link>
  );
};

const FollowingList = () => {
  const { following } = useUserData();
  const pathname = usePathname() ?? "/";
  if (!following.length) return null;
  return (
    <>
      <hr className="my-3 border-border" />
      <h2 className="px-3 pb-1 text-sm font-semibold text-foreground">Following</h2>
      <div className="space-y-0.5">
        {following.map((id) => {
          const active = pathname === `/reciters/${id}`;
          return (
            <Link
              key={id}
              href={`/reciters/${id}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-10 items-center gap-4 rounded-xl px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active ? "bg-muted font-medium" : "text-foreground/80 hover:bg-muted/60",
              )}
            >
              <ReciterAvatar reciterId={id} className="h-6 w-6" />
              <span className="truncate">{getReciterShortName(id)}</span>
            </Link>
          );
        })}
      </div>
    </>
  );
};

// Pages that only the wide panel lists; the narrow panel reaches them through
// "More". Settings is left out: it has its own button in the top bar.
const railMoreNav = moreNav.filter((item) => item.path !== "/settings");

const RailMoreMenu = () => {
  const pathname = usePathname() ?? "/";
  const active = railMoreNav.some((item) => isActivePath(pathname, item.path));
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className={cn(
          "flex h-16 w-full flex-col items-center justify-center gap-1.5 rounded-xl text-[10px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-muted",
          active ? "bg-muted font-medium text-foreground" : "text-foreground/80 hover:bg-muted/60",
        )}
      >
        <MoreHorizontal className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
        <span>More</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="end" sideOffset={8} className="w-48 rounded-xl p-1.5">
        {railMoreNav.map((item) => {
          const Icon = item.icon;
          const current = isActivePath(pathname, item.path);
          return (
            <DropdownMenuItem key={item.path} asChild className="h-10 gap-3 rounded-lg px-3 text-sm">
              <Link href={item.path} aria-current={current ? "page" : undefined} className={cn(current && "bg-muted font-medium")}>
                <Icon className="h-4 w-4" /> {item.label}
              </Link>
            </DropdownMenuItem>
          );
        })}
        <div className="mt-1 flex border-t border-border px-1 pt-1">
          {[["/privacy", "Privacy"], ["/terms", "Terms"], ["/funding-policy", "Funding"]].map(([href, label]) => (
            <DropdownMenuItem key={href} asChild className="rounded-md px-2 py-1.5 text-xs text-muted-foreground">
              <Link href={href}>{label}</Link>
            </DropdownMenuItem>
          ))}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const AppSidebar = ({ topOffset }: { topOffset: boolean }) => {
  // Both forms are always rendered; CSS (html[data-sidebar]) shows one, fades
  // between them and animates the width.
  return (
    <aside
      aria-label="Main navigation"
      className={cn(
        "app-sidebar sticky hidden shrink-0 overflow-y-auto overflow-x-hidden overscroll-contain scrollbar-hide md:block",
        topOffset ? "top-14 h-[calc(100dvh-3.5rem)]" : "top-0 h-dvh",
      )}
    >
      <div className="relative min-h-full">
        <nav className="sidebar-full flex min-h-full flex-col pb-4 pt-2">
          <div className="space-y-0.5">{primaryNav.map((item) => <SidebarLink key={item.path} item={item} expanded />)}</div>
          <FollowingList />
          <hr className="my-3 border-border" />
          <div className="space-y-0.5">{studyNav.map((item) => <SidebarLink key={item.path} item={item} expanded />)}</div>
          <hr className="my-3 border-border" />
          <div className="space-y-0.5">{moreNav.map((item) => <SidebarLink key={item.path} item={item} expanded />)}</div>
          <div className="mt-auto space-x-3 px-3 pt-6 text-xs text-muted-foreground">
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/terms" className="hover:text-foreground">Terms</Link>
            <Link href="/funding-policy" className="hover:text-foreground">Funding</Link>
            <p className="mt-2">Free and open source.</p>
          </div>
        </nav>
        <nav className="sidebar-rail space-y-0.5 pb-4 pt-1">
          {[primaryNav, studyNav].map((group, index) => (
            <div key={index} className="space-y-0.5">
              {index > 0 && <hr className="mx-3 my-2 border-border" />}
              {group.map((item) => <SidebarLink key={item.path} item={item} expanded={false} />)}
            </div>
          ))}
          <hr className="mx-3 my-2 border-border" />
          <RailMoreMenu />
        </nav>
      </div>
    </aside>
  );
};

// --- Mobile tabs ----------------------------------------------------------------

const MobileTabs = ({ docked }: { docked: boolean }) => {
  const pathname = usePathname() ?? "/";

  return (
    <nav
      aria-label="Main navigation"
      className={cn(
        "z-[100] flex h-16 items-stretch border-t border-border bg-background pb-[env(safe-area-inset-bottom)] md:hidden",
        docked ? "shrink-0" : "fixed inset-x-0 bottom-0",
      )}
    >
      {mobileTabs.map((item) => {
        const active = isActivePath(pathname, item.path);
        const Icon = item.icon;
        return (
          <Link
            key={item.path}
            href={item.path}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] outline-none focus-visible:bg-muted",
              active ? "font-medium text-foreground" : "text-muted-foreground",
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 2} />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};

// --- Layout ------------------------------------------------------------------------

interface MainLayoutProps {
  children: ReactNode;
  showSidebar?: boolean;
}

export const MainLayout = ({ children, showSidebar = true }: MainLayoutProps) => {
  const pathname = usePathname() ?? "/";
  const { isPlayerVisible: playerOpen, currentSurah } = useAudioPlayer();
  const watching = useWatchingSurah();
  // The mini player steps aside while its surah is open in Watch.
  const isPlayerVisible = playerOpen && watching !== currentSurah?.id;
  const { isKeyboardVisible, viewportHeight, viewportTop } = useVisualViewport();

  if (!showSidebar) {
    return <main className="min-h-screen">{children}</main>;
  }

  // The AI chat fills the screen and manages its own scrolling and header.
  const isFullViewportPage = pathname === "/ai";

  return (
    <div
      className={cn(
        "flex w-full flex-col bg-background selection:bg-primary/20",
        isFullViewportPage ? "fixed inset-0 overflow-hidden" : "min-h-[100dvh]",
      )}
      style={isFullViewportPage && viewportHeight ? { height: viewportHeight, top: viewportTop, bottom: "auto" } : undefined}
    >
      {/* On phones the AI page uses its own header; on wider screens the top bar
          stays, so the side panel can always be opened and closed. */}
      <TopBar desktopOnly={isFullViewportPage} />
      <div className={cn("flex flex-1", isFullViewportPage && "min-h-0")}>
        <AppSidebar topOffset />
        <main
          className={cn(
            // Clip anything wider than the screen, so a phone can't be dragged sideways.
            "relative flex min-w-0 flex-1 flex-col overflow-x-clip",
            isFullViewportPage
              ? "min-h-0 overflow-hidden"
              : isPlayerVisible ? "pb-[136px] md:pb-[88px]" : "pb-16 md:pb-0",
          )}
        >
          {children}
        </main>
      </div>
      {!isKeyboardVisible && <MobileTabs docked={isFullViewportPage} />}
      <GlobalSearch />
      <SaveToPlaylistDialog />
    </div>
  );
};

export { AppSidebar };
