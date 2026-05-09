import { useState, useRef, useEffect } from "react";
import { useAuth } from "@/components/auth-provider";
import { 
  useListConversations, getListConversationsQueryKey,
  useListMessages, getListMessagesQueryKey,
  useSendMessage,
  useStartConversation
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Send, Phone, Video, Info } from "lucide-react";
import { format } from "date-fns";

export default function Messages() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: conversations } = useListConversations(undefined, {
    query: {
      enabled: !!user,
      queryKey: getListConversationsQueryKey(),
      refetchInterval: 5000
    }
  });

  const { data: messages } = useListMessages(activeConvId!, undefined, {
    query: {
      enabled: !!activeConvId,
      queryKey: getListMessagesQueryKey(activeConvId!),
      refetchInterval: 3000
    }
  });

  const sendMessage = useSendMessage();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !activeConvId) return;

    sendMessage.mutate(
      { conversationId: activeConvId, data: { content: message } },
      {
        onSuccess: () => {
          setMessage("");
          queryClient.invalidateQueries({ queryKey: getListMessagesQueryKey(activeConvId) });
          queryClient.invalidateQueries({ queryKey: getListConversationsQueryKey() });
        }
      }
    );
  };

  const getAvatarUrl = (name: string, url?: string | null) => {
    if (url) return url;
    return `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(name)}`;
  };

  const activeConv = conversations?.find(c => c.id === activeConvId);

  return (
    <div className="w-full h-[calc(100vh-8rem)] bg-card border rounded-xl overflow-hidden flex shadow-sm">
      {/* Sidebar */}
      <div className="w-[320px] border-r flex flex-col h-full bg-background">
        <div className="p-4 border-b font-bold text-xl flex items-center justify-between">
          Chats
        </div>
        <div className="overflow-y-auto flex-1 p-2 space-y-1">
          {conversations?.map(conv => (
            <div 
              key={conv.id}
              onClick={() => setActiveConvId(conv.id)}
              className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${activeConvId === conv.id ? 'bg-secondary' : 'hover:bg-secondary/50'}`}
            >
              <Avatar className="w-12 h-12">
                <AvatarImage src={getAvatarUrl(conv.otherUserName || "User", conv.otherUserAvatarUrl)} />
                <AvatarFallback>{conv.otherUserName?.[0]}</AvatarFallback>
              </Avatar>
              <div className="flex-1 overflow-hidden">
                <div className="flex justify-between items-center">
                  <h4 className="font-semibold truncate">{conv.otherUserName}</h4>
                  {conv.lastMessageAt && (
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(conv.lastMessageAt), 'h:mm a')}
                    </span>
                  )}
                </div>
                <p className={`text-sm truncate ${conv.unreadCount ? 'font-semibold text-foreground' : 'text-muted-foreground'}`}>
                  {conv.lastMessage || "Started conversation"}
                </p>
              </div>
              {!!conv.unreadCount && (
                <div className="w-3 h-3 bg-primary rounded-full"></div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full bg-background">
        {activeConv ? (
          <>
            <div className="p-4 border-b flex items-center justify-between shadow-sm z-10 bg-card">
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarImage src={getAvatarUrl(activeConv.otherUserName || "User", activeConv.otherUserAvatarUrl)} />
                  <AvatarFallback>{activeConv.otherUserName?.[0]}</AvatarFallback>
                </Avatar>
                <div>
                  <h3 className="font-semibold">{activeConv.otherUserName}</h3>
                  <p className="text-xs text-muted-foreground">Active now</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-primary">
                <Button variant="ghost" size="icon" className="rounded-full hover:bg-secondary">
                  <Phone className="w-5 h-5" />
                </Button>
                <Button variant="ghost" size="icon" className="rounded-full hover:bg-secondary">
                  <Video className="w-5 h-5" />
                </Button>
                <Button variant="ghost" size="icon" className="rounded-full hover:bg-secondary">
                  <Info className="w-5 h-5" />
                </Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages?.map((msg, i) => {
                const isMe = msg.senderId === user?.id;
                const showAvatar = !isMe && (i === messages.length - 1 || messages[i + 1].senderId !== msg.senderId);
                return (
                  <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'} group`}>
                    {!isMe && (
                      <div className="w-8 mr-2 flex items-end">
                        {showAvatar && (
                          <Avatar className="w-8 h-8">
                            <AvatarImage src={getAvatarUrl(msg.senderName || "User", msg.senderAvatarUrl)} />
                            <AvatarFallback>{msg.senderName?.[0]}</AvatarFallback>
                          </Avatar>
                        )}
                      </div>
                    )}
                    <div className={`max-w-[70%] px-4 py-2 rounded-2xl ${isMe ? 'bg-primary text-primary-foreground rounded-br-sm' : 'bg-secondary text-secondary-foreground rounded-bl-sm'}`}>
                      <p>{msg.content}</p>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-4 bg-card border-t">
              <form onSubmit={handleSend} className="flex gap-2 items-center">
                <Input
                  placeholder="Aa"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="rounded-full bg-secondary border-0 h-10 px-4 focus-visible:ring-0"
                />
                <Button type="submit" size="icon" className="rounded-full w-10 h-10 shrink-0" disabled={!message.trim() || sendMessage.isPending}>
                  <Send className="w-4 h-4" />
                </Button>
              </form>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
            <div className="w-24 h-24 bg-secondary rounded-full flex items-center justify-center mb-4">
              <Send className="w-10 h-10 text-primary" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">Your Messages</h2>
            <p>Select a chat or start a new conversation</p>
          </div>
        )}
      </div>
    </div>
  );
}
