import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { 
  useGetAdminStats, getGetAdminStatsQueryKey,
  useListAdminUsers, getListAdminUsersQueryKey,
  useListAdminPosts, getListAdminPostsQueryKey,
  useBanUser,
  useDeletePost
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Users, FileText, Ban, Trash2, ShieldAlert } from "lucide-react";
import { useLocation } from "wouter";
import { formatDistanceToNow } from "date-fns";

export default function Admin() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  if (user && !user.isAdmin) {
    setLocation("/");
    return null;
  }

  const { data: stats } = useGetAdminStats({
    query: {
      enabled: !!user?.isAdmin,
      queryKey: getGetAdminStatsQueryKey()
    }
  });

  const { data: users } = useListAdminUsers(undefined, {
    query: {
      enabled: !!user?.isAdmin,
      queryKey: getListAdminUsersQueryKey()
    }
  });

  const { data: posts } = useListAdminPosts(undefined, {
    query: {
      enabled: !!user?.isAdmin,
      queryKey: getListAdminPostsQueryKey()
    }
  });

  const banUser = useBanUser();
  const deletePost = useDeletePost();

  const handleBan = (userId: number, currentBanned: boolean) => {
    banUser.mutate(
      { userId, data: { banned: !currentBanned } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAdminUsersQueryKey() });
        }
      }
    );
  };

  const handleDeletePost = (postId: number) => {
    deletePost.mutate(
      { postId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAdminPostsQueryKey() });
        }
      }
    );
  };

  const getAvatarUrl = (name: string, url?: string | null) => {
    if (url) return url;
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3 border-b pb-4">
        <ShieldAlert className="w-8 h-8 text-primary" />
        <h1 className="text-3xl font-bold">Admin Dashboard</h1>
      </div>

      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Users</p>
                <h3 className="text-2xl font-bold">{stats.totalUsers}</h3>
              </div>
              <Users className="w-8 h-8 text-blue-500 opacity-80" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Total Posts</p>
                <h3 className="text-2xl font-bold">{stats.totalPosts}</h3>
              </div>
              <FileText className="w-8 h-8 text-green-500 opacity-80" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">New Users (Today)</p>
                <h3 className="text-2xl font-bold">{stats.newUsersToday}</h3>
              </div>
              <Users className="w-8 h-8 text-purple-500 opacity-80" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">Banned</p>
                <h3 className="text-2xl font-bold">{stats.bannedUsers || 0}</h3>
              </div>
              <Ban className="w-8 h-8 text-destructive opacity-80" />
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Recent Users</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {users?.map(u => (
              <div key={u.id} className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarImage src={getAvatarUrl(u.name, u.avatarUrl)} />
                    <AvatarFallback>{u.name[0]}</AvatarFallback>
                  </Avatar>
                  <div>
                    <p className="font-semibold">{u.name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </div>
                </div>
                <Button 
                  variant={u.isBanned ? "outline" : "destructive"} 
                  size="sm"
                  onClick={() => handleBan(u.id, !!u.isBanned)}
                  disabled={u.isAdmin}
                >
                  {u.isBanned ? "Unban" : "Ban"}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Posts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {posts?.map(p => (
              <div key={p.id} className="flex flex-col gap-2 p-3 border rounded-lg">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Avatar className="w-6 h-6">
                      <AvatarImage src={getAvatarUrl(p.authorName || "User", p.authorAvatarUrl)} />
                      <AvatarFallback>{p.authorName?.[0]}</AvatarFallback>
                    </Avatar>
                    <p className="font-medium text-sm">{p.authorName}</p>
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(p.createdAt), { addSuffix: true })}
                    </span>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDeletePost(p.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-sm truncate">{p.content}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
