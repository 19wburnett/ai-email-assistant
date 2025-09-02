'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@/lib/auth-context'
import EmailCard from './EmailCard'
import { toast } from 'react-hot-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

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
  is_hidden?: boolean
  drafts: Draft[]
}

interface Draft {
  id: string
  content: string
  status: 'pending' | 'approved' | 'sent' | 'rejected'
}

export default function Dashboard() {
  const { user, session } = useAuth()
  const [emails, setEmails] = useState<Email[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [filter, setFilter] = useState<string>('all')
  const [showSpam, setShowSpam] = useState(false)
  const [hiddenEmails, setHiddenEmails] = useState<Set<string>>(new Set())

  const fetchEmails = async () => {
    try {
      console.log('Dashboard: Making request to /api/emails')
      const response = await fetch('/api/emails', {
        method: 'GET',
        credentials: 'include', // Include cookies for authentication
        headers: {
          'Content-Type': 'application/json',
        },
      })
      console.log('Dashboard: API response status:', response.status)
      if (response.ok) {
        const data = await response.json()
        console.log('Dashboard: Received emails:', data.emails?.length || 0)
        setEmails(data.emails)
      } else {
        const errorData = await response.text()
        console.error('API Error:', response.status, errorData)
        throw new Error(`Failed to fetch emails: ${response.status}`)
      }
    } catch (error) {
      console.error('Error fetching emails:', error)
      toast.error('Failed to fetch emails')
    } finally {
      setIsLoading(false)
      setIsRefreshing(false)
    }
  }

  const handleRefresh = async () => {
    setIsRefreshing(true)
    await fetchEmails()
    toast.success('Emails refreshed!')
  }

  useEffect(() => {
    console.log('Dashboard useEffect - user:', !!user, 'session:', !!session, 'session user:', !!session?.user)
    if (user && session && session.user) {
      console.log('Dashboard: Starting to fetch emails...')
      fetchEmails()
    } else {
      console.log('Dashboard: Not fetching emails yet - missing user or session')
    }
  }, [user, session])

  const filteredEmails = emails.filter(email => {
    // Hide manually hidden emails
    if (hiddenEmails.has(email.id)) return false
    
    // Hide spam unless explicitly showing spam
    if (email.category === 'Spam' && !showSpam) return false
    if (email.is_hidden && !showSpam) return false
    
    // Apply category filters
    if (filter === 'all') return true
    if (filter === 'pending') return email.drafts.some(d => d.status === 'pending')
    if (filter === 'sent') return email.drafts.some(d => d.status === 'sent')
    if (filter === 'spam') return email.category === 'Spam'
    return email.category.toLowerCase() === filter.toLowerCase()
  })

  const hideEmail = (emailId: string) => {
    setHiddenEmails(prev => new Set([...prev, emailId]))
    toast.success('Email hidden')
  }

  const getEmailStats = () => {
    const visibleEmails = emails.filter(e => !hiddenEmails.has(e.id))
    const nonSpamEmails = visibleEmails.filter(e => e.category !== 'Spam' && !e.is_hidden)
    const spamEmails = visibleEmails.filter(e => e.category === 'Spam' || e.is_hidden)
    
    const total = nonSpamEmails.length
    const pending = nonSpamEmails.filter(e => e.drafts.some(d => d.status === 'pending')).length
    const sent = nonSpamEmails.filter(e => e.drafts.some(d => d.status === 'sent')).length
    const spam = spamEmails.length
    const categories = nonSpamEmails.reduce((acc, email) => {
      acc[email.category] = (acc[email.category] || 0) + 1
      return acc
    }, {} as Record<string, number>)

    return { total, pending, sent, spam, categories }
  }

  const stats = getEmailStats()

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your emails...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-6xl mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">AI Email Assistant</h1>
              <p className="text-gray-600 mt-1">Welcome back, {user?.user_metadata?.full_name || user?.email}</p>
            </div>
            <Button
              onClick={handleRefresh}
              disabled={isRefreshing}
              size="lg"
            >
              {isRefreshing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Refreshing...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refresh Emails
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total Emails</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-foreground">{stats.total}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Pending Replies</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-orange-600">{stats.pending}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Sent Replies</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-green-600">{stats.sent}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Leads</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-blue-600">{stats.categories.Lead || 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Spam Hidden</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-red-600">{stats.spam}</p>
            </CardContent>
          </Card>
        </div>

        {/* Filters and Controls */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'all', label: 'All Emails' },
              { key: 'pending', label: 'Pending Replies' },
              { key: 'sent', label: 'Sent Replies' },
              { key: 'lead', label: 'Leads' },
              { key: 'client', label: 'Clients' },
              { key: 'invoice', label: 'Invoices' },
              { key: 'other', label: 'Other' }
            ].map(({ key, label }) => (
              <Button
                key={key}
                onClick={() => setFilter(key)}
                variant={filter === key ? 'default' : 'outline'}
                size="sm"
              >
                {label}
              </Button>
            ))}
          </div>
          
          <div className="flex items-center gap-2 ml-4">
            <Button
              onClick={() => setShowSpam(!showSpam)}
              variant={showSpam ? 'destructive' : 'outline'}
              size="sm"
            >
              {showSpam ? 'Hide Spam' : `Show Spam (${stats.spam})`}
            </Button>
          </div>
        </div>

        {/* Email List */}
        {filteredEmails.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-400 text-6xl mb-4">📧</div>
            <h3 className="text-xl font-medium text-gray-900 mb-2">No emails found</h3>
            <p className="text-gray-600">
              {filter === 'all' 
                ? "Click 'Refresh Emails' to fetch your latest emails from Gmail."
                : `No emails match the '${filter}' filter.`
              }
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {filteredEmails.map((email) => (
              <EmailCard
                key={email.id}
                email={email}
                onEmailUpdate={fetchEmails}
                onHideEmail={hideEmail}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
