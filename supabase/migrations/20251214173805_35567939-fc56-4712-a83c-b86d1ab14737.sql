-- Update existing live sessions with room names that are too long
-- Create a shorter room name using just a portion of the session ID
UPDATE live_sessions 
SET room_name = 's' || LEFT(id::text, 12)
WHERE LENGTH(room_name) > 64 AND is_active = true;