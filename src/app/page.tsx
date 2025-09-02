'use client'

import { useAuth } from '@/lib/auth-context'
import Dashboard from '@/components/Dashboard'
import BusinessOnboarding from '@/components/BusinessOnboarding'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useState, useEffect } from 'react'

export default function Home() {
  const { user, session, loading, signInWithGoogle, signOut } = useAuth()
  const [showOnboarding, setShowOnboarding] = useState(false)
  const [onboardingCompleted, setOnboardingCompleted] = useState(false)
  const [checkingProfile, setCheckingProfile] = useState(true)

  // Debug logging
  console.log('Auth loading:', loading)
  console.log('User:', user)
  console.log('Session:', session)
  console.log('Checking profile:', checkingProfile)
  console.log('Show onboarding:', showOnboarding)

  // Check if user has completed onboarding
  useEffect(() => {
    const checkOnboardingStatus = async () => {
      console.log('checkOnboardingStatus - user:', !!user, 'session:', !!session, 'loading:', loading)
      
      if (user && session && user.id && session.user) {
        // Only check business profile if we have a fully authenticated user
        console.log('User authenticated - checking business profile')
        try {
          const response = await fetch('/api/business-profile', {
            method: 'GET',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
            },
          })
          if (response.ok) {
            const data = await response.json()
            setOnboardingCompleted(data.onboardingCompleted || false)
            if (!data.onboardingCompleted) {
              setShowOnboarding(true)
            }
          } else {
            console.error('Business profile API error:', response.status)
            // Temporarily disable automatic sign-out to debug the loop
            // if (response.status === 401) {
            //   console.log('Server session mismatch - signing out')
            //   signOut()
            //   return
            // }
            setShowOnboarding(true)
          }
        } catch (error) {
          console.error('Error checking onboarding status:', error)
          setShowOnboarding(true)
        }
      } else {
        // No user/session - don't check business profile, just show sign-in
        console.log('No user/session - skipping business profile check', {
          hasUser: !!user,
          hasSession: !!session,
          hasUserId: !!user?.id,
          hasSessionUser: !!session?.user
        })
        
        // Explicitly reset onboarding states when no user/session
        setShowOnboarding(false)
        setOnboardingCompleted(false)
      }
      
      // Always set checkingProfile to false
      setCheckingProfile(false)
    }

    // Only run when loading is complete
    if (!loading) {
      checkOnboardingStatus()
    }
  }, [user, session, loading]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleOnboardingComplete = () => {
    setOnboardingCompleted(true)
    setShowOnboarding(false)
  }

  const handleOnboardingSkip = () => {
    setShowOnboarding(false)
  }

  if (loading || checkingProfile) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    )
  }

  if (!user || !session) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-3xl font-bold">AI Email Assistant</CardTitle>
            <CardDescription className="text-base">
              Streamline your email responses with AI-powered assistance for small business owners.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              onClick={signInWithGoogle}
              variant="outline"
              size="lg"
              className="w-full"
            >
              <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Continue with Google
            </Button>
            
            <p className="mt-6 text-xs text-muted-foreground text-center">
              By signing in, you agree to connect your Gmail account to receive AI-powered email assistance.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Show onboarding if user hasn't completed it
  if (showOnboarding) {
    return (
      <BusinessOnboarding
        onComplete={handleOnboardingComplete}
        onSkip={handleOnboardingSkip}
      />
    )
  }

  return (
    <div>
      <Dashboard />
      
      {/* Logout button in top-right corner */}
      <div className="fixed top-4 right-4">
        <Button
          onClick={signOut}
          variant="outline"
          size="sm"
        >
          Sign Out
        </Button>
      </div>
    </div>
  )
}
