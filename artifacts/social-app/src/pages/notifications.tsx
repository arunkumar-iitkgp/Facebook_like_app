import { useAuth } from "@/components/auth-provider";
import { 
  useListNotifications, getListNotificationsQueryKey,
  useMarkAllNotificationsRead,
  useMarkNotificationRead
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { formatDistanceToNow } from "date-fns";
import { Heart, MessageSquare, UserPlus, CheckCheck } from "lucide-react";
import { Link } from "wouter";

export default function Notifications() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: notifications } = useListNotifications({
    query: {
      enabled: !!user,
      queryKey: getListNotificationsQueryKey()
    }
  });

  const markAllRead = useMarkAllNotificationsRead();
  const markRead = useMarkNotificationRead();

  const handleMarkAllRead = () => {
    markAllRead.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
      }
    });
  };

  const handleNotificationClick = (id: number, isRead: boolean) => {
    if (!isRead) {
      markRead.mutate({ notificationId: id }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey() });
        }
      });
    }
  };

  const getAvatarUrl = (name: string, url?: string | null) => {
    if (url) return url;
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'LIKE': return <Heart className="w-5 h-5 text-white fill-white" />;
      case 'COMMENT': return <MessageSquare className="w-5 h-5 text-white fill-white" />;
      case 'FRIEND_REQUEST': return <UserPlus className="w-5 h-5 text-white" />;
      default: return null;
    }
  };

  const getIconBg = (type: string) => {
    switch (type) {
      case 'LIKE': return 'bg-red-500';
      case 'COMMENT': return 'bg-green-500';
      case 'FRIEND_REQUEST': return 'bg-blue-500';
      default: return 'bg-gray-500';
    }
  };

  return (
    <div className="w-full max-w-3xl mx-auto space-y-4 bg-card rounded-xl p-4 sm:p-6 shadow-sm border border-border">
      <div className="flex items-center justify-between pb-4 border-b">
        <h1 className="text-2xl font-bold">Notifications</h1>
        {notifications?.some(n => !n.isRead) && (
          <Button variant="ghost" className="text-primary hover:bg-secondary" onClick={handleMarkAllRead}>
            <CheckCheck className="w-4 h-4 mr-2" /> Mark all as read
          </Button>
        )}
      </div>

      <div className="space-y-2">
        {notifications?.length === 0 ? (
          <div className="text-center p-8 text-muted-foreground">
            You have no notifications right now.
          </div>
        ) : (
          notifications?.map(n => (
            <Link key={n.id} href={n.type === 'FRIEND_REQUEST' ? '/friends' : (n.postId ? `/#post-${n.postId}` : '#')}>
              <div 
                className={`flex items-center gap-4 p-3 rounded-lg cursor-pointer transition-colors ${!n.isRead ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-secondary'}`}
                onClick={() => handleNotificationClick(n.id, n.isRead)}
              >
                <div className="relative">
                  <Avatar className="w-14 h-14">
                    <AvatarImage src={getAvatarUrl(n.actorName || "User", n.actorAvatarUrl)} />
                    <AvatarFallback>{n.actorName?.[0]}</AvatarFallback>
                  </Avatar>
                  <div className={`absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center border-2 border-background ${getIconBg(n.type)}`}>
                    {getIcon(n.type)}
                  </div>
                </div>
                
                <div className="flex-1">
                  <p className={`text-[15px] ${!n.isRead ? 'font-semibold' : ''}`}>
                    <span className="font-bold">{n.actorName}</span> {n.message}
                  </p>
                  <p className={`text-sm ${!n.isRead ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
                    {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                  </p>
                </div>
                
                {!n.isRead && <div className="w-3 h-3 bg-primary rounded-full shrink-0" />}
              </div>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
