import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { MessageSquare, Users } from 'lucide-react';

interface User {
  id: string;
  first_name: string;
  last_name: string;
  avatar_url?: string;
  email?: string;
}

interface NewChatDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChatCreated: (conversationId: string) => void;
}

export const NewChatDialog = ({ open, onOpenChange, onChatCreated }: NewChatDialogProps) => {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [isGroupChat, setIsGroupChat] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [groupName, setGroupName] = useState('');

  useEffect(() => {
    if (open) {
      fetchUsers();
    }
  }, [open]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const { data: { user: currentUser } } = await supabase.auth.getUser();
      if (!currentUser) return;

      // Get users that current user follows or are followed by
      const { data: followData } = await supabase
        .from('followers')
        .select('follower_id, following_id')
        .or(`follower_id.eq.${currentUser.id},following_id.eq.${currentUser.id}`);

      const userIds = new Set<string>();
      followData?.forEach((f) => {
        if (f.follower_id === currentUser.id) {
          userIds.add(f.following_id);
        } else {
          userIds.add(f.follower_id);
        }
      });

      if (userIds.size === 0) {
        setUsers([]);
        return;
      }

      const { data: usersData, error } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, avatar_url, email')
        .in('id', Array.from(userIds));

      if (error) throw error;

      // Check for blocks
      const { data: blocks } = await supabase
        .from('blocked_users')
        .select('*')
        .or(`blocker_id.eq.${currentUser.id},blocked_id.eq.${currentUser.id}`);

      const blockedIds = new Set<string>();
      blocks?.forEach((b) => {
        blockedIds.add(b.blocker_id === currentUser.id ? b.blocked_id : b.blocker_id);
      });

      const filteredUsers = (usersData || []).filter((u) => !blockedIds.has(u.id));
      setUsers(filteredUsers);
    } catch (error) {
      console.error('Error fetching users:', error);
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateChat = async (userId?: string) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (isGroupChat) {
        if (selectedUsers.length < 2) {
          toast.error('Select at least 2 users for a group chat');
          return;
        }
        if (!groupName.trim()) {
          toast.error('Please enter a group name');
          return;
        }

        // Create group conversation
        const { data: conv, error: convError } = await supabase
          .from('conversations')
          .insert({
            is_group: true,
            name: groupName,
            created_by: user.id,
          })
          .select()
          .single();

        if (convError) throw convError;

        // Add participants
        const participants = [user.id, ...selectedUsers].map((uid) => ({
          conversation_id: conv.id,
          user_id: uid,
          is_admin: uid === user.id,
        }));

        const { error: partError } = await supabase
          .from('conversation_participants')
          .insert(participants);

        if (partError) throw partError;

        toast.success('Group chat created');
        onChatCreated(conv.id);
      } else {
        if (!userId) return;

        // Check if user can message
        const { data: canMessage, error: permError } = await supabase.rpc(
          'can_message_user',
          { target_user_id: userId }
        );

        if (permError) throw permError;
        if (!canMessage) {
          toast.error('You cannot message this user. You must follow each other.');
          return;
        }

        // Get or create conversation
        const { data: conversationId, error: convError } = await supabase.rpc(
          'get_or_create_conversation',
          { other_user_id: userId }
        );

        if (convError) throw convError;

        onChatCreated(conversationId);
      }

      onOpenChange(false);
      setSelectedUsers([]);
      setGroupName('');
      setIsGroupChat(false);
    } catch (error) {
      console.error('Error creating chat:', error);
      toast.error('Failed to create chat');
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      u.first_name.toLowerCase().includes(search.toLowerCase()) ||
      u.last_name.toLowerCase().includes(search.toLowerCase()) ||
      u.email?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Chat</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2 mb-4">
          <Button
            variant={!isGroupChat ? 'default' : 'outline'}
            onClick={() => setIsGroupChat(false)}
            className="flex-1"
          >
            <MessageSquare className="h-4 w-4 mr-2" />
            Direct Message
          </Button>
          <Button
            variant={isGroupChat ? 'default' : 'outline'}
            onClick={() => setIsGroupChat(true)}
            className="flex-1"
          >
            <Users className="h-4 w-4 mr-2" />
            Group Chat
          </Button>
        </div>

        {isGroupChat && (
          <Input
            placeholder="Group name..."
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            className="mb-4"
          />
        )}

        <Input
          placeholder="Search users..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <ScrollArea className="h-[300px] mt-4">
          {loading ? (
            <p className="text-center text-muted-foreground py-8">Loading users...</p>
          ) : filteredUsers.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              No users available. You can only message users you follow or who follow you.
            </p>
          ) : (
            filteredUsers.map((user) => (
              <div
                key={user.id}
                className="flex items-center gap-3 p-3 hover:bg-muted rounded-lg cursor-pointer"
                onClick={() => !isGroupChat && handleCreateChat(user.id)}
              >
                {isGroupChat && (
                  <Checkbox
                    checked={selectedUsers.includes(user.id)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        setSelectedUsers([...selectedUsers, user.id]);
                      } else {
                        setSelectedUsers(selectedUsers.filter((id) => id !== user.id));
                      }
                    }}
                  />
                )}

                <Avatar className="h-10 w-10">
                  <AvatarImage src={user.avatar_url} />
                  <AvatarFallback>
                    {user.first_name[0]}
                    {user.last_name[0]}
                  </AvatarFallback>
                </Avatar>

                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">
                    {user.first_name} {user.last_name}
                  </p>
                  <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                </div>
              </div>
            ))
          )}
        </ScrollArea>

        {isGroupChat && selectedUsers.length > 0 && (
          <Button onClick={() => handleCreateChat()} className="mt-4">
            Create Group ({selectedUsers.length} members)
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
};
