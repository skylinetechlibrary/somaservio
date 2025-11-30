-- Clean up orphaned messages and conversations where users no longer exist
-- Delete messages where sender or receiver no longer exists in auth.users
DELETE FROM public.messages
WHERE sender_id NOT IN (SELECT id FROM auth.users)
   OR receiver_id NOT IN (SELECT id FROM auth.users);

-- Delete conversation participants where user no longer exists
DELETE FROM public.conversation_participants
WHERE user_id NOT IN (SELECT id FROM auth.users);

-- Delete empty conversations (conversations with no participants)
DELETE FROM public.conversations
WHERE id NOT IN (SELECT DISTINCT conversation_id FROM public.conversation_participants);

-- Delete orphaned typing indicators
DELETE FROM public.typing_indicators
WHERE user_id NOT IN (SELECT id FROM auth.users);

-- Delete orphaned user presence records
DELETE FROM public.user_presence
WHERE user_id NOT IN (SELECT id FROM auth.users);

-- Delete orphaned message reactions
DELETE FROM public.message_reactions
WHERE user_id NOT IN (SELECT id FROM auth.users);

-- Delete orphaned message read receipts
DELETE FROM public.message_read_receipts
WHERE user_id NOT IN (SELECT id FROM auth.users);

-- Delete orphaned blocked users records
DELETE FROM public.blocked_users
WHERE blocker_id NOT IN (SELECT id FROM auth.users)
   OR blocked_id NOT IN (SELECT id FROM auth.users);