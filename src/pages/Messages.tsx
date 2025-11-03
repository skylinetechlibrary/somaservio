import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { toast } from "sonner";
import { ArrowLeft, Send } from "lucide-react";
import { Link } from "react-router-dom";
import Navigation from "@/components/Navigation";
import VerifiedBadge from "@/components/VerifiedBadge";

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

interface Conversation {
  user_id: string;
  last_message: string;
  last_message_time: string;
  unread_count: number;
  profile: {
    first_name: string;
    last_name: string;
    avatar_url: string | null;
    is_verified: boolean;
  };
}

const Messages = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const recipientId = searchParams.get("user");

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedConversation, setSelectedConversation] = useState<string | null>(recipientId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [recipientProfile, setRecipientProfile] = useState<any>(null);

  useEffect(() => {
    checkUser();
  }, []);

  useEffect(() => {
    if (currentUser && selectedConversation) {
      fetchMessages(selectedConversation);
      fetchRecipientProfile(selectedConversation);
      subscribeToMessages();
    }
  }, [currentUser, selectedConversation]);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      navigate("/auth");
      return;
    }
    setCurrentUser(user);
    fetchConversations(user.id);
  };

  const fetchConversations = async (userId: string) => {
    const { data: sentMessages } = await supabase
      .from("messages")
      .select("receiver_id, content, created_at")
      .eq("sender_id", userId)
      .order("created_at", { ascending: false });

    const { data: receivedMessages } = await supabase
      .from("messages")
      .select("sender_id, content, created_at, is_read")
      .eq("receiver_id", userId)
      .order("created_at", { ascending: false });

    const userIds = new Set<string>();
    [...(sentMessages || []), ...(receivedMessages || [])].forEach((msg: any) => {
      const otherId = msg.sender_id || msg.receiver_id;
      if (otherId !== userId) userIds.add(otherId);
    });

    const conversationsData: Conversation[] = [];
    for (const otherUserId of Array.from(userIds)) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("first_name, last_name, avatar_url, is_verified")
        .eq("id", otherUserId)
        .single();

      const userMessages = [
        ...(sentMessages || []).filter((m: any) => m.receiver_id === otherUserId),
        ...(receivedMessages || []).filter((m: any) => m.sender_id === otherUserId),
      ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      const unread = (receivedMessages || []).filter(
        (m: any) => m.sender_id === otherUserId && !m.is_read
      ).length;

      if (userMessages.length > 0 && profile) {
        conversationsData.push({
          user_id: otherUserId,
          last_message: userMessages[0].content,
          last_message_time: userMessages[0].created_at,
          unread_count: unread,
          profile,
        });
      }
    }

    setConversations(conversationsData);
  };

  const fetchMessages = async (otherUserId: string) => {
    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .or(`and(sender_id.eq.${currentUser.id},receiver_id.eq.${otherUserId}),and(sender_id.eq.${otherUserId},receiver_id.eq.${currentUser.id})`)
      .order("created_at", { ascending: true });

    if (!error && data) {
      setMessages(data);
      markMessagesAsRead(otherUserId);
    }
  };

  const fetchRecipientProfile = async (userId: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    setRecipientProfile(data);
  };

  const markMessagesAsRead = async (senderId: string) => {
    await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("sender_id", senderId)
      .eq("receiver_id", currentUser.id)
      .eq("is_read", false);
  };

  const subscribeToMessages = () => {
    const channel = supabase
      .channel("messages-changes")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
        },
        () => {
          if (selectedConversation) {
            fetchMessages(selectedConversation);
          }
          if (currentUser) {
            fetchConversations(currentUser.id);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation) return;

    const { error } = await supabase.from("messages").insert({
      sender_id: currentUser.id,
      receiver_id: selectedConversation,
      content: newMessage,
    });

    if (error) {
      toast.error("Failed to send message");
    } else {
      setNewMessage("");
      fetchMessages(selectedConversation);
      fetchConversations(currentUser.id);
    }
  };

  return (
    <div className="min-h-screen bg-background pb-16">
      <header className="bg-gradient-to-r from-primary via-secondary to-accent text-white p-4 shadow-lg">
        <div className="container mx-auto flex items-center gap-3">
          <Link to="/">
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/10">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Home
            </Button>
          </Link>
          <h1 className="font-bold text-white drop-shadow-sm text-xl">Messages</h1>
        </div>
      </header>

      <Navigation />

      <div className="container mx-auto p-4">
        <div className="grid md:grid-cols-3 gap-4">
          <Card className="md:col-span-1">
            <CardHeader>
              <CardTitle>Conversations</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <ScrollArea className="h-[600px]">
                {conversations.length === 0 ? (
                  <p className="p-4 text-muted-foreground text-center">No conversations yet</p>
                ) : (
                  <div className="divide-y">
                    {conversations.map((conv) => (
                      <div
                        key={conv.user_id}
                        onClick={() => setSelectedConversation(conv.user_id)}
                        className={`p-4 cursor-pointer hover:bg-accent transition-colors ${
                          selectedConversation === conv.user_id ? "bg-accent" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <Avatar>
                            <AvatarImage src={conv.profile.avatar_url || ""} />
                            <AvatarFallback>
                              {conv.profile.first_name[0]}
                              {conv.profile.last_name[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1">
                              <p className="font-medium truncate">
                                {conv.profile.first_name} {conv.profile.last_name}
                              </p>
                              <VerifiedBadge isVerified={conv.profile.is_verified} />
                            </div>
                            <p className="text-sm text-muted-foreground truncate">
                              {conv.last_message}
                            </p>
                          </div>
                          {conv.unread_count > 0 && (
                            <span className="bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                              {conv.unread_count}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          <Card className="md:col-span-2">
            {selectedConversation && recipientProfile ? (
              <>
                <CardHeader className="border-b">
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarImage src={recipientProfile.avatar_url || ""} />
                      <AvatarFallback>
                        {recipientProfile.first_name[0]}
                        {recipientProfile.last_name[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle>
                          {recipientProfile.first_name} {recipientProfile.last_name}
                        </CardTitle>
                        <VerifiedBadge isVerified={recipientProfile.is_verified} />
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <ScrollArea className="h-[500px] p-4">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`mb-4 flex ${
                          message.sender_id === currentUser.id ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[70%] rounded-lg p-3 ${
                            message.sender_id === currentUser.id
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted"
                          }`}
                        >
                          <p>{message.content}</p>
                          <p className="text-xs mt-1 opacity-70">
                            {new Date(message.created_at).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </ScrollArea>
                  <div className="p-4 border-t">
                    <div className="flex gap-2">
                      <Input
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        placeholder="Type a message..."
                        onKeyPress={(e) => e.key === "Enter" && sendMessage()}
                      />
                      <Button onClick={sendMessage} size="icon">
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </>
            ) : (
              <CardContent className="h-[600px] flex items-center justify-center">
                <p className="text-muted-foreground">Select a conversation to start messaging</p>
              </CardContent>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Messages;
