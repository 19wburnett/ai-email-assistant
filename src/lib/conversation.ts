import { supabaseAdmin } from './supabase'
import { GmailMessage, generateThreadId, isReplyEmail, cleanSubjectLine } from './gmail'

export interface ConversationMessage {
  id: string
  sender: string
  subject: string
  body: string
  conversation_position: number
  received_at: string
  is_from_user: boolean
}

export interface ConversationContext {
  threadId: string
  messages: ConversationMessage[]
  isReply: boolean
  originalSubject: string
}

/**
 * Get conversation context for an email to provide AI with conversation history
 */
export async function getConversationContext(
  email: GmailMessage,
  userId: string,
  maxMessages: number = 5
): Promise<ConversationContext> {
  try {
    // Generate thread ID for this email
    const threadId = generateThreadId(email.subject, email.sender, email.inReplyTo, email.references)
    const isReply = isReplyEmail(email.subject, email.inReplyTo, email.references)
    const originalSubject = cleanSubjectLine(email.subject)

    // Get user's email address for determining if message is from user
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('email')
      .eq('id', userId)
      .single()

    const userEmail = profile?.email

    // Get conversation history from database
    const { data: conversationMessages, error } = await supabaseAdmin
      .from('emails')
      .select(`
        id,
        sender,
        subject,
        body,
        conversation_position,
        received_at,
        thread_id
      `)
      .eq('user_id', userId)
      .eq('thread_id', threadId)
      .neq('id', email.id) // Exclude current email
      .order('conversation_position', { ascending: true })
      .limit(maxMessages)

    if (error) {
      console.error('Error fetching conversation context:', error)
      return {
        threadId,
        messages: [],
        isReply,
        originalSubject
      }
    }

    // Transform messages to include is_from_user flag
    const messages: ConversationMessage[] = (conversationMessages || []).map(msg => ({
      id: msg.id,
      sender: msg.sender,
      subject: msg.subject,
      body: msg.body,
      conversation_position: msg.conversation_position,
      received_at: msg.received_at,
      is_from_user: userEmail ? msg.sender === userEmail : false
    }))

    return {
      threadId,
      messages,
      isReply,
      originalSubject
    }
  } catch (error) {
    console.error('Error getting conversation context:', error)
    return {
      threadId: generateThreadId(email.subject, email.sender, email.inReplyTo, email.references),
      messages: [],
      isReply: isReplyEmail(email.subject, email.inReplyTo, email.references),
      originalSubject: cleanSubjectLine(email.subject)
    }
  }
}

/**
 * Store email with conversation context in database
 */
export async function storeEmailWithConversation(
  email: GmailMessage,
  userId: string,
  category: string,
  confidence: number
): Promise<string> {
  try {
    const threadId = generateThreadId(email.subject, email.sender, email.inReplyTo, email.references)
    const isReply = isReplyEmail(email.subject, email.inReplyTo, email.references)
    
    // Get conversation position
    const { data: lastMessage } = await supabaseAdmin
      .from('emails')
      .select('conversation_position')
      .eq('user_id', userId)
      .eq('thread_id', threadId)
      .order('conversation_position', { ascending: false })
      .limit(1)
      .single()

    const conversationPosition = (lastMessage?.conversation_position || 0) + 1

    // Find parent email if this is a reply
    let parentEmailId = null
    if (isReply && email.inReplyTo) {
      const { data: parentEmail } = await supabaseAdmin
        .from('emails')
        .select('id')
        .eq('user_id', userId)
        .eq('gmail_id', email.inReplyTo)
        .single()
      
      parentEmailId = parentEmail?.id
    }

    // Insert email with conversation context
    const { data: insertedEmail, error } = await supabaseAdmin
      .from('emails')
      .insert({
        user_id: userId,
        gmail_id: email.id,
        sender: email.sender,
        subject: email.subject,
        snippet: email.snippet,
        body: email.body,
        category,
        confidence,
        received_at: email.receivedAt.toISOString(),
        thread_id: threadId,
        parent_email_id: parentEmailId,
        conversation_position: conversationPosition,
                 in_reply_to: email.inReplyTo,
         "references": email.references
      })
      .select('id')
      .single()

    if (error) {
      console.error('Error storing email with conversation context:', error)
      throw error
    }

    return insertedEmail.id
  } catch (error) {
    console.error('Error in storeEmailWithConversation:', error)
    throw error
  }
}

/**
 * Format conversation context for AI prompt
 */
export function formatConversationForAI(context: ConversationContext): string {
  if (context.messages.length === 0) {
    return ''
  }

  let conversationText = '\n\nCONVERSATION HISTORY:\n'
  
  context.messages.forEach((msg, index) => {
    const senderLabel = msg.is_from_user ? 'You' : msg.sender
    conversationText += `\n${index + 1}. ${senderLabel} (${new Date(msg.received_at).toLocaleDateString()}):\n`
    conversationText += `${msg.body.substring(0, 300)}${msg.body.length > 300 ? '...' : ''}\n`
  })

  conversationText += `\nThis is message #${context.messages.length + 1} in the conversation.`
  
  if (context.isReply) {
    conversationText += ` The original subject was: "${context.originalSubject}"`
  }

  return conversationText
}
