-- Drop the restrictive policy that only shows own participation
DROP POLICY IF EXISTS "Users can view their own participation" ON conversation_participants;

-- Create new policy that allows viewing all participants in conversations you're part of
CREATE POLICY "Users can view participants in their conversations"
ON conversation_participants
FOR SELECT
USING (
  conversation_id IN (
    SELECT conversation_id 
    FROM conversation_participants 
    WHERE user_id = auth.uid()
  )
);