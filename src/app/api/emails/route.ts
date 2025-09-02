import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { fetchUnreadEmails } from '@/lib/gmail'
import { classifyEmail, generateEmailDraft } from '@/lib/openai'
import { getConversationContext, storeEmailWithConversation, formatConversationForAI } from '@/lib/conversation'

export async function GET(request: NextRequest) {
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
    
    const { data: { session }, error } = await supabase.auth.getSession()
    
    console.log('Supabase session in emails API:', session)
    console.log('Supabase auth error:', error)
    console.log('Cookies received:', request.headers.get('cookie'))
    
    if (error || !session?.user) {
      console.log('Authentication failed - no valid session')
      return NextResponse.json({ 
        error: 'Unauthorized', 
        details: error?.message || 'No session found' 
      }, { status: 401 })
    }

    // Use Supabase user ID
    const userId = session.user.id

    // Fetch emails from Gmail
    console.log('Attempting to fetch emails from Gmail...')
    const gmailEmails = await fetchUnreadEmails(10) // Increase to 10 emails
    console.log('Fetched emails:', gmailEmails.length)

    // Basic spam detection based on common patterns
    const detectSpamCategory = (email: any): { category: string, confidence: number } => {
      const subject = email.subject.toLowerCase()
      const snippet = email.snippet.toLowerCase()
      const sender = email.sender.toLowerCase()
      const content = `${subject} ${snippet}`.toLowerCase()
      
      // Spam indicators
      const spamKeywords = [
        'unsubscribe', 'promotion', 'offer', 'deal', 'discount', 'sale', 'free',
        'winner', 'congratulations', 'claim', 'limited time', 'act now',
        'marketing', 'newsletter', 'no-reply', 'noreply', 'automated',
        'advertisement', 'promo', 'special offer', 'click here', 'buy now',
        'viagra', 'casino', 'lottery', 'weight loss', 'make money'
      ]
      
      const businessKeywords = [
        'invoice', 'payment', 'bill', 'receipt', 'quote', 'proposal',
        'meeting', 'appointment', 'contract', 'order', 'delivery'
      ]
      
      const leadKeywords = [
        'inquiry', 'interested', 'quote', 'service', 'help', 'question',
        'contact', 'information', 'pricing', 'available'
      ]
      
      // Check for spam indicators
      const spamScore = spamKeywords.reduce((score, keyword) => 
        content.includes(keyword) ? score + 1 : score, 0)
      
      // Check for business indicators  
      const businessScore = businessKeywords.reduce((score, keyword) =>
        content.includes(keyword) ? score + 1 : score, 0)
        
      // Check for lead indicators
      const leadScore = leadKeywords.reduce((score, keyword) =>
        content.includes(keyword) ? score + 1 : score, 0)
      
      // Classification logic
      if (spamScore >= 2 || sender.includes('noreply') || sender.includes('no-reply')) {
        return { category: 'Spam', confidence: Math.min(0.7 + (spamScore * 0.1), 0.95) }
      } else if (businessScore >= 1) {
        return { category: 'Invoice', confidence: 0.6 + (businessScore * 0.1) }
      } else if (leadScore >= 1) {
        return { category: 'Lead', confidence: 0.6 + (leadScore * 0.1) }
      } else {
        return { category: 'Other', confidence: 0.5 }
      }
    }

    // Get user's business profile for personalized drafts
    let businessProfile = null
    try {
      const profileResponse = await fetch(`${process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'}/api/business-profile`, {
        headers: {
          'Cookie': request.headers.get('Cookie') || ''
        }
      })
      if (profileResponse.ok) {
        const profileData = await profileResponse.json()
        businessProfile = profileData.profile
      }
    } catch (error) {
      console.log('Could not fetch business profile for draft generation:', error)
    }

    // Process emails with spam detection and enhanced drafts (sequential to avoid rate limits)
    const processedEmails = []
    
    for (let i = 0; i < gmailEmails.length; i++) {
      const email = gmailEmails[i]
      const classification = detectSpamCategory(email)
      
      // Store email with conversation context in database
      let emailId: string
      try {
        emailId = await storeEmailWithConversation(email, userId, classification.category, classification.confidence)
      } catch (error) {
        console.error('Error storing email with conversation context:', error)
        // Fallback to basic email ID
        emailId = email.id
      }
      
      let draftContent = ''
      // Generate AI drafts for leads and clients (ongoing conversations)
      if (classification.category === 'Lead' || classification.category === 'Client') {
        try {
          // Get conversation context
          const conversationContext = await getConversationContext(email, userId, 5)
          const formattedContext = formatConversationForAI(conversationContext)
          
          // Import generateEmailDraft dynamically to avoid circular imports
          const { generateEmailDraft } = await import('@/lib/openai')
          draftContent = await generateEmailDraft(
            email.body,
            classification.category,
            businessProfile,
            session.user?.user_metadata?.full_name,
            formattedContext
          )
        } catch (error) {
          console.error('Error generating AI draft with conversation context:', error)
          // Fallback to simple response
          const businessName = businessProfile?.businessName || session.user?.user_metadata?.full_name || 'Business Owner'
          const timeline = businessProfile?.responsePreferences?.followUpTimeline || '24-48 hours'
          draftContent = `Thank you for your message. We'll get back to you within ${timeline} with a response.\n\nBest regards,\n${businessName}`
        }
      }
      
      processedEmails.push({
        id: emailId,
        gmail_id: email.id,
        sender: email.sender,
        subject: email.subject,
        snippet: email.snippet,
        body: email.body,
        category: classification.category,
        confidence: classification.confidence,
        received_at: email.receivedAt.toISOString(),
        is_hidden: classification.category === 'Spam' && classification.confidence > 0.7, // Auto-hide high-confidence spam
        drafts: (classification.category === 'Lead' || classification.category === 'Client') && draftContent ? [{
          id: `draft-${email.id}`,
          content: draftContent,
          status: 'pending' as const
        }] : []
      })
    }

    return NextResponse.json({ emails: processedEmails })
  } catch (error) {
    console.error('Error in emails API:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
