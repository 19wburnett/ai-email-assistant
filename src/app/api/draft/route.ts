import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { generateEmailDraft } from '@/lib/openai'
import { getConversationContext, formatConversationForAI } from '@/lib/conversation'

export async function POST(request: NextRequest) {
  try {
    // Check authentication with Supabase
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
    
    const { data: { session }, error: sessionError } = await supabase.auth.getSession()
    if (sessionError || !session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Parse request body
    const { emailContent, category, senderName, emailId } = await request.json()
    
    if (!emailContent || typeof emailContent !== 'string') {
      return NextResponse.json(
        { error: 'Email content is required' },
        { status: 400 }
      )
    }

    if (!category || typeof category !== 'string') {
      return NextResponse.json(
        { error: 'Category is required' },
        { status: 400 }
      )
    }

    // Get conversation context if emailId is provided
    let conversationContext = ''
    if (emailId) {
      try {
        // Get the email from database to get conversation context
        const { data: emailData } = await supabase
          .from('emails')
          .select('*')
          .eq('id', emailId)
          .eq('user_id', session.user.id)
          .single()

        if (emailData) {
          // Create a mock GmailMessage object for conversation context
          const mockEmail = {
            id: emailData.gmail_id,
            sender: emailData.sender,
            subject: emailData.subject,
            snippet: emailData.snippet,
            body: emailData.body,
            receivedAt: new Date(emailData.received_at),
            threadId: emailData.thread_id,
            inReplyTo: emailData.in_reply_to,
            references: emailData["references"]
          }
          
          const context = await getConversationContext(mockEmail, session.user.id, 5)
          conversationContext = formatConversationForAI(context)
        }
      } catch (error) {
        console.error('Error getting conversation context for draft:', error)
        // Continue without context if there's an error
      }
    }

    // Generate draft reply with conversation context
    const draft = await generateEmailDraft(emailContent, category, undefined, senderName, conversationContext)

    return NextResponse.json({ draft })
  } catch (error) {
    console.error('Error in draft API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
