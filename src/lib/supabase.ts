import { createClient } from '@supabase/supabase-js'
// import { Database } from './database.types' // Temporarily disabled

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

// Debug: Check what we're getting from environment variables
console.log('Supabase URL from env:', supabaseUrl)
console.log('Supabase Key from env:', supabaseAnonKey ? 'Present (length: ' + supabaseAnonKey.length + ')' : 'Missing')
console.log('All NEXT_PUBLIC vars:', Object.keys(process.env).filter(key => key.startsWith('NEXT_PUBLIC')))

// Debug: Check if environment variables are loaded
if (!supabaseUrl || supabaseUrl.trim() === '') {
  throw new Error('Missing or empty NEXT_PUBLIC_SUPABASE_URL environment variable')
}
if (!supabaseAnonKey || supabaseAnonKey.trim() === '') {
  throw new Error('Missing or empty NEXT_PUBLIC_SUPABASE_ANON_KEY environment variable')
}

console.log('About to create Supabase client with:', {
  url: supabaseUrl,
  keyLength: supabaseAnonKey?.length,
  keyStart: supabaseAnonKey?.substring(0, 10) + '...'
})

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'pkce'
  }
})

console.log('Supabase client created successfully')

// Server-side client with service role key
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
console.log('Service role key present:', !!serviceRoleKey, 'Length:', serviceRoleKey?.length)

let supabaseAdmin: any = null

if (!serviceRoleKey) {
  console.warn('SUPABASE_SERVICE_ROLE_KEY not found, admin client will not be available')
} else {
  try {
    supabaseAdmin = createClient(supabaseUrl, serviceRoleKey)
    console.log('Supabase admin client created successfully')
  } catch (error) {
    console.error('Failed to create admin client:', error)
  }
}

export { supabaseAdmin }

// Database types
export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string
          email: string
          name: string | null
          image: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          name?: string | null
          image?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          name?: string | null
          image?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      emails: {
        Row: {
          id: string
          user_id: string
          gmail_id: string
          sender: string
          subject: string
          snippet: string
          body: string
          category: string | null
          confidence: number | null
          is_read: boolean
          received_at: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          gmail_id: string
          sender: string
          subject: string
          snippet: string
          body: string
          category?: string | null
          confidence?: number | null
          is_read?: boolean
          received_at: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          gmail_id?: string
          sender?: string
          subject?: string
          snippet?: string
          body?: string
          category?: string | null
          confidence?: number | null
          is_read?: boolean
          received_at?: string
          created_at?: string
          updated_at?: string
        }
      }
      drafts: {
        Row: {
          id: string
          email_id: string
          content: string
          status: 'pending' | 'approved' | 'sent' | 'rejected'
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          email_id: string
          content: string
          status?: 'pending' | 'approved' | 'sent' | 'rejected'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email_id?: string
          content?: string
          status?: 'pending' | 'approved' | 'sent' | 'rejected'
          created_at?: string
          updated_at?: string
        }
      }
    }
  }
}
