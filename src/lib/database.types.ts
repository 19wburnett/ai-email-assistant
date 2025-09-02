export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          full_name: string | null
          avatar_url: string | null
          google_access_token: string | null
          google_refresh_token: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          full_name?: string | null
          avatar_url?: string | null
          google_access_token?: string | null
          google_refresh_token?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          full_name?: string | null
          avatar_url?: string | null
          google_access_token?: string | null
          google_refresh_token?: string | null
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
          thread_id: string | null
          parent_email_id: string | null
          conversation_position: number | null
          in_reply_to: string | null
          references: string | null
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
          thread_id?: string | null
          parent_email_id?: string | null
          conversation_position?: number | null
          in_reply_to?: string | null
          references?: string | null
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
          thread_id?: string | null
          parent_email_id?: string | null
          conversation_position?: number | null
          in_reply_to?: string | null
          references?: string | null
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
