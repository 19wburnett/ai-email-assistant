-- Add conversation tracking to the emails table
-- Run this in Supabase SQL Editor to add conversation context support

-- Add conversation tracking columns to emails table
ALTER TABLE public.emails 
ADD COLUMN IF NOT EXISTS thread_id TEXT,
ADD COLUMN IF NOT EXISTS parent_email_id UUID REFERENCES public.emails(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS conversation_position INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS in_reply_to TEXT,
ADD COLUMN IF NOT EXISTS "references" TEXT;

-- Create index for conversation queries
CREATE INDEX IF NOT EXISTS idx_emails_thread_id ON public.emails(thread_id);
CREATE INDEX IF NOT EXISTS idx_emails_parent_email_id ON public.emails(parent_email_id);
CREATE INDEX IF NOT EXISTS idx_emails_conversation_position ON public.emails(conversation_position);

-- Create a function to generate thread_id from email headers
CREATE OR REPLACE FUNCTION generate_thread_id(
  subject TEXT,
  sender TEXT,
  in_reply_to TEXT DEFAULT NULL,
  references TEXT DEFAULT NULL
) RETURNS TEXT AS $$
DECLARE
  clean_subject TEXT;
  thread_id TEXT;
BEGIN
  -- Clean subject line by removing common reply prefixes
  clean_subject := regexp_replace(subject, '^(Re:|RE:|Fwd:|FWD:)\s*', '', 'gi');
  clean_subject := trim(clean_subject);
  
  -- If this is a reply (has in_reply_to or references), use the original thread
  IF in_reply_to IS NOT NULL OR references IS NOT NULL THEN
    -- Try to find existing thread_id from parent email
    SELECT e.thread_id INTO thread_id
    FROM public.emails e
    WHERE e.gmail_id = in_reply_to
       OR e.gmail_id = ANY(string_to_array(references, ' '))
    ORDER BY e.created_at ASC
    LIMIT 1;
    
    -- If found, return it
    IF thread_id IS NOT NULL THEN
      RETURN thread_id;
    END IF;
  END IF;
  
  -- Generate new thread_id based on clean subject and sender
  thread_id := encode(digest(clean_subject || '|' || sender, 'sha256'), 'hex');
  RETURN substring(thread_id, 1, 16); -- Use first 16 chars for shorter IDs
END;
$$ LANGUAGE plpgsql;

-- Create a function to get conversation position
CREATE OR REPLACE FUNCTION get_conversation_position(
  thread_id TEXT,
  user_id UUID
) RETURNS INTEGER AS $$
DECLARE
  position INTEGER;
BEGIN
  SELECT COALESCE(MAX(conversation_position), 0) + 1
  INTO position
  FROM public.emails
  WHERE emails.thread_id = get_conversation_position.thread_id
    AND emails.user_id = get_conversation_position.user_id;
  
  RETURN position;
END;
$$ LANGUAGE plpgsql;

-- Create a function to get conversation history for AI context
CREATE OR REPLACE FUNCTION get_conversation_context(
  current_email_id UUID,
  user_id UUID,
  max_messages INTEGER DEFAULT 5
) RETURNS TABLE (
  email_id UUID,
  sender TEXT,
  subject TEXT,
  body TEXT,
  conversation_position INTEGER,
  received_at TIMESTAMP WITH TIME ZONE,
  is_from_user BOOLEAN
) AS $$
DECLARE
  current_thread_id TEXT;
  user_email TEXT;
BEGIN
  -- Get the thread_id of the current email
  SELECT e.thread_id, p.email
  INTO current_thread_id, user_email
  FROM public.emails e
  JOIN public.profiles p ON p.id = e.user_id
  WHERE e.id = current_email_id AND e.user_id = get_conversation_context.user_id;
  
  -- Return conversation history
  RETURN QUERY
  SELECT 
    e.id,
    e.sender,
    e.subject,
    e.body,
    e.conversation_position,
    e.received_at,
    (e.sender = user_email) as is_from_user
  FROM public.emails e
  WHERE e.thread_id = current_thread_id
    AND e.user_id = get_conversation_context.user_id
    AND e.id != current_email_id -- Exclude current email
  ORDER BY e.conversation_position ASC
  LIMIT max_messages;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant necessary permissions
GRANT EXECUTE ON FUNCTION generate_thread_id TO authenticated;
GRANT EXECUTE ON FUNCTION get_conversation_position TO authenticated;
GRANT EXECUTE ON FUNCTION get_conversation_context TO authenticated;
