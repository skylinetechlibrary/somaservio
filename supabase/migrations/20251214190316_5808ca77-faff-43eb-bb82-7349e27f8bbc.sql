-- Fix the active session with long room_name
UPDATE live_sessions 
SET room_name = 's' || LEFT(id::text, 12)
WHERE id = 'c58aea79-4500-4aaf-b066-335cb5b2cfbd';