-- Drop existing foreign key constraints and recreate with CASCADE delete
-- This ensures all messages are automatically deleted when a user is deleted

-- Messages sender_id
ALTER TABLE public.messages
DROP CONSTRAINT IF EXISTS messages_sender_id_fkey;

ALTER TABLE public.messages
ADD CONSTRAINT messages_sender_id_fkey 
FOREIGN KEY (sender_id) 
REFERENCES auth.users(id) 
ON DELETE CASCADE;

-- Messages receiver_id
ALTER TABLE public.messages
DROP CONSTRAINT IF EXISTS messages_receiver_id_fkey;

ALTER TABLE public.messages
ADD CONSTRAINT messages_receiver_id_fkey 
FOREIGN KEY (receiver_id) 
REFERENCES auth.users(id) 
ON DELETE CASCADE;

-- Conversation participants
ALTER TABLE public.conversation_participants
DROP CONSTRAINT IF EXISTS conversation_participants_user_id_fkey;

ALTER TABLE public.conversation_participants
ADD CONSTRAINT conversation_participants_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES auth.users(id) 
ON DELETE CASCADE;

-- User presence
ALTER TABLE public.user_presence
DROP CONSTRAINT IF EXISTS user_presence_user_id_fkey;

ALTER TABLE public.user_presence
ADD CONSTRAINT user_presence_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES auth.users(id) 
ON DELETE CASCADE;

-- Typing indicators
ALTER TABLE public.typing_indicators
DROP CONSTRAINT IF EXISTS typing_indicators_user_id_fkey;

ALTER TABLE public.typing_indicators
ADD CONSTRAINT typing_indicators_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES auth.users(id) 
ON DELETE CASCADE;

-- Message reactions
ALTER TABLE public.message_reactions
DROP CONSTRAINT IF EXISTS message_reactions_user_id_fkey;

ALTER TABLE public.message_reactions
ADD CONSTRAINT message_reactions_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES auth.users(id) 
ON DELETE CASCADE;

-- Message read receipts
ALTER TABLE public.message_read_receipts
DROP CONSTRAINT IF EXISTS message_read_receipts_user_id_fkey;

ALTER TABLE public.message_read_receipts
ADD CONSTRAINT message_read_receipts_user_id_fkey 
FOREIGN KEY (user_id) 
REFERENCES auth.users(id) 
ON DELETE CASCADE;

-- Blocked users (both blocker and blocked)
ALTER TABLE public.blocked_users
DROP CONSTRAINT IF EXISTS blocked_users_blocker_id_fkey;

ALTER TABLE public.blocked_users
ADD CONSTRAINT blocked_users_blocker_id_fkey 
FOREIGN KEY (blocker_id) 
REFERENCES auth.users(id) 
ON DELETE CASCADE;

ALTER TABLE public.blocked_users
DROP CONSTRAINT IF EXISTS blocked_users_blocked_id_fkey;

ALTER TABLE public.blocked_users
ADD CONSTRAINT blocked_users_blocked_id_fkey 
FOREIGN KEY (blocked_id) 
REFERENCES auth.users(id) 
ON DELETE CASCADE;