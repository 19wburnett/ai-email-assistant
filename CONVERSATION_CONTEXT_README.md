# Email Conversation Context Feature

This feature adds conversation tracking and context to your AI email assistant, enabling more natural and concise responses in ongoing email conversations.

## What's New

### 🧵 **Conversation Threading**
- Automatically detects and links related emails in conversation threads
- Uses email headers (`In-Reply-To`, `References`) and subject line analysis
- Maintains conversation history across back-and-forth exchanges

### 🤖 **Smarter AI Responses**
- AI now has access to conversation history when generating responses
- Responses are more concise and contextually aware
- Avoids repeating information already discussed
- Builds naturally on previous messages in the thread

### 📊 **Enhanced Database Schema**
- Added conversation tracking fields to the emails table
- Thread ID generation and conversation positioning
- Parent-child email relationships

## Database Changes

### New Fields Added to `emails` Table:
- `thread_id` - Unique identifier for conversation threads
- `parent_email_id` - Links replies to their parent emails
- `conversation_position` - Order of messages within a thread
- `in_reply_to` - Email header for reply detection
- `references` - Email header for thread references

### New Database Functions:
- `generate_thread_id()` - Creates consistent thread IDs
- `get_conversation_position()` - Determines message order in threads
- `get_conversation_context()` - Retrieves conversation history for AI

## Setup Instructions

### 1. Run Database Migration
Execute these SQL scripts in your Supabase SQL Editor in order:

```sql
-- First, add the conversation schema
\i supabase-conversation-schema.sql

-- Then, migrate existing emails
\i supabase-migration-conversation.sql
```

### 2. Updated API Endpoints

#### `/api/emails` (GET)
- Now stores emails with conversation context automatically
- Generates AI drafts for both `Lead` and `Client` categories
- Includes conversation history in AI prompt generation

#### `/api/draft` (POST)
- Accepts optional `emailId` parameter for conversation context
- Generates more contextual and concise responses
- Uses conversation history when available

### 3. New Conversation Features

#### Thread Detection
- Automatically detects reply emails using subject prefixes (`Re:`, `RE:`)
- Uses Gmail thread IDs and email headers for accurate linking
- Handles forwarded emails and complex thread structures

#### Context-Aware AI
- AI receives up to 5 previous messages in the conversation
- Responses are tailored based on conversation history
- More natural, less repetitive communication

## How It Works

### 1. Email Processing
When a new email arrives:
1. Extract conversation headers (`In-Reply-To`, `References`, `Message-ID`)
2. Generate or retrieve thread ID
3. Determine conversation position
4. Store with conversation context

### 2. AI Response Generation
When generating a response:
1. Retrieve conversation history for the thread
2. Format context for AI prompt
3. Generate response with conversation awareness
4. Create more concise, contextual replies

### 3. Thread Management
- Thread IDs are generated from clean subject lines and sender
- Conversation positions maintain chronological order
- Parent-child relationships track reply chains

## Example Conversation Flow

**Initial Email (Position 1):**
```
From: customer@example.com
Subject: Question about your services
Body: Hi, I'm interested in your web design services...
```

**AI Response (Position 2):**
```
From: you@yourbusiness.com
Subject: Re: Question about your services
Body: Thank you for your interest! I'd be happy to help...
```

**Follow-up Email (Position 3):**
```
From: customer@example.com
Subject: Re: Question about your services
Body: Great! What are your rates for a small business website?
```

**AI Response (Position 4) - Now with Context:**
```
From: you@yourbusiness.com
Subject: Re: Question about your services
Body: For small business websites, our rates start at $2,500...
```

The AI now knows this is a follow-up about pricing and doesn't repeat the initial greeting or service introduction.

## Benefits

### For Business Owners:
- **More Natural Conversations**: AI responses feel like part of an ongoing dialogue
- **Time Savings**: Less repetitive responses, more focused on new information
- **Better Customer Experience**: Customers don't receive redundant information
- **Professional Communication**: Maintains conversation flow and context

### For AI Performance:
- **Contextual Awareness**: AI understands the conversation history
- **Reduced Redundancy**: Avoids repeating previously shared information
- **Better Personalization**: Responses build on established relationship
- **Improved Accuracy**: More relevant responses based on conversation context

## Technical Details

### Thread ID Generation
```typescript
// Clean subject line and combine with sender
const cleanSubject = subject.replace(/^(Re:|RE:|Fwd:|FWD:)\s*/gi, '').trim()
const threadData = cleanSubject + '|' + sender
const threadId = crypto.createHash('sha256').update(threadData).digest('hex').substring(0, 16)
```

### Conversation Context Format
```
CONVERSATION HISTORY:

1. customer@example.com (12/15/2023):
Hi, I'm interested in your web design services...

2. You (12/15/2023):
Thank you for your interest! I'd be happy to help...

This is message #3 in the conversation.
```

### AI Prompt Enhancement
The AI now receives conversation context and specific instructions:
- Be more concise for ongoing conversations
- Don't repeat previously discussed information
- Focus on the specific question or request
- Use conversational tone that builds on existing relationship

## Migration Notes

- Existing emails will be automatically assigned thread IDs based on subject and sender
- Conversation positions will be set based on chronological order
- No data loss - all existing functionality remains intact
- New features are backward compatible

## Troubleshooting

### Common Issues:

1. **Thread IDs not matching**: Ensure the migration script ran successfully
2. **Missing conversation context**: Check that emails are being stored with proper headers
3. **AI responses too verbose**: Verify conversation context is being passed to the AI

### Debug Steps:
1. Check database for `thread_id` values in emails table
2. Verify conversation context retrieval in API logs
3. Test with a known conversation thread

## Future Enhancements

Potential improvements for the conversation context feature:
- Sentiment analysis across conversation history
- Automatic conversation summarization
- Smart conversation archiving
- Multi-language conversation support
- Integration with CRM systems for customer context
