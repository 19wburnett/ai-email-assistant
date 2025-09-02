'use client'

import { useState } from 'react'
import { toast } from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'

interface Email {
  id: string
  gmail_id: string
  sender: string
  subject: string
  snippet: string
  body: string
  category: string
  confidence: number
  received_at: string
  drafts: Draft[]
}

interface Draft {
  id: string
  content: string
  status: 'pending' | 'approved' | 'sent' | 'rejected'
}

interface EmailCardProps {
  email: Email
  onEmailUpdate: () => void
  onHideEmail?: (emailId: string) => void
}

export default function EmailCard({ email, onEmailUpdate, onHideEmail }: EmailCardProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [editedDraft, setEditedDraft] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const activeDraft = email.drafts.find(d => d.status === 'pending') || email.drafts[0]

  const getCategoryVariant = (category: string) => {
    switch (category) {
      case 'Lead':
        return 'default' as const
      case 'Client':
        return 'secondary' as const
      case 'Invoice':
        return 'outline' as const
      case 'Spam':
        return 'destructive' as const
      default:
        return 'outline' as const
    }
  }

  const handleApprove = async () => {
    if (!activeDraft) return
    
    setIsLoading(true)
    try {
      const response = await fetch('/api/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emailId: email.id,
          gmailId: email.gmail_id,
          to: email.sender,
          subject: email.subject,
          draftContent: activeDraft.content,
          draftId: activeDraft.id
        })
      })

      if (response.ok) {
        toast.success('Email sent successfully!')
        onEmailUpdate()
      } else {
        throw new Error('Failed to send email')
      }
    } catch (error) {
      console.error('Error sending email:', error)
      toast.error('Failed to send email')
    } finally {
      setIsLoading(false)
    }
  }

  const handleEdit = () => {
    setEditedDraft(activeDraft?.content || '')
    setIsEditing(true)
  }

  const handleSaveEdit = async () => {
    if (!activeDraft) return
    
    setIsLoading(true)
    try {
      const response = await fetch('/api/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          emailId: email.id,
          gmailId: email.gmail_id,
          to: email.sender,
          subject: email.subject,
          draftContent: editedDraft,
          draftId: activeDraft.id
        })
      })

      if (response.ok) {
        toast.success('Email sent successfully!')
        setIsEditing(false)
        onEmailUpdate()
      } else {
        throw new Error('Failed to send email')
      }
    } catch (error) {
      console.error('Error sending email:', error)
      toast.error('Failed to send email')
    } finally {
      setIsLoading(false)
    }
  }

  const handleReject = () => {
    // TODO: Update draft status to rejected
    toast.success('Draft rejected')
    onEmailUpdate()
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const extractSenderEmail = (senderString: string) => {
    const match = senderString.match(/<(.+)>/)
    return match ? match[1] : senderString
  }

  const extractSenderName = (senderString: string) => {
    const match = senderString.match(/^(.+)</)
    return match ? match[1].trim().replace(/"/g, '') : senderString
  }

  return (
    <Card className="hover:shadow-lg transition-shadow">
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-2">
              <Badge variant={getCategoryVariant(email.category)}>
                {email.category}
              </Badge>
              <span className="text-xs text-muted-foreground">
                {Math.round(email.confidence * 100)}% confidence
              </span>
            </div>
            <h3 className="font-semibold text-foreground mb-1">{email.subject}</h3>
            <p className="text-sm text-muted-foreground">
              From: {extractSenderName(email.sender)} &lt;{extractSenderEmail(email.sender)}&gt;
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {formatDate(email.received_at)}
            </p>
          </div>
          <div className="flex gap-2">
            {onHideEmail && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onHideEmail(email.id)}
                className="text-red-600 hover:text-red-800"
              >
                Hide
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsExpanded(!isExpanded)}
            >
              {isExpanded ? 'Collapse' : 'Expand'}
            </Button>
          </div>
        </div>

        {/* Email snippet */}
        <p className="text-foreground text-sm mt-4 line-clamp-2">
          {email.snippet}
        </p>
      </CardHeader>

      {/* Expanded content */}
      {isExpanded && (
        <CardContent>
          <Separator className="mb-4" />
          <h4 className="font-medium text-foreground mb-2">Email Content:</h4>
          <div className="bg-muted p-3 rounded text-sm text-foreground mb-4 max-h-60 overflow-y-auto whitespace-pre-wrap">
            {email.body || email.snippet}
          </div>
          
          {activeDraft && (
            <div>
              <h4 className="font-medium text-foreground mb-2">AI-Generated Draft:</h4>
              {isEditing ? (
                <div className="space-y-4">
                  <Textarea
                    value={editedDraft}
                    onChange={(e) => setEditedDraft(e.target.value)}
                    placeholder="Edit your reply..."
                    className="min-h-[120px]"
                  />
                  <div className="flex gap-2">
                    <Button
                      onClick={handleSaveEdit}
                      disabled={isLoading}
                      size="sm"
                    >
                      {isLoading ? 'Sending...' : 'Send Edited'}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setIsEditing(false)}
                      disabled={isLoading}
                      size="sm"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="bg-muted p-3 rounded text-sm text-foreground">
                  {activeDraft.content}
                </div>
              )}
            </div>
          )}
        </CardContent>
      )}

      {/* Action buttons */}
      {activeDraft && activeDraft.status === 'pending' && !isEditing && (
        <CardContent>
          <Separator className="mb-4" />
          <div className="flex gap-2">
            <Button
              onClick={handleApprove}
              disabled={isLoading}
              className="flex-1"
              variant="default"
            >
              {isLoading ? 'Sending...' : 'Approve & Send'}
            </Button>
            <Button
              onClick={handleEdit}
              disabled={isLoading}
              className="flex-1"
              variant="secondary"
            >
              Edit & Send
            </Button>
            <Button
              onClick={handleReject}
              disabled={isLoading}
              variant="destructive"
            >
              Reject
            </Button>
          </div>
        </CardContent>
      )}

      {activeDraft && activeDraft.status === 'sent' && (
        <CardContent>
          <Separator className="mb-4" />
          <Badge variant="default" className="bg-green-100 text-green-800 hover:bg-green-100">
            ✓ Reply Sent
          </Badge>
        </CardContent>
      )}
    </Card>
  )
}
