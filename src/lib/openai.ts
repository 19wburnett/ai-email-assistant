import OpenAI from 'openai'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
})

export interface EmailClassification {
  category: 'Lead' | 'Client' | 'Invoice' | 'Spam' | 'Other'
  confidence: number
}

export async function classifyEmail(emailContent: string): Promise<EmailClassification> {
  try {
    const prompt = `Classify this email into one of: [Lead, Client, Invoice, Spam, Other].

Email content:
"""
${emailContent}
"""

Return JSON only: {"category": "<category>", "confidence": 0.xx}

Guidelines:
- Lead: New business inquiries, potential customers asking about services
- Client: Existing customers with questions, requests, or communications
- Invoice: Payment requests, billing-related emails, financial communications
- Spam: Promotional emails, obvious spam, irrelevant marketing
- Other: Everything else that doesn't fit the above categories

Confidence should be between 0.1 and 1.0 based on how certain you are.`

    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo', // Use GPT-3.5 for better rate limits
      messages: [
        {
          role: 'system',
          content: 'You are an email classification assistant. Always respond with valid JSON only.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 50 // Reduce tokens for simple classification
    })

    const content = response.choices[0]?.message?.content
    if (!content) {
      throw new Error('No response from OpenAI')
    }

    try {
      const classification = JSON.parse(content) as EmailClassification
      
      // Validate the response
      const validCategories = ['Lead', 'Client', 'Invoice', 'Spam', 'Other']
      if (!validCategories.includes(classification.category)) {
        throw new Error('Invalid category returned')
      }
      
      if (typeof classification.confidence !== 'number' || 
          classification.confidence < 0 || 
          classification.confidence > 1) {
        throw new Error('Invalid confidence score')
      }

      return classification
    } catch (parseError) {
      console.error('Error parsing OpenAI response:', parseError)
      // Fallback classification
      return {
        category: 'Other',
        confidence: 0.1
      }
    }
  } catch (error) {
    console.error('Error classifying email:', error)
    // Fallback classification
    return {
      category: 'Other',
      confidence: 0.1
    }
  }
}

interface BusinessProfile {
  businessName: string
  industry: string
  businessType: string
  services: string[]
  description: string
  tone: string
  contactInfo: {
    phone?: string
    website?: string
    address?: string
  }
  responsePreferences: {
    includeSignature: boolean
    includeContactInfo: boolean
    followUpTimeline: string
  }
}

export async function generateEmailDraft(
  originalEmail: string,
  category: string,
  businessProfile?: BusinessProfile,
  senderName?: string,
  conversationContext?: string
): Promise<string> {
  try {
    // Build enhanced prompt with business context
    let prompt = `Generate a professional email reply for a small business owner.

Original email:
"""
${originalEmail}
"""

Email category: ${category}`

    if (businessProfile) {
      prompt += `

BUSINESS CONTEXT:
- Business Name: ${businessProfile.businessName}
- Industry: ${businessProfile.industry}
- Services/Products: ${businessProfile.services.join(', ')}
- Business Description: ${businessProfile.description}
- Communication Tone: ${businessProfile.tone}
- Follow-up Timeline: ${businessProfile.responsePreferences.followUpTimeline}

RESPONSE REQUIREMENTS:
- Use ${businessProfile.tone} tone throughout
- Reference relevant services naturally when appropriate
- Mention ${businessProfile.businessName} appropriately
- Provide helpful, actionable information`
    } else {
      prompt += `
Business owner name: ${senderName || 'Business Owner'}`
    }

    // Add conversation context if provided
    if (conversationContext) {
      prompt += conversationContext
    }

    prompt += `

Guidelines based on category:
- Lead: Show expertise, ask qualifying questions, offer consultation/meeting
- Client: Address their specific needs, provide solutions, maintain relationship
- Invoice: Professional acknowledgment, clear next steps for payment/billing
- Spam: Brief, polite decline (if response needed at all)
- Other: Professional and helpful response appropriate to the content

IMPORTANT RESPONSE GUIDELINES:
- If this is part of an ongoing conversation, be more concise and reference previous messages naturally
- Don't repeat information already discussed in the conversation
- Keep responses brief and to the point (1-2 paragraphs max for replies)
- Focus on the specific question or request in the current email
- Use a conversational tone that builds on the existing relationship

Write a concise, professional reply. Do not include subject line or email headers, just the body content.`

    const response = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo', // Use GPT-3.5 for faster processing and better rate limits
      messages: [
        {
          role: 'system',
          content: 'You are a professional email writing assistant for small business owners. Write clear, concise, and appropriately toned email responses.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.7,
      max_tokens: 250 // Reduce token usage
    })

    let content = response.choices[0]?.message?.content
    if (!content) {
      throw new Error('No response from OpenAI')
    }

    // Add signature if business profile exists and signature is requested
    if (businessProfile?.responsePreferences.includeSignature) {
      content += `\n\nBest regards,\n${businessProfile.businessName}`
      
      if (businessProfile.responsePreferences.includeContactInfo) {
        if (businessProfile.contactInfo.phone) {
          content += `\nPhone: ${businessProfile.contactInfo.phone}`
        }
        if (businessProfile.contactInfo.website) {
          content += `\nWebsite: ${businessProfile.contactInfo.website}`
        }
      }
    }

    return content.trim()
  } catch (error) {
    console.error('Error generating email draft:', error)
    
    // Enhanced fallback draft with business context
    let fallbackMessage = ''
    
    if (businessProfile) {
      const businessName = businessProfile.businessName
      const timeline = businessProfile.responsePreferences.followUpTimeline
      
      const fallbackDrafts = {
        Lead: `Thank you for your inquiry about our services. At ${businessName}, we'd be happy to help you with your needs. Could you please provide more details about what you're looking for? We'll get back to you within ${timeline} with information and next steps.`,
        Client: `Thank you for reaching out to ${businessName}. I've received your message and will review it carefully. We'll get back to you within ${timeline} with a response.`,
        Invoice: `Thank you for your email regarding billing. We've received your message and will process it accordingly within ${timeline}.`,
        Spam: `Thank you for your email. However, this doesn't appear to be relevant to ${businessName}'s business needs at this time.`,
        Other: `Thank you for your email. We've received your message and will review it. We'll get back to you within ${timeline} if any response is needed.`
      }
      
      fallbackMessage = fallbackDrafts[category as keyof typeof fallbackDrafts] || fallbackDrafts.Other
      
      // Add signature for fallback too
      if (businessProfile.responsePreferences.includeSignature) {
        fallbackMessage += `\n\nBest regards,\n${businessName}`
        
        if (businessProfile.responsePreferences.includeContactInfo) {
          if (businessProfile.contactInfo.phone) {
            fallbackMessage += `\nPhone: ${businessProfile.contactInfo.phone}`
          }
          if (businessProfile.contactInfo.website) {
            fallbackMessage += `\nWebsite: ${businessProfile.contactInfo.website}`
          }
        }
      }
    } else {
      const fallbackDrafts = {
        Lead: "Thank you for your inquiry. I'd be happy to help you with your needs. Could you please provide more details about what you're looking for? I'll get back to you with information and next steps.\n\nBest regards,\n[Your Name]",
        Client: "Thank you for reaching out. I've received your message and will review it carefully. I'll get back to you with a response shortly.\n\nBest regards,\n[Your Name]",
        Invoice: "Thank you for your email. I've received your message regarding the invoice and will process it accordingly.\n\nBest regards,\n[Your Name]",
        Spam: "Thank you for your email. However, this doesn't appear to be relevant to our business needs at this time.",
        Other: "Thank you for your email. I've received your message and will review it. I'll get back to you if any response is needed.\n\nBest regards,\n[Your Name]"
      }
      
      fallbackMessage = fallbackDrafts[category as keyof typeof fallbackDrafts] || fallbackDrafts.Other
    }

    return fallbackMessage
  }
}
