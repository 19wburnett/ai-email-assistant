'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase-simple'

export default function AuthCallback() {
  const router = useRouter()

  useEffect(() => {
    const handleAuthCallback = async () => {
      try {
        // Get the current URL to check for auth parameters
        const url = new URL(window.location.href)
        const hashParams = new URLSearchParams(url.hash.substring(1))
        const queryParams = new URLSearchParams(url.search)
        
        console.log('Auth callback - URL:', url.href)
        console.log('Auth callback - Hash params:', Object.fromEntries(hashParams.entries()))
        console.log('Auth callback - Query params:', Object.fromEntries(queryParams.entries()))
        
        // Check if we have auth parameters in the URL (either hash or query)
        if (hashParams.has('access_token') || hashParams.has('error') || queryParams.has('code') || queryParams.has('error')) {
          console.log('OAuth callback detected, processing...')
          
          // Let Supabase handle the OAuth callback
          const { data, error } = await supabase.auth.getSession()
          
          if (error) {
            console.error('Auth callback error:', error)
            router.push('/?error=auth_callback_error')
            return
          }

          if (data.session) {
            console.log('Auth successful, redirecting to dashboard')
            // Small delay to ensure session is fully processed
            setTimeout(() => {
              router.push('/')
            }, 100)
          } else {
            console.log('No session found after OAuth callback')
            router.push('/?error=no_session')
          }
        } else {
          // No OAuth parameters, just check for existing session
          const { data, error } = await supabase.auth.getSession()
          
          if (error) {
            console.error('Session check error:', error)
            router.push('/?error=session_error')
            return
          }

          if (data.session) {
            console.log('Existing session found, redirecting to dashboard')
            router.push('/')
          } else {
            console.log('No session found, redirecting to login')
            router.push('/')
          }
        }
      } catch (error) {
        console.error('Unexpected error in auth callback:', error)
        router.push('/?error=unexpected_error')
      }
    }

    handleAuthCallback()
  }, [router])

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
        <p className="text-muted-foreground">Completing sign in...</p>
      </div>
    </div>
  )
}
