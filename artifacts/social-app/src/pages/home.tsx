import { useState } from "react";
import { useGetFeed, getGetFeedQueryKey, useCreatePost, useTogglePostLike } from "@workspace/api-client-react";
import { useAuth } from "@/components/auth-provider";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ThumbsUp, MessageSquare, Share2, Image as ImageIcon } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";

export default function Home() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [content, setContent] = useState("");
  
  const { data: posts, isLoading } = useGetFeed({
    query: {
      enabled: true,
      queryKey: getGetFeedQueryKey(),
      refetchInterval: 15000
    }
  });

  const createPost = useCreatePost();
  const toggleLike = useTogglePostLike();

  const handlePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    
    createPost.mutate(
      { data: { content } },
      {
        onSuccess: () => {
          setContent("");
          queryClient.invalidateQueries({ queryKey: getGetFeedQueryKey() });
        }
      }
    );
  };

  const handleLike = (postId: number) => {
    toggleLike.mutate(
      { postId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetFeedQueryKey() });
        }
      }
    );
  };

  const getAvatarUrl = (name: string, url?: string | null) => {
    if (url) return url;
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;
  };

  return (
    <div className="w-full max-w-[680px] mx-auto space-y-4">
      {/* Create Post */}
      <Card className="shadow-sm border-0">
        <CardContent className="p-4">
          <div className="flex gap-3">
            <Avatar className="w-10 h-10">
              <AvatarImage src={getAvatarUrl(user?.name || "User", user?.avatarUrl)} />
              <AvatarFallback>{user?.name?.[0] || "U"}</AvatarFallback>
            </Avatar>
            <form onSubmit={handlePost} className="flex-1 flex gap-2">
              <Input
                placeholder={`What's on your mind, ${user?.name}?`}
                className="rounded-full bg-secondary/50 border-0 h-10 px-4 focus-visible:ring-1 focus-visible:ring-primary/30"
                value={content}
                onChange={(e) => setContent(e.target.value)}
              />
              <Button type="submit" disabled={!content.trim() || createPost.isPending}>
                Post
              </Button>
            </form>
          </div>
          <div className="border-t mt-4 pt-3 flex">
            <Button variant="ghost" className="flex-1 text-muted-foreground gap-2 font-medium">
              <ImageIcon className="text-green-500 w-5 h-5" /> Photo/video
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Feed */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="text-center p-8 text-muted-foreground">Loading posts...</div>
        ) : posts?.length === 0 ? (
          <Card className="p-8 text-center text-muted-foreground shadow-sm border-0">
            No posts yet. Be the first to share something!
          </Card>
        ) : (
          posts?.map((post) => (
            <Card key={post.id} className="shadow-sm border-0 overflow-hidden">
              <CardHeader className="p-4 pb-2 flex flex-row items-center gap-3">
                <Avatar className="w-10 h-10 cursor-pointer">
                  <AvatarImage src={getAvatarUrl(post.authorName || "User", post.authorAvatarUrl)} />
                  <AvatarFallback>{post.authorName?.[0] || "U"}</AvatarFallback>
                </Avatar>
                <div className="flex flex-col flex-1">
                  <span className="font-semibold text-[15px] hover:underline cursor-pointer">{post.authorName}</span>
                  <span className="text-xs text-muted-foreground hover:underline cursor-pointer">
                    {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="px-4 pb-3">
                <p className="text-[15px] whitespace-pre-wrap">{post.content}</p>
                {post.imageUrl && (
                  <div className="mt-3 -mx-4">
                    <img src={post.imageUrl} alt="Post content" className="w-full h-auto max-h-[500px] object-cover" />
                  </div>
                )}
              </CardContent>
              
              <div className="px-4 py-2 flex items-center justify-between text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  {post.likeCount > 0 && (
                    <>
                      <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center">
                        <ThumbsUp className="w-2.5 h-2.5 text-white fill-white" />
                      </div>
                      <span>{post.likeCount}</span>
                    </>
                  )}
                </div>
                <div className="flex gap-3">
                  {post.commentCount > 0 && <span>{post.commentCount} comments</span>}
                </div>
              </div>
              
              <div className="px-4 border-t border-border/50">
                <div className="flex py-1">
                  <Button 
                    variant="ghost" 
                    className={`flex-1 gap-2 font-medium ${post.isLikedByMe ? 'text-primary' : 'text-muted-foreground hover:bg-secondary'}`}
                    onClick={() => handleLike(post.id)}
                  >
                    <ThumbsUp className={`w-5 h-5 ${post.isLikedByMe ? 'fill-primary' : ''}`} /> 
                    Like
                  </Button>
                  <Button variant="ghost" className="flex-1 text-muted-foreground gap-2 font-medium hover:bg-secondary">
                    <MessageSquare className="w-5 h-5" /> Comment
                  </Button>
                  <Button variant="ghost" className="flex-1 text-muted-foreground gap-2 font-medium hover:bg-secondary">
                    <Share2 className="w-5 h-5" /> Share
                  </Button>
                </div>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
