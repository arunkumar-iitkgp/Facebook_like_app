import { useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { 
  useListFriends, getListFriendsQueryKey,
  useListFriendRequests, getListFriendRequestsQueryKey,
  useGetFriendSuggestions, getGetFriendSuggestionsQueryKey,
  useAcceptFriendRequest,
  useDeclineFriendRequest,
  useSendFriendRequest,
  useRemoveFriend
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { UserPlus, UserMinus, UserCheck, X } from "lucide-react";
import { Link } from "wouter";

export default function Friends() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: friends } = useListFriends(undefined, {
    query: { enabled: !!user, queryKey: getListFriendsQueryKey() }
  });

  const { data: requests } = useListFriendRequests(undefined, {
    query: { enabled: !!user, queryKey: getListFriendRequestsQueryKey() }
  });

  const { data: suggestions } = useGetFriendSuggestions(undefined, {
    query: { enabled: !!user, queryKey: getGetFriendSuggestionsQueryKey() }
  });

  const acceptRequest = useAcceptFriendRequest();
  const declineRequest = useDeclineFriendRequest();
  const sendRequest = useSendFriendRequest();
  const removeFriend = useRemoveFriend();

  const handleAccept = (requestId: number) => {
    acceptRequest.mutate(
      { requestId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListFriendRequestsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListFriendsQueryKey() });
        }
      }
    );
  };

  const handleDecline = (requestId: number) => {
    declineRequest.mutate(
      { requestId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListFriendRequestsQueryKey() });
        }
      }
    );
  };

  const handleAdd = (userId: number) => {
    sendRequest.mutate(
      { data: { receiverId: userId } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetFriendSuggestionsQueryKey() });
        }
      }
    );
  };

  const handleRemove = (userId: number) => {
    removeFriend.mutate(
      { friendId: userId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListFriendsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetFriendSuggestionsQueryKey() });
        }
      }
    );
  };

  const getAvatarUrl = (name: string, url?: string | null) => {
    if (url) return url;
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      
      {requests && requests.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold">Friend Requests</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {requests.map(req => (
              <Card key={req.id}>
                <CardContent className="p-4 flex flex-col items-center text-center gap-3">
                  <Avatar className="w-20 h-20">
                    <AvatarImage src={getAvatarUrl(req.senderName || "User", req.senderAvatarUrl)} />
                    <AvatarFallback>{req.senderName?.[0]}</AvatarFallback>
                  </Avatar>
                  <div className="font-semibold">{req.senderName}</div>
                  <div className="flex w-full gap-2 mt-2">
                    <Button className="flex-1 bg-primary text-white hover:bg-primary/90" onClick={() => handleAccept(req.id)}>
                      Confirm
                    </Button>
                    <Button variant="secondary" className="flex-1" onClick={() => handleDecline(req.id)}>
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {suggestions && suggestions.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold">People You May Know</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {suggestions.map(sug => (
              <Card key={sug.id}>
                <CardContent className="p-4 flex flex-col items-center text-center gap-3">
                  <Link href={`/profile/${sug.id}`}>
                    <Avatar className="w-20 h-20 cursor-pointer">
                      <AvatarImage src={getAvatarUrl(sug.name, sug.avatarUrl)} />
                      <AvatarFallback>{sug.name[0]}</AvatarFallback>
                    </Avatar>
                  </Link>
                  <Link href={`/profile/${sug.id}`}>
                    <div className="font-semibold cursor-pointer hover:underline">{sug.name}</div>
                  </Link>
                  <div className="flex w-full mt-2">
                    <Button className="w-full gap-2" variant="secondary" onClick={() => handleAdd(sug.id)}>
                      <UserPlus className="w-4 h-4" /> Add Friend
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <h2 className="text-xl font-bold">All Friends</h2>
        {friends && friends.length === 0 ? (
          <p className="text-muted-foreground">No friends yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {friends?.map(friend => (
              <Card key={friend.id} className="flex items-center p-4 gap-4">
                <Link href={`/profile/${friend.id}`}>
                  <Avatar className="w-16 h-16 cursor-pointer">
                    <AvatarImage src={getAvatarUrl(friend.name, friend.avatarUrl)} />
                    <AvatarFallback>{friend.name[0]}</AvatarFallback>
                  </Avatar>
                </Link>
                <div className="flex-1">
                  <Link href={`/profile/${friend.id}`}>
                    <h3 className="font-semibold cursor-pointer hover:underline">{friend.name}</h3>
                  </Link>
                </div>
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" onClick={() => handleRemove(friend.id)}>
                  <UserMinus className="w-5 h-5" />
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
