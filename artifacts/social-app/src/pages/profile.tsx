import { useAuth } from "@/components/auth-provider";
import { useGetUser, getGetUserQueryKey, useGetUserPosts, getGetUserPostsQueryKey, useSendFriendRequest, useRemoveFriend, useGetFeed } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MapPin, Link as LinkIcon, Calendar, UserPlus, UserMinus, MessageCircle, Edit } from "lucide-react";
import { format } from "date-fns";
import { Link } from "wouter";

export default function Profile({ userId }: { userId: string }) {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const parsedId = parseInt(userId);
  const isMe = currentUser?.id === parsedId;

  const { data: profile } = useGetUser(parsedId, {
    query: { enabled: !!parsedId, queryKey: getGetUserQueryKey(parsedId) }
  });

  const { data: posts } = useGetUserPosts(parsedId, {
    query: { enabled: !!parsedId, queryKey: getGetUserPostsQueryKey(parsedId) }
  });

  const sendRequest = useSendFriendRequest();
  const removeFriend = useRemoveFriend();

  const handleAddFriend = () => {
    sendRequest.mutate({ data: { receiverId: parsedId } }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetUserQueryKey(parsedId) })
    });
  };

  const handleRemoveFriend = () => {
    removeFriend.mutate({ friendId: parsedId }, {
      onSuccess: () => queryClient.invalidateQueries({ queryKey: getGetUserQueryKey(parsedId) })
    });
  };

  const getAvatarUrl = (name: string, url?: string | null) => {
    if (url) return url;
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;
  };

  if (!profile) return <div className="p-8 text-center">Loading...</div>;

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-4">
      {/* Cover & Header */}
      <Card className="overflow-hidden border-0 shadow-sm bg-card rounded-b-xl rounded-t-none md:rounded-t-xl -mt-4 md:mt-0">
        <div className="h-48 md:h-80 w-full bg-gradient-to-r from-blue-400 to-primary relative overflow-hidden">
          {profile.coverUrl && <img src={profile.coverUrl} className="w-full h-full object-cover" alt="Cover" />}
        </div>
        <div className="px-4 md:px-8 pb-4">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end -mt-16 md:-mt-12 gap-4">
            <div className="flex flex-col md:flex-row items-center md:items-end gap-4 z-10 w-full md:w-auto">
              <Avatar className="w-32 h-32 md:w-40 md:h-40 border-4 border-card bg-card shadow-sm">
                <AvatarImage src={getAvatarUrl(profile.name, profile.avatarUrl)} />
                <AvatarFallback className="text-4xl">{profile.name[0]}</AvatarFallback>
              </Avatar>
              <div className="text-center md:text-left pb-2 w-full md:w-auto">
                <h1 className="text-3xl font-bold">{profile.name}</h1>
                <p className="font-medium text-muted-foreground">{profile.friendCount} friends</p>
              </div>
            </div>
            
            <div className="flex gap-2 w-full md:w-auto justify-center md:justify-end pb-2">
              {isMe ? (
                <>
                  <Button variant="secondary" className="gap-2 font-medium">
                    <Edit className="w-4 h-4" /> Edit profile
                  </Button>
                </>
              ) : (
                <>
                  {profile.friendStatus === 'FRIENDS' && (
                    <Button variant="secondary" onClick={handleRemoveFriend} className="gap-2 font-medium">
                      <UserMinus className="w-4 h-4" /> Friends
                    </Button>
                  )}
                  {profile.friendStatus === 'PENDING' && (
                    <Button variant="secondary" disabled className="gap-2 font-medium">
                      <UserPlus className="w-4 h-4" /> Request Sent
                    </Button>
                  )}
                  {profile.friendStatus === 'NONE' && (
                    <Button onClick={handleAddFriend} className="gap-2 font-medium">
                      <UserPlus className="w-4 h-4" /> Add Friend
                    </Button>
                  )}
                  <Button variant="secondary" className="gap-2 font-medium">
                    <MessageCircle className="w-4 h-4" /> Message
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-[360px_1fr] gap-4 items-start">
        {/* Intro */}
        <div className="flex flex-col gap-4">
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-2">
              <h2 className="text-xl font-bold">Intro</h2>
            </CardHeader>
            <CardContent className="space-y-4">
              {profile.bio && <p className="text-center text-[15px]">{profile.bio}</p>}
              
              <div className="space-y-3 pt-2">
                {profile.location && (
                  <div className="flex items-center gap-3 text-[15px] text-muted-foreground">
                    <MapPin className="w-5 h-5" /> Lives in <span className="font-semibold text-foreground">{profile.location}</span>
                  </div>
                )}
                {profile.website && (
                  <div className="flex items-center gap-3 text-[15px] text-muted-foreground">
                    <LinkIcon className="w-5 h-5" /> <a href={profile.website} className="text-primary hover:underline" target="_blank" rel="noreferrer">{profile.website.replace(/^https?:\/\//, '')}</a>
                  </div>
                )}
                <div className="flex items-center gap-3 text-[15px] text-muted-foreground">
                  <Calendar className="w-5 h-5" /> Joined {format(new Date(profile.createdAt), 'MMMM yyyy')}
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Photos/Friends placeholders */}
          <Card className="border-0 shadow-sm">
            <CardContent className="p-4">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold hover:underline cursor-pointer">Friends</h2>
                <Button variant="link" className="text-primary h-auto p-0">See all friends</Button>
              </div>
              <p className="text-sm text-muted-foreground">{profile.friendCount} friends</p>
            </CardContent>
          </Card>
        </div>

        {/* Posts */}
        <div className="flex flex-col gap-4">
          {posts?.map(post => (
            <Card key={post.id} className="shadow-sm border-0">
              <CardHeader className="p-4 pb-2 flex flex-row items-center gap-3">
                <Avatar className="w-10 h-10">
                  <AvatarImage src={getAvatarUrl(post.authorName || "User", post.authorAvatarUrl)} />
                  <AvatarFallback>{post.authorName?.[0]}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col">
                  <span className="font-semibold text-[15px]">{post.authorName}</span>
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(post.createdAt), 'MMMM d')}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <p className="text-[15px] whitespace-pre-wrap">{post.content}</p>
                {post.imageUrl && (
                  <div className="mt-3 -mx-4">
                    <img src={post.imageUrl} alt="Post content" className="w-full h-auto" />
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
          {posts?.length === 0 && (
            <Card className="p-8 text-center text-muted-foreground shadow-sm border-0">
              No posts available.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
