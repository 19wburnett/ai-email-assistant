-- Migration script to add conversation context to existing emails
-- Run this AFTER running the conversation schema script

-- First, let's add the conversation columns if they don't exist
ALTER TABLE public.emails 
ADD COLUMN IF NOT EXISTS thread_id TEXT,
ADD COLUMN IF NOT EXISTS parent_email_id UUID REFERENCES public.emails(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS conversation_position INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS in_reply_to TEXT,
ADD COLUMN IF NOT EXISTS "references" TEXT;

-- Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS idx_emails_thread_id ON public.emails(thread_id);
CREATE INDEX IF NOT EXISTS idx_emails_parent_email_id ON public.emails(parent_email_id);
CREATE INDEX IF NOT EXISTS idx_emails_conversation_position ON public.emails(conversation_position);

-- Update existing emails with thread_id based on subject and sender
-- This is a simplified approach - in production you might want to use more sophisticated thread detection
UPDATE public.emails 
SET thread_id = encode(digest(
  regexp_replace(subject, '^(Re:|RE:|Fwd:|FWD:)\s*', '', 'gi') || '|' || sender, 
  'sha256'
), 'hex')
WHERE thread_id IS NULL;

-- Truncate thread_id to 16 characters for consistency
UPDATE public.emails 
SET thread_id = substring(thread_id, 1, 16)
WHERE thread_id IS NOT NULL AND length(thread_id) > 16;

-- Set conversation positions for each thread
WITH thread_positions AS (
  SELECT 
    id,
    thread_id,
    ROW_NUMBER() OVER (PARTITION BY thread_id ORDER BY received_at ASC) as position
  FROM public.emails
  WHERE thread_id IS NOT NULL
)
UPDATE public.emails 
SET conversation_position = tp.position
FROM thread_positions tp
WHERE public.emails.id = tp.id;

-- Mark emails as replies if they have "Re:" in subject
UPDATE public.emails 
SET in_reply_to = 'migrated'
WHERE subject ILIKE 're:%' AND in_reply_to IS NULL;

-- Create a function to help with future thread detection
CREATE OR REPLACE FUNCTION update_email_thread_context(
  email_id UUID,
  user_id UUID
) RETURNS VOID AS $$
DECLARE
  email_record RECORD;
  new_thread_id TEXT;
  new_position INTEGER;
BEGIN
  -- Get the email record
  SELECT * INTO email_record
  FROM public.emails
  WHERE id = email_id AND user_id = update_email_thread_context.user_id;
  
  IF NOT FOUND THEN
    RETURN;
  END IF;
  
  -- Generate thread_id if not set
  IF email_record.thread_id IS NULL THEN
    new_thread_id := encode(digest(
      regexp_replace(email_record.subject, '^(Re:|RE:|Fwd:|FWD:)\s*', '', 'gi') || '|' || email_record.sender, 
      'sha256'
    ), 'hex');
    new_thread_id := substring(new_thread_id, 1, 16);
    
    UPDATE public.emails 
    SET thread_id = new_thread_id
    WHERE id = email_id;
  ELSE
    new_thread_id := email_record.thread_id;
  END IF;
  
  -- Update conversation position if not set
  IF email_record.conversation_position IS NULL OR email_record.conversation_position = 1 THEN
    SELECT COALESCE(MAX(conversation_position), 0) + 1
    INTO new_position
    FROM public.emails
    WHERE thread_id = new_thread_id AND user_id = update_email_thread_context.user_id;
    
    UPDATE public.emails 
    SET conversation_position = new_position
    WHERE id = email_id;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant permissions
GRANT EXECUTE ON FUNCTION update_email_thread_context TO authenticated;

-- Run the migration for all existing emails
DO $$
DECLARE
  email_record RECORD;
BEGIN
  FOR email_record IN 
    SELECT id, user_id FROM public.emails WHERE thread_id IS NULL OR conversation_position IS NULL
  LOOP
    PERFORM update_email_thread_context(email_record.id, email_record.user_id);
  END LOOP;
END $$;

-- Clean up - remove the temporary function if desired
-- DROP FUNCTION IF EXISTS update_email_thread_context(UUID, UUID);
