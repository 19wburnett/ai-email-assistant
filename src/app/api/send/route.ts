import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { sendEmailReply, markEmailAsRead } from '@/lib/gmail'
import { supabaseAdmin } from '@/lib/supabase'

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
    const { 
      emailId, 
      gmailId, 
      to, 
      subject, 
      draftContent,
      draftId 
    } = await request.json()
    
    if (!emailId || !gmailId || !to || !subject || !draftContent) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Send the email reply
    const success = await sendEmailReply(gmailId, to, subject, draftContent)
    
    if (!success) {
      return NextResponse.json(
        { error: 'Failed to send email' },
        { status: 500 }
      )
    }

    // Mark the original email as read
    await markEmailAsRead(gmailId)

    // Update draft status in database
    if (draftId) {
      await supabaseAdmin
        .from('drafts')
        .update({ 
          status: 'sent',
          updated_at: new Date().toISOString()
        })
        .eq('id', draftId)
    }

    // Update email status in database
    await supabaseAdmin
      .from('emails')
      .update({ 
        is_read: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', emailId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error in send API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
