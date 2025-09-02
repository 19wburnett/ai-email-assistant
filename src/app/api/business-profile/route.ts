import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function POST(request: NextRequest) {
  try {
    const profile = await request.json()
    console.log('Received business profile:', profile)
    
    // Get the current user session using SSR client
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
    
    console.log('Business profile API - session:', session?.user?.id)
    console.log('Business profile API - error:', sessionError)
    
    if (sessionError || !session?.user) {
      console.log('No valid session for business profile save')
      console.log('Session error:', sessionError)
      console.log('Session data:', session)
      return NextResponse.json({ 
        error: 'Unauthorized', 
        details: 'No valid session found' 
      }, { status: 401 })
    }

    // First, try to insert or update the profile
    const { data: existingProfile, error: selectError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', session.user.id)
      .single()

    let error
    if (existingProfile) {
      // Update existing profile
      console.log('Updating existing profile for user:', session.user.id)
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          business_profile: profile,
          onboarding_completed: true,
          updated_at: new Date().toISOString()
        })
        .eq('id', session.user.id)
      error = updateError
    } else {
      // Insert new profile
      console.log('Creating new profile for user:', session.user.id)
      const { error: insertError } = await supabase
        .from('profiles')
        .insert({
          id: session.user.id,
          email: session.user.email,
          full_name: session.user.user_metadata?.full_name,
          avatar_url: session.user.user_metadata?.avatar_url,
          business_profile: profile,
          onboarding_completed: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
      error = insertError
    }

    if (error) {
      console.error('Error saving business profile:', error)
      return NextResponse.json({ 
        error: 'Failed to save profile', 
        details: error.message 
      }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error in business-profile API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function GET(request: NextRequest) {
  try {
    // Get the current user session using SSR client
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
      console.log('GET API: No valid session for business profile fetch')
      console.log('GET API: Session error:', sessionError)
      console.log('GET API: Session data:', session)
      return NextResponse.json({ 
        error: 'Unauthorized', 
        details: sessionError?.message || 'No session found' 
      }, { status: 401 })
    }

    // Get user's business profile
    const { data, error } = await supabase
      .from('profiles')
      .select('business_profile, onboarding_completed')
      .eq('id', session.user.id)
      .single()

    if (error) {
      console.error('Error fetching business profile:', error)
      return NextResponse.json({ error: 'Failed to fetch profile' }, { status: 500 })
    }

    return NextResponse.json({
      profile: data.business_profile,
      onboardingCompleted: data.onboarding_completed
    })
  } catch (error) {
    console.error('Error in business-profile GET API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
