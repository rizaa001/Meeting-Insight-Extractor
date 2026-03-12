import { useState } from "react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Video,
  Upload,
  CheckSquare,
  Search,
  Menu,
  X,
  Mic,
  LogOut,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { useSearchMeetings } from "@workspace/api-client-react";
import { useDebounce } from "@/hooks/use-debounce";
import { Badge } from "@/components/ui/badge";
import { formatTimeAgo } from "@/lib/utils";
import { useAuth } from "@workspace/replit-auth-web";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/meetings", label: "Meetings", icon: Video },
  { href: "/upload", label: "Upload Meeting", icon: Upload },
  { href: "/action-items", label: "Action Items", icon: CheckSquare },
];

function SearchOverlay({ query, onClose }: { query: string; onClose: () => void }) {
  const { data } = useSearchMeetings({ q: query }, { enabled: query.length > 1 });
  const [, navigate] = useLocation();

  if (!data || query.length < 2) return null;
  const total = (data.meetings?.length ?? 0) + (data.actionItems?.length ?? 0);
  if (total === 0) return (
    <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg shadow-lg z-50 p-4">
      <p className="text-sm text-muted-foreground">No results found</p>
    </div>
  );

  return (
    <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg shadow-lg z-50 overflow-hidden">
      {data.meetings && data.meetings.length > 0 && (
        <div>
          <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">
            Meetings ({data.meetings.length})
          </p>
          {data.meetings.map((m) => (
            <button
              key={m.id}
              onClick={() => { navigate(`/meetings/${m.id}`); onClose(); }}
              className="w-full text-left px-3 py-2 hover:bg-accent transition-colors"
            >
              <p className="text-sm font-medium text-foreground truncate">{m.title}</p>
              <p className="text-xs text-muted-foreground">{formatTimeAgo(m.createdAt)}</p>
            </button>
          ))}
        </div>
      )}
      {data.actionItems && data.actionItems.length > 0 && (
        <div>
          <p className="px-3 py-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-t border-border">
            Action Items ({data.actionItems.length})
          </p>
          {data.actionItems.map((a) => (
            <button
              key={a.id}
              onClick={() => { navigate(`/meetings/${a.meetingId}`); onClose(); }}
              className="w-full text-left px-3 py-2 hover:bg-accent transition-colors"
            >
              <p className="text-sm font-medium text-foreground truncate">{a.task}</p>
              {a.assignedTo && <p className="text-xs text-muted-foreground">{a.assignedTo}</p>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const debouncedSearch = useDebounce(searchQuery, 300);
  const { user, logout } = useAuth();
  const displayName = user?.firstName ? `${user.firstName}${user.lastName ? " " + user.lastName : ""}` : (user?.email ?? "User");
  const initials = displayName.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 w-64 bg-sidebar border-r border-sidebar-border flex flex-col transition-transform duration-200",
          "lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex items-center gap-3 px-4 py-5 border-b border-sidebar-border">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Mic className="w-4 h-4 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-sm font-bold text-sidebar-foreground">Meeting Insight</h1>
            <p className="text-xs text-muted-foreground">Extractor</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ href, label, icon: Icon }) => {
            const isActive = href === "/" ? location === "/" : location.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  isActive
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                )}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="px-3 py-4 border-t border-sidebar-border">
          <div className="flex items-center gap-3">
            <Avatar className="w-8 h-8 flex-shrink-0">
              {user?.profileImageUrl && <AvatarImage src={user.profileImageUrl} alt={displayName} />}
              <AvatarFallback className="text-xs bg-primary text-primary-foreground">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-sidebar-foreground truncate">{displayName}</p>
              {user?.email && <p className="text-xs text-muted-foreground truncate">{user.email}</p>}
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="w-7 h-7 flex-shrink-0 text-muted-foreground hover:text-foreground"
              onClick={logout}
              title="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="flex items-center gap-4 px-4 lg:px-6 py-3 border-b border-border bg-card">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="lg:hidden p-1 rounded hover:bg-accent"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <Input
              type="search"
              placeholder="Search meetings, action items..."
              className="pl-9 bg-background"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
            />
            {searchFocused && debouncedSearch.length >= 2 && (
              <SearchOverlay query={debouncedSearch} onClose={() => { setSearchQuery(""); setSearchFocused(false); }} />
            )}
          </div>
        </header>

        <main className="flex-1 overflow-auto p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
