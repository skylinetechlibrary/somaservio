-- Clear all existing active live sessions
UPDATE live_sessions 
SET is_active = false, 
    ended_at = now()
WHERE is_active = true;