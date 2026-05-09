import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useAuth } from "./auth-provider";
import { useLogout, useListNotifications, getListNotificationsQueryKey } from "@workspace/api-client-react";
import { Button } from "./ui/button";
import { useTheme } from "./theme-provider";
import { Home, Users, MessageCircle, Bell, Settings, LogOut, Shield, Moon, Sun } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "./ui/avatar";

export function Layout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const logout = useLogout();
  const { theme, setTheme } = useTheme();

  const { data: notifications } = useListNotifications({
    query: {
      enabled: !!user,
      queryKey: getListNotificationsQueryKey()
    }
  });

  const unreadCount = notifications?.filter(n => !n.isRead).length || 0;

  const handleLogout = () => {
    logout.mutate(undefined, {
      onSuccess: () => {
        setLocation("/login");
      }
    });
  };

  if (!user) return <>{children}</>;

  const getAvatarUrl = (name: string, url?: string | null) => {
    if (url) return url;
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="sticky top-0 z-50 w-full border-b bg-card shadow-sm h-14 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold text-xl">
            C
          </div>
          <span className="text-xl font-bold hidden sm:inline-block">Connectly</span>
        </div>
        
        <nav className="flex items-center justify-center flex-1 max-w-2xl px-4 gap-1">
          <Link href="/">
            <Button variant="ghost" size="icon" className="w-12 h-12 rounded-xl">
              <Home className="w-6 h-6" />
            </Button>
          </Link>
          <Link href="/friends">
            <Button variant="ghost" size="icon" className="w-12 h-12 rounded-xl">
              <Users className="w-6 h-6" />
            </Button>
          </Link>
          <Link href="/messages">
            <Button variant="ghost" size="icon" className="w-12 h-12 rounded-xl relative">
              <MessageCircle className="w-6 h-6" />
            </Button>
          </Link>
          <Link href="/notifications">
            <Button variant="ghost" size="icon" className="w-12 h-12 rounded-xl relative">
              <Bell className="w-6 h-6" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-4 h-4 bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center rounded-full">
                  {unreadCount}
                </span>
              )}
            </Button>
          </Link>
          {user.isAdmin && (
            <Link href="/admin">
              <Button variant="ghost" size="icon" className="w-12 h-12 rounded-xl">
                <Shield className="w-6 h-6" />
              </Button>
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="rounded-full bg-secondary text-secondary-foreground"
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </Button>
          <Link href={`/profile/${user.id}`}>
            <Button variant="ghost" className="rounded-full px-2 gap-2 bg-secondary text-secondary-foreground hover:bg-secondary/80">
              <Avatar className="w-8 h-8">
                <AvatarImage src={getAvatarUrl(user.name, user.avatarUrl)} />
                <AvatarFallback>{user.name[0]}</AvatarFallback>
              </Avatar>
              <span className="hidden md:inline font-medium">{user.name}</span>
            </Button>
          </Link>
          <Button variant="ghost" size="icon" onClick={handleLogout} className="rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80">
            <LogOut className="w-5 h-5" />
          </Button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto w-full grid grid-cols-1 md:grid-cols-[280px_1fr] lg:grid-cols-[280px_1fr_320px] gap-6 p-4">
        {/* Left Sidebar */}
        <aside className="hidden md:flex flex-col gap-2 sticky top-20 h-[calc(100vh-5rem)] overflow-y-auto pb-4">
          <Link href={`/profile/${user.id}`}>
            <Button variant="ghost" className="w-full justify-start gap-3 h-12 text-base">
              <Avatar className="w-8 h-8">
                <AvatarImage src={getAvatarUrl(user.name, user.avatarUrl)} />
                <AvatarFallback>{user.name[0]}</AvatarFallback>
              </Avatar>
              {user.name}
            </Button>
          </Link>
          <Link href="/friends">
            <Button variant="ghost" className="w-full justify-start gap-3 h-12 text-base">
              <Users className="w-6 h-6 text-blue-500" /> Friends
            </Button>
          </Link>
          <Link href="/settings">
            <Button variant="ghost" className="w-full justify-start gap-3 h-12 text-base">
              <Settings className="w-6 h-6 text-gray-500" /> Settings
            </Button>
          </Link>
        </aside>

        {/* Main Content */}
        <div className="flex flex-col gap-6">
          {children}
        </div>

        {/* Right Sidebar (optional based on screen size) */}
        <aside className="hidden lg:flex flex-col gap-4 sticky top-20 h-[calc(100vh-5rem)] overflow-y-auto pb-4">
          <div className="font-semibold text-muted-foreground text-sm uppercase tracking-wider mb-2">Contacts</div>
          {/* Contacts list would go here */}
          <div className="text-sm text-muted-foreground">Online friends will appear here.</div>
        </aside>
      </main>
    </div>
  );
}
