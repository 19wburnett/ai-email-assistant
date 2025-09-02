import { google } from 'googleapis'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { htmlToText } from './html-to-text'
import crypto from 'crypto'

export interface GmailMessage {
  id: string
  sender: string
  subject: string
  snippet: string
  body: string
  receivedAt: Date
  threadId?: string
  inReplyTo?: string
  references?: string
  messageId?: string
}

export async function getGmailClient() {
  const cookieStore = cookies()
  
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value
        },
      },
    }
  )
  
  // Get the current session
  const { data: { session }, error } = await supabase.auth.getSession()
  
  console.log('Gmail client - Supabase session:', session)
  
  if (error || !session) {
    throw new Error('No Supabase session available')
  }

  // Get the provider token (Google OAuth token)
  const providerToken = session.provider_token
  const providerRefreshToken = session.provider_refresh_token
  
  if (!providerToken) {
    throw new Error('No Google OAuth token available in Supabase session')
  }

  const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET
  )

  oauth2Client.setCredentials({
    access_token: providerToken,
    refresh_token: providerRefreshToken
  })

  return google.gmail({ version: 'v1', auth: oauth2Client })
}

// Conversation detection utilities
export function generateThreadId(subject: string, sender: string, inReplyTo?: string, references?: string): string {
  // Clean subject line by removing common reply prefixes
  const cleanSubject = subject.replace(/^(Re:|RE:|Fwd:|FWD:)\s*/gi, '').trim()
  
  // If this is a reply, we'll need to look up the parent thread
  // For now, generate based on clean subject and sender
  const threadData = cleanSubject + '|' + sender
  const hash = crypto.createHash('sha256').update(threadData).digest('hex')
  return hash.substring(0, 16) // Use first 16 chars for shorter IDs
}

export function isReplyEmail(subject: string, inReplyTo?: string, references?: string): boolean {
  return !!(inReplyTo || references || /^(Re:|RE:)/i.test(subject))
}

export function cleanSubjectLine(subject: string): string {
  return subject.replace(/^(Re:|RE:|Fwd:|FWD:)\s*/gi, '').trim()
}

export async function fetchUnreadEmails(maxResults: number = 10): Promise<GmailMessage[]> {
  try {
    const gmail = await getGmailClient()
    
    // Get list of unread messages
    const response = await gmail.users.messages.list({
      userId: 'me',
      q: 'is:unread',
      maxResults
    })

    const messages = response.data.messages || []
    const emails: GmailMessage[] = []

    // Fetch details for each message
    for (const message of messages) {
      if (!message.id) continue

      const messageDetails = await gmail.users.messages.get({
        userId: 'me',
        id: message.id,
        format: 'full'
      })

      const headers = messageDetails.data.payload?.headers || []
      const fromHeader = headers.find(h => h.name?.toLowerCase() === 'from')
      const subjectHeader = headers.find(h => h.name?.toLowerCase() === 'subject')
      const dateHeader = headers.find(h => h.name?.toLowerCase() === 'date')
      const inReplyToHeader = headers.find(h => h.name?.toLowerCase() === 'in-reply-to')
      const referencesHeader = headers.find(h => h.name?.toLowerCase() === 'references')
      const messageIdHeader = headers.find(h => h.name?.toLowerCase() === 'message-id')

      // Extract email body
      let body = ''
      const payload = messageDetails.data.payload

      const extractTextFromPart = (part: any): string => {
        if (part.mimeType === 'text/plain' && part.body?.data) {
          return Buffer.from(part.body.data, 'base64').toString('utf-8')
        }
        if (part.mimeType === 'text/html' && part.body?.data) {
          const html = Buffer.from(part.body.data, 'base64').toString('utf-8')
          return htmlToText(html)
        }
        return ''
      }

      if (payload?.body?.data) {
        body = extractTextFromPart(payload)
      } else if (payload?.parts) {
        // Handle multipart messages - prefer text/plain, fallback to text/html
        for (const part of payload.parts) {
          const textContent = extractTextFromPart(part)
          if (textContent) {
            body = textContent
            if (part.mimeType === 'text/plain') break // Prefer plain text
          }
        }
      }

      // Fallback to snippet if no body found
      if (!body) {
        body = messageDetails.data.snippet || ''
      }

      emails.push({
        id: message.id,
        sender: fromHeader?.value || 'Unknown',
        subject: subjectHeader?.value || 'No Subject',
        snippet: messageDetails.data.snippet || '',
        body: body || messageDetails.data.snippet || '',
        receivedAt: dateHeader?.value ? new Date(dateHeader.value) : new Date(),
        threadId: messageDetails.data.threadId,
        inReplyTo: inReplyToHeader?.value,
        references: referencesHeader?.value,
        messageId: messageIdHeader?.value
      })
    }

    return emails
  } catch (error) {
    console.error('Error fetching emails:', error)
    throw new Error('Failed to fetch emails from Gmail')
  }
}

export async function sendEmailReply(
  originalMessageId: string,
  to: string,
  subject: string,
  body: string
): Promise<boolean> {
  try {
    const gmail = await getGmailClient()

    // Get the original message to extract headers for threading
    const originalMessage = await gmail.users.messages.get({
      userId: 'me',
      id: originalMessageId,
      format: 'full'
    })

    const headers = originalMessage.data.payload?.headers || []
    const messageIdHeader = headers.find(h => h.name?.toLowerCase() === 'message-id')
    const referencesHeader = headers.find(h => h.name?.toLowerCase() === 'references')

    // Create email content
    const email = [
      `To: ${to}`,
      `Subject: Re: ${subject.replace(/^Re:\s*/i, '')}`,
      `In-Reply-To: ${messageIdHeader?.value || ''}`,
      `References: ${referencesHeader?.value || ''} ${messageIdHeader?.value || ''}`,
      '',
      body
    ].join('\n')

    // Encode email in base64
    const encodedEmail = Buffer.from(email).toString('base64url')

    // Send the email
    await gmail.users.messages.send({
      userId: 'me',
      requestBody: {
        raw: encodedEmail,
        threadId: originalMessage.data.threadId
      }
    })

    return true
  } catch (error) {
    console.error('Error sending email reply:', error)
    return false
  }
}

export async function markEmailAsRead(messageId: string): Promise<boolean> {
  try {
    const gmail = await getGmailClient()
    
    await gmail.users.messages.modify({
      userId: 'me',
      id: messageId,
      requestBody: {
        removeLabelIds: ['UNREAD']
      }
    })

    return true
  } catch (error) {
    console.error('Error marking email as read:', error)
    return false
  }
}
