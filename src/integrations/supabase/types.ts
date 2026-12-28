export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      admin_broadcast_dismissals: {
        Row: {
          broadcast_id: string
          dismissed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          broadcast_id: string
          dismissed_at?: string
          user_id: string
        }
        Update: {
          broadcast_id?: string
          dismissed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_broadcast_dismissals_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "admin_broadcasts"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_broadcasts: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          cta_label: string | null
          cta_url: string | null
          ends_at: string | null
          id: string
          message: string
          starts_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          ends_at?: string | null
          id?: string
          message: string
          starts_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          ends_at?: string | null
          id?: string
          message?: string
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      ambassador_enrollments: {
        Row: {
          agreed_terms_at: string
          created_at: string
          referral_code: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          agreed_terms_at?: string
          created_at?: string
          referral_code: string
          status?: string
          user_id: string
        }
        Update: {
          agreed_terms_at?: string
          created_at?: string
          referral_code?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      ambassador_payout_requests: {
        Row: {
          account_name: string
          account_number: string
          admin_notes: string | null
          amount: number
          bank_name: string
          created_at: string
          id: string
          reviewed_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          account_number: string
          admin_notes?: string | null
          amount: number
          bank_name: string
          created_at?: string
          id?: string
          reviewed_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          account_name?: string
          account_number?: string
          admin_notes?: string | null
          amount?: number
          bank_name?: string
          created_at?: string
          id?: string
          reviewed_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ambassador_referrals: {
        Row: {
          created_at: string
          id: string
          referral_code: string
          referred_user_id: string
          referrer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          referral_code: string
          referred_user_id: string
          referrer_id: string
        }
        Update: {
          created_at?: string
          id?: string
          referral_code?: string
          referred_user_id?: string
          referrer_id?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          created_at: string
          event_data: Json | null
          event_type: string
          id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_data?: Json | null
          event_type: string
          id?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          event_data?: Json | null
          event_type?: string
          id?: string
          user_id?: string | null
        }
        Relationships: []
      }
      appointments: {
        Row: {
          appointment_type: string
          created_at: string
          doctor_id: string
          facility_id: string | null
          id: string
          notes: string | null
          patient_id: string
          payment_amount: number | null
          payment_reference: string | null
          payment_status: string | null
          reason: string | null
          registration_code: string | null
          scheduled_date: string | null
          scheduled_time: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_type?: string
          created_at?: string
          doctor_id: string
          facility_id?: string | null
          id?: string
          notes?: string | null
          patient_id: string
          payment_amount?: number | null
          payment_reference?: string | null
          payment_status?: string | null
          reason?: string | null
          registration_code?: string | null
          scheduled_date?: string | null
          scheduled_time?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_type?: string
          created_at?: string
          doctor_id?: string
          facility_id?: string | null
          id?: string
          notes?: string | null
          patient_id?: string
          payment_amount?: number | null
          payment_reference?: string | null
          payment_status?: string | null
          reason?: string | null
          registration_code?: string | null
          scheduled_date?: string | null
          scheduled_time?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      automation_emails: {
        Row: {
          attempts: number
          cancelled_at: string | null
          claimed_at: string | null
          event_key: string
          fire_at: string
          id: string
          kind: string
          lease_token: string | null
          payload: NonNullable<Json>
          sent_at: string | null
          source_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          cancelled_at?: string | null
          claimed_at?: string | null
          event_key: string
          fire_at?: string
          id?: string
          kind: string
          lease_token?: string | null
          payload?: NonNullable<Json>
          sent_at?: string | null
          source_id?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          cancelled_at?: string | null
          claimed_at?: string | null
          event_key?: string
          fire_at?: string
          id?: string
          kind?: string
          lease_token?: string | null
          payload?: NonNullable<Json>
          sent_at?: string | null
          source_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_emails_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      automation_preferences: {
        Row: {
          emails_enabled: boolean
          timezone: string
          updated_at: string
          user_id: string
          wellness_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          emails_enabled?: boolean
          timezone?: string
          updated_at?: string
          user_id: string
          wellness_enabled?: boolean
        }
        Update: {
          emails_enabled?: boolean
          timezone?: string
          updated_at?: string
          user_id?: string
          wellness_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "automation_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
        ]
      }
      baby_growth_data: {
        Row: {
          development: string | null
          length_cm: number | null
          milestones: string[] | null
          size_comparison: string
          size_emoji: string | null
          week: number
          weight_g: number | null
        }
        ComputedFields: never
        Insert: {
          development?: string | null
          length_cm?: number | null
          milestones?: string[] | null
          size_comparison: string
          size_emoji?: string | null
          week: number
          weight_g?: number | null
        }
        Update: {
          development?: string | null
          length_cm?: number | null
          milestones?: string[] | null
          size_comparison?: string
          size_emoji?: string | null
          week?: number
          weight_g?: number | null
        }
        Relationships: []
      }
      blog_comments: {
        Row: {
          approved: boolean | null
          author_email: string
          author_name: string
          content: string
          created_at: string
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean | null
          author_email: string
          author_name: string
          content: string
          created_at?: string
          id?: string
          post_id: string
        }
        Update: {
          approved?: boolean | null
          author_email?: string
          author_name?: string
          content?: string
          created_at?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_post_likes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "blog_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_posts: {
        Row: {
          author_id: string
          category: string | null
          content: string
          cover_image: string | null
          created_at: string
          excerpt: string | null
          id: string
          meta_description: string | null
          meta_keywords: string[] | null
          og_image: string | null
          published: boolean | null
          published_at: string | null
          slug: string
          tags: string[] | null
          title: string
          updated_at: string
          views: number | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          category?: string | null
          content: string
          cover_image?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          meta_description?: string | null
          meta_keywords?: string[] | null
          og_image?: string | null
          published?: boolean | null
          published_at?: string | null
          slug: string
          tags?: string[] | null
          title: string
          updated_at?: string
          views?: number | null
        }
        Update: {
          author_id?: string
          category?: string | null
          content?: string
          cover_image?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          meta_description?: string | null
          meta_keywords?: string[] | null
          og_image?: string | null
          published?: boolean | null
          published_at?: string | null
          slug?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
          views?: number | null
        }
        Relationships: []
      }
      call_logs: {
        Row: {
          created_at: string
          event: string
          id: string
          metadata: Json | null
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          id?: string
          metadata?: Json | null
          session_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event?: string
          id?: string
          metadata?: Json | null
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "call_logs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "call_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      call_sessions: {
        Row: {
          appointment_id: string | null
          call_type: string | null
          caller_id: string
          channel_name: string | null
          created_at: string
          ended_at: string | null
          id: string
          receiver_id: string
          started_at: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          call_type?: string | null
          caller_id: string
          channel_name?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          receiver_id: string
          started_at?: string | null
          status?: string | null
        }
        Update: {
          appointment_id?: string | null
          call_type?: string | null
          caller_id?: string
          channel_name?: string | null
          created_at?: string
          ended_at?: string | null
          id?: string
          receiver_id?: string
          started_at?: string | null
          status?: string | null
        }
        Relationships: []
      }
      chat_sessions: {
        Row: {
          created_at: string
          id: string
          metadata: Json | null
          session_type: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json | null
          session_type?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json | null
          session_type?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chats: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role?: string
          session_id?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          session_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chats_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      clarifying_questions: {
        Row: {
          answer: string | null
          created_at: string
          id: string
          question: string
          session_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          created_at?: string
          id?: string
          question: string
          session_id?: string | null
          user_id: string
        }
        Update: {
          answer?: string | null
          created_at?: string
          id?: string
          question?: string
          session_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      conditions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          severity: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          severity?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          severity?: string | null
        }
        Relationships: []
      }
      consultation_call_signals: {
        Row: {
          created_at: string
          id: string
          payload: NonNullable<Json>
          sender_id: string
          session_id: string
          signal_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          payload: NonNullable<Json>
          sender_id: string
          session_id: string
          signal_type: string
        }
        Update: {
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          sender_id?: string
          session_id?: string
          signal_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultation_call_signals_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "consultation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      consultation_messages: {
        Row: {
          content: string | null
          created_at: string
          id: string
          image_url: string | null
          message_type: string
          read_at: string | null
          sender_id: string
          sender_role: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          message_type?: string
          read_at?: string | null
          sender_id: string
          sender_role?: string
          session_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          message_type?: string
          read_at?: string | null
          sender_id?: string
          sender_role?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultation_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "consultation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      consultation_payments: {
        Row: {
          amount: number
          appointment_id: string | null
          created_at: string
          currency: string | null
          doctor_id: string
          id: string
          patient_id: string
          payment_method: string | null
          payment_reference: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          appointment_id?: string | null
          created_at?: string
          currency?: string | null
          doctor_id: string
          id?: string
          patient_id: string
          payment_method?: string | null
          payment_reference?: string | null
          status?: string
        }
        Update: {
          amount?: number
          appointment_id?: string | null
          created_at?: string
          currency?: string | null
          doctor_id?: string
          id?: string
          patient_id?: string
          payment_method?: string | null
          payment_reference?: string | null
          status?: string
        }
        Relationships: []
      }
      consultation_sessions: {
        Row: {
          conditions: string[] | null
          consult_type: string
          created_at: string
          doctor_id: string | null
          duration_answer: string | null
          ended_at: string | null
          ends_at: string | null
          fee: number
          id: string
          is_emergency: boolean
          mode: string
          other_symptoms: string[] | null
          patient_id: string
          patient_joined_at: string | null
          payment_method: string | null
          payment_reference: string | null
          scheduled_at: string | null
          severity: number | null
          started_at: string | null
          status: string
          symptoms: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conditions?: string[] | null
          consult_type?: string
          created_at?: string
          doctor_id?: string | null
          duration_answer?: string | null
          ended_at?: string | null
          ends_at?: string | null
          fee?: number
          id?: string
          is_emergency?: boolean
          mode?: string
          other_symptoms?: string[] | null
          patient_id: string
          patient_joined_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          scheduled_at?: string | null
          severity?: number | null
          started_at?: string | null
          status?: string
          symptoms?: string | null
          updated_at?: string
        }
        Update: {
          conditions?: string[] | null
          consult_type?: string
          created_at?: string
          doctor_id?: string | null
          duration_answer?: string | null
          ended_at?: string | null
          ends_at?: string | null
          fee?: number
          id?: string
          is_emergency?: boolean
          mode?: string
          other_symptoms?: string[] | null
          patient_id?: string
          patient_joined_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          scheduled_at?: string | null
          severity?: number | null
          started_at?: string | null
          status?: string
          symptoms?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      cycle_records: {
        Row: {
          created_at: string
          cycle_end_date: string | null
          cycle_start_date: string
          id: string
          notes: string | null
          period_length: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cycle_end_date?: string | null
          cycle_start_date: string
          id?: string
          notes?: string | null
          period_length?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          cycle_end_date?: string | null
          cycle_start_date?: string
          id?: string
          notes?: string | null
          period_length?: number | null
          user_id?: string
        }
        Relationships: []
      }
      daily_health_logs: {
        Row: {
          created_at: string
          energy: string | null
          exercise_minutes: number | null
          id: string
          log_date: string
          mood: string | null
          notes: string | null
          sleep_hours: number | null
          updated_at: string
          user_id: string
          water_glasses: number | null
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          energy?: string | null
          exercise_minutes?: number | null
          id?: string
          log_date?: string
          mood?: string | null
          notes?: string | null
          sleep_hours?: number | null
          updated_at?: string
          user_id: string
          water_glasses?: number | null
          weight_kg?: number | null
        }
        Update: {
          created_at?: string
          energy?: string | null
          exercise_minutes?: number | null
          id?: string
          log_date?: string
          mood?: string | null
          notes?: string | null
          sleep_hours?: number | null
          updated_at?: string
          user_id?: string
          water_glasses?: number | null
          weight_kg?: number | null
        }
        Relationships: []
      }
      daily_question_answers: {
        Row: {
          answer: string
          answered_on: string
          created_at: string
          id: string
          question_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          answered_on?: string
          created_at?: string
          id?: string
          question_id: string
          user_id: string
        }
        Update: {
          answer?: string
          answered_on?: string
          created_at?: string
          id?: string
          question_id?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_questions: {
        Row: {
          category: string | null
          created_at: string
          id: string
          is_active: boolean
          options: Json | null
          question: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          options?: Json | null
          question: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          options?: Json | null
          question?: string
        }
        Relationships: []
      }
      daily_tips: {
        Row: {
          created_at: string
          date: string
          id: string
          tip_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          id?: string
          tip_id?: string | null
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          tip_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_tips_tip_id_fkey"
            columns: ["tip_id"]
            isOneToOne: false
            referencedRelation: "health_tips"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_codes: {
        Row: {
          attempts: number
          code: string
          created_at: string
          delivery_id: string
          order_id: string
          patient_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code: string
          created_at?: string
          delivery_id: string
          order_id: string
          patient_id: string
        }
        Update: {
          attempts?: number
          code?: string
          created_at?: string
          delivery_id?: string
          order_id?: string
          patient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_codes_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: true
            referencedRelation: "delivery_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_orders: {
        Row: {
          assigned_at: string | null
          created_at: string
          delivered_at: string | null
          delivery_address: string | null
          delivery_fee: number
          id: string
          logistics_company_id: string | null
          notes: string | null
          order_id: string
          patient_id: string | null
          pharmacy_id: string
          pickup_address: string | null
          recipient_name: string | null
          recipient_phone: string | null
          rider_name: string | null
          rider_phone: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_address?: string | null
          delivery_fee?: number
          id?: string
          logistics_company_id?: string | null
          notes?: string | null
          order_id: string
          patient_id?: string | null
          pharmacy_id: string
          pickup_address?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          rider_name?: string | null
          rider_phone?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_at?: string | null
          created_at?: string
          delivered_at?: string | null
          delivery_address?: string | null
          delivery_fee?: number
          id?: string
          logistics_company_id?: string | null
          notes?: string | null
          order_id?: string
          patient_id?: string | null
          pharmacy_id?: string
          pickup_address?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          rider_name?: string | null
          rider_phone?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_orders_logistics_company_id_fkey"
            columns: ["logistics_company_id"]
            isOneToOne: false
            referencedRelation: "logistics_companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_orders_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pharmacy_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_orders_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      doctor_availability: {
        Row: {
          created_at: string
          day_of_week: number
          doctor_id: string
          end_time: string
          id: string
          is_available: boolean | null
          start_time: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_week: number
          doctor_id: string
          end_time: string
          id?: string
          is_available?: boolean | null
          start_time: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          doctor_id?: string
          end_time?: string
          id?: string
          is_available?: boolean | null
          start_time?: string
        }
        Relationships: []
      }
      doctor_earnings: {
        Row: {
          admin_fee: number
          doctor_earnings: number
          doctor_id: string
          earned_at: string
          id: string
          patient_id: string | null
          patient_payment: number
          session_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_fee?: number
          doctor_earnings?: number
          doctor_id: string
          earned_at?: string
          id?: string
          patient_id?: string | null
          patient_payment?: number
          session_id: string
          status?: string
        }
        Update: {
          admin_fee?: number
          doctor_earnings?: number
          doctor_id?: string
          earned_at?: string
          id?: string
          patient_id?: string | null
          patient_payment?: number
          session_id?: string
          status?: string
        }
        Relationships: []
      }
      doctor_reviews: {
        Row: {
          appointment_id: string | null
          comment: string | null
          created_at: string
          doctor_id: string
          id: string
          patient_id: string
          rating: number
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          comment?: string | null
          created_at?: string
          doctor_id: string
          id?: string
          patient_id: string
          rating: number
        }
        Update: {
          appointment_id?: string | null
          comment?: string | null
          created_at?: string
          doctor_id?: string
          id?: string
          patient_id?: string
          rating?: number
        }
        Relationships: []
      }
      doctors: {
        Row: {
          bio: string | null
          consultation_fee: number | null
          created_at: string
          home_service_fee: number | null
          id: string
          kyc_documents: Json | null
          latitude: number | null
          license_number: string | null
          longitude: number | null
          offers_home_service: boolean | null
          profile_id: string | null
          rating: number | null
          service_locations: Json | null
          specialization: string
          total_reviews: number | null
          updated_at: string
          user_id: string
          verification_status: string
          years_of_experience: number | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          consultation_fee?: number | null
          created_at?: string
          home_service_fee?: number | null
          id?: string
          kyc_documents?: Json | null
          latitude?: number | null
          license_number?: string | null
          longitude?: number | null
          offers_home_service?: boolean | null
          profile_id?: string | null
          rating?: number | null
          service_locations?: Json | null
          specialization: string
          total_reviews?: number | null
          updated_at?: string
          user_id: string
          verification_status?: string
          years_of_experience?: number | null
        }
        Update: {
          bio?: string | null
          consultation_fee?: number | null
          created_at?: string
          home_service_fee?: number | null
          id?: string
          kyc_documents?: Json | null
          latitude?: number | null
          license_number?: string | null
          longitude?: number | null
          offers_home_service?: boolean | null
          profile_id?: string | null
          rating?: number | null
          service_locations?: Json | null
          specialization?: string
          total_reviews?: number | null
          updated_at?: string
          user_id?: string
          verification_status?: string
          years_of_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "doctors_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      drug_reminders: {
        Row: {
          created_at: string
          dosage: string | null
          drug_name: string
          frequency: string
          id: string
          is_active: boolean
          remind_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dosage?: string | null
          drug_name: string
          frequency?: string
          id?: string
          is_active?: boolean
          remind_at: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dosage?: string | null
          drug_name?: string
          frequency?: string
          id?: string
          is_active?: boolean
          remind_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      drugs: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          dosage_form: string | null
          generic_name: string | null
          id: string
          manufacturer: string | null
          name: string
          requires_prescription: boolean | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          dosage_form?: string | null
          generic_name?: string | null
          id?: string
          manufacturer?: string | null
          name: string
          requires_prescription?: boolean | null
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          dosage_form?: string | null
          generic_name?: string | null
          id?: string
          manufacturer?: string | null
          name?: string
          requires_prescription?: boolean | null
        }
        Relationships: []
      }
      exchange_rates: {
        Row: {
          base_currency: string
          id: string
          rate: number
          target_currency: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_currency?: string
          id?: string
          rate: number
          target_currency: string
          updated_at?: string
        }
        Update: {
          base_currency?: string
          id?: string
          rate?: number
          target_currency?: string
          updated_at?: string
        }
        Relationships: []
      }
      facilities: {
        Row: {
          address: string | null
          admin_user_id: string | null
          city: string | null
          country: string | null
          created_at: string
          email: string | null
          facility_type: string | null
          id: string
          is_verified: boolean | null
          latitude: number | null
          longitude: number | null
          name: string
          phone: string | null
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_user_id?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          facility_type?: string | null
          id?: string
          is_verified?: boolean | null
          latitude?: number | null
          longitude?: number | null
          name: string
          phone?: string | null
          state?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          admin_user_id?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          facility_type?: string | null
          id?: string
          is_verified?: boolean | null
          latitude?: number | null
          longitude?: number | null
          name?: string
          phone?: string | null
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      facility_patient_records: {
        Row: {
          created_at: string
          created_by: string | null
          diagnosis: string | null
          facility_id: string
          follow_up_date: string | null
          id: string
          patient_id: string
          registration_code_id: string | null
          treatment_notes: string | null
          updated_at: string
          vitals: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          diagnosis?: string | null
          facility_id: string
          follow_up_date?: string | null
          id?: string
          patient_id: string
          registration_code_id?: string | null
          treatment_notes?: string | null
          updated_at?: string
          vitals?: Json | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          diagnosis?: string | null
          facility_id?: string
          follow_up_date?: string | null
          id?: string
          patient_id?: string
          registration_code_id?: string | null
          treatment_notes?: string | null
          updated_at?: string
          vitals?: Json | null
        }
        Relationships: []
      }
      facility_staff: {
        Row: {
          created_at: string
          facility_id: string
          id: string
          is_active: boolean | null
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          facility_id: string
          id?: string
          is_active?: boolean | null
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          facility_id?: string
          id?: string
          is_active?: boolean | null
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "facility_staff_facility_id_fkey"
            columns: ["facility_id"]
            isOneToOne: false
            referencedRelation: "facilities"
            referencedColumns: ["id"]
          },
        ]
      }
      fertility_predictions: {
        Row: {
          conception_probability: Json | null
          created_at: string
          cycle_start_date: string
          fertile_window_end: string | null
          fertile_window_start: string | null
          id: string
          ovulation_date: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conception_probability?: Json | null
          created_at?: string
          cycle_start_date: string
          fertile_window_end?: string | null
          fertile_window_start?: string | null
          id?: string
          ovulation_date?: string | null
          user_id: string
        }
        Update: {
          conception_probability?: Json | null
          created_at?: string
          cycle_start_date?: string
          fertile_window_end?: string | null
          fertile_window_start?: string | null
          id?: string
          ovulation_date?: string | null
          user_id?: string
        }
        Relationships: []
      }
      health_tips: {
        Row: {
          category: string | null
          created_at: string
          id: string
          tip: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          id?: string
          tip: string
        }
        Update: {
          category?: string | null
          created_at?: string
          id?: string
          tip?: string
        }
        Relationships: []
      }
      herbal_article_audit: {
        Row: {
          action: string
          admin_id: string | null
          article_id: string | null
          created_at: string
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          article_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          admin_id?: string | null
          article_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      herbal_articles: {
        Row: {
          content: string
          created_at: string
          excerpt: string | null
          id: string
          image_url: string | null
          is_approved: boolean | null
          is_published: boolean | null
          practitioner_id: string
          title: string
          updated_at: string
          views: number | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          excerpt?: string | null
          id?: string
          image_url?: string | null
          is_approved?: boolean | null
          is_published?: boolean | null
          practitioner_id: string
          title: string
          updated_at?: string
          views?: number | null
        }
        Update: {
          content?: string
          created_at?: string
          excerpt?: string | null
          id?: string
          image_url?: string | null
          is_approved?: boolean | null
          is_published?: boolean | null
          practitioner_id?: string
          title?: string
          updated_at?: string
          views?: number | null
        }
        Relationships: []
      }
      herbal_consultations: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          patient_id: string
          practitioner_id: string
          scheduled_at: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          patient_id: string
          practitioner_id: string
          scheduled_at?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          patient_id?: string
          practitioner_id?: string
          scheduled_at?: string | null
          status?: string | null
        }
        Relationships: []
      }
      herbal_messages: {
        Row: {
          consultation_id: string | null
          content: string
          created_at: string
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          consultation_id?: string | null
          content: string
          created_at?: string
          id?: string
          sender_id: string
        }
        Update: {
          consultation_id?: string | null
          content?: string
          created_at?: string
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "herbal_messages_consultation_id_fkey"
            columns: ["consultation_id"]
            isOneToOne: false
            referencedRelation: "herbal_consultations"
            referencedColumns: ["id"]
          },
        ]
      }
      herbal_practitioners: {
        Row: {
          address: string | null
          bio: string | null
          business_name: string | null
          created_at: string
          email: string | null
          id: string
          is_verified: boolean | null
          latitude: number | null
          longitude: number | null
          phone: string | null
          rating: number | null
          specialization: string | null
          total_reviews: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          bio?: string | null
          business_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_verified?: boolean | null
          latitude?: number | null
          longitude?: number | null
          phone?: string | null
          rating?: number | null
          specialization?: string | null
          total_reviews?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          bio?: string | null
          business_name?: string | null
          created_at?: string
          email?: string | null
          id?: string
          is_verified?: boolean | null
          latitude?: number | null
          longitude?: number | null
          phone?: string | null
          rating?: number | null
          specialization?: string | null
          total_reviews?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      herbal_remedies: {
        Row: {
          created_at: string
          currency: string | null
          description: string | null
          id: string
          image_url: string | null
          ingredients: string[] | null
          is_approved: boolean | null
          name: string
          practitioner_id: string
          price: number | null
          stock: number | null
          updated_at: string
          usage_instructions: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          ingredients?: string[] | null
          is_approved?: boolean | null
          name: string
          practitioner_id: string
          price?: number | null
          stock?: number | null
          updated_at?: string
          usage_instructions?: string | null
        }
        Update: {
          created_at?: string
          currency?: string | null
          description?: string | null
          id?: string
          image_url?: string | null
          ingredients?: string[] | null
          is_approved?: boolean | null
          name?: string
          practitioner_id?: string
          price?: number | null
          stock?: number | null
          updated_at?: string
          usage_instructions?: string | null
        }
        Relationships: []
      }
      herbal_remedy_audit: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          id: string
          reason: string | null
          remedy_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          remedy_id?: string | null
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          id?: string
          reason?: string | null
          remedy_id?: string | null
        }
        Relationships: []
      }
      home_visit_requests: {
        Row: {
          address: string | null
          appointment_id: string | null
          created_at: string
          doctor_id: string
          id: string
          latitude: number | null
          longitude: number | null
          notes: string | null
          patient_id: string
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          appointment_id?: string | null
          created_at?: string
          doctor_id: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          notes?: string | null
          patient_id: string
          status?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          appointment_id?: string | null
          created_at?: string
          doctor_id?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          notes?: string | null
          patient_id?: string
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      home_visit_reviews: {
        Row: {
          comment: string | null
          created_at: string
          doctor_id: string
          home_visit_request_id: string | null
          id: string
          patient_id: string
          rating: number
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          doctor_id: string
          home_visit_request_id?: string | null
          id?: string
          patient_id: string
          rating: number
        }
        Update: {
          comment?: string | null
          created_at?: string
          doctor_id?: string
          home_visit_request_id?: string | null
          id?: string
          patient_id?: string
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "home_visit_reviews_home_visit_request_id_fkey"
            columns: ["home_visit_request_id"]
            isOneToOne: false
            referencedRelation: "home_visit_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      hospital_registrations: {
        Row: {
          address: string | null
          admin_notes: string | null
          city: string | null
          contact_person: string | null
          country: string | null
          created_at: string
          email: string
          hospital_name: string
          id: string
          phone: string | null
          registration_number: string | null
          state: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_notes?: string | null
          city?: string | null
          contact_person?: string | null
          country?: string | null
          created_at?: string
          email: string
          hospital_name: string
          id?: string
          phone?: string | null
          registration_number?: string | null
          state?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          admin_notes?: string | null
          city?: string | null
          contact_person?: string | null
          country?: string | null
          created_at?: string
          email?: string
          hospital_name?: string
          id?: string
          phone?: string | null
          registration_number?: string | null
          state?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      hydration_slots: {
        Row: {
          created_at: string
          id: string
          log_date: string
          ml: number
          scheduled_at: string
          slot_index: number
          status: string
          taken_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          log_date?: string
          ml?: number
          scheduled_at: string
          slot_index: number
          status?: string
          taken_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          log_date?: string
          ml?: number
          scheduled_at?: string
          slot_index?: number
          status?: string
          taken_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      insights_reports: {
        Row: {
          generated_at: string
          id: string
          payload: Json | null
          period_end: string
          period_start: string
          report_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          generated_at?: string
          id?: string
          payload?: Json | null
          period_end: string
          period_start: string
          report_type: string
          user_id: string
        }
        Update: {
          generated_at?: string
          id?: string
          payload?: Json | null
          period_end?: string
          period_start?: string
          report_type?: string
          user_id?: string
        }
        Relationships: []
      }
      lab_orders: {
        Row: {
          collected_at: string | null
          completed_at: string | null
          created_at: string
          id: string
          in_progress_at: string | null
          ordered_at: string
          patient_id: string
          result_url: string | null
          session_id: string | null
          status: string
          test_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          collected_at?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          in_progress_at?: string | null
          ordered_at?: string
          patient_id: string
          result_url?: string | null
          session_id?: string | null
          status?: string
          test_name: string
          updated_at?: string
        }
        Update: {
          collected_at?: string | null
          completed_at?: string | null
          created_at?: string
          id?: string
          in_progress_at?: string | null
          ordered_at?: string
          patient_id?: string
          result_url?: string | null
          session_id?: string | null
          status?: string
          test_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      laboratories: {
        Row: {
          address: string | null
          admin_notes: string | null
          city: string | null
          contact_person: string | null
          created_at: string
          description: string | null
          email: string | null
          home_collection: boolean
          id: string
          is_active: boolean
          name: string
          opening_hours: string | null
          owner_user_id: string
          phone: string | null
          registration_number: string | null
          state: string | null
          status: string
          tests_offered: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_notes?: string | null
          city?: string | null
          contact_person?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          home_collection?: boolean
          id?: string
          is_active?: boolean
          name: string
          opening_hours?: string | null
          owner_user_id: string
          phone?: string | null
          registration_number?: string | null
          state?: string | null
          status?: string
          tests_offered?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          admin_notes?: string | null
          city?: string | null
          contact_person?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          home_collection?: boolean
          id?: string
          is_active?: boolean
          name?: string
          opening_hours?: string | null
          owner_user_id?: string
          phone?: string | null
          registration_number?: string | null
          state?: string | null
          status?: string
          tests_offered?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      logistics_companies: {
        Row: {
          address: string | null
          admin_notes: string | null
          city: string | null
          contact_person: string | null
          coverage_areas: string | null
          created_at: string
          description: string | null
          email: string | null
          id: string
          is_active: boolean
          name: string
          owner_user_id: string
          phone: string | null
          rating: number
          registration_number: string | null
          state: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_notes?: string | null
          city?: string | null
          contact_person?: string | null
          coverage_areas?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          owner_user_id: string
          phone?: string | null
          rating?: number
          registration_number?: string | null
          state?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          admin_notes?: string | null
          city?: string | null
          contact_person?: string | null
          coverage_areas?: string | null
          created_at?: string
          description?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          owner_user_id?: string
          phone?: string | null
          rating?: number
          registration_number?: string | null
          state?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      medical_result_scans: {
        Row: {
          amount: number
          created_at: string
          error_message: string | null
          file_name: string | null
          file_path: string
          findings_count: number | null
          flagged_count: number | null
          id: string
          interpretation_json: Json | null
          paid_at: string | null
          payment_reference: string | null
          status: string
          summary_teaser: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          error_message?: string | null
          file_name?: string | null
          file_path: string
          findings_count?: number | null
          flagged_count?: number | null
          id?: string
          interpretation_json?: Json | null
          paid_at?: string | null
          payment_reference?: string | null
          status?: string
          summary_teaser?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          error_message?: string | null
          file_name?: string | null
          file_path?: string
          findings_count?: number | null
          flagged_count?: number | null
          id?: string
          interpretation_json?: Json | null
          paid_at?: string | null
          payment_reference?: string | null
          status?: string
          summary_teaser?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      medication_doses: {
        Row: {
          created_at: string
          dosage: string | null
          dose_change: number
          drug_name: string
          id: string
          notes: string | null
          reminder_id: string | null
          scheduled_at: string
          status: string
          taken_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dosage?: string | null
          dose_change?: number
          drug_name: string
          id?: string
          notes?: string | null
          reminder_id?: string | null
          scheduled_at: string
          status?: string
          taken_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          dosage?: string | null
          dose_change?: number
          drug_name?: string
          id?: string
          notes?: string | null
          reminder_id?: string | null
          scheduled_at?: string
          status?: string
          taken_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "medication_doses_reminder_id_fkey"
            columns: ["reminder_id"]
            isOneToOne: false
            referencedRelation: "drug_reminders"
            referencedColumns: ["id"]
          },
        ]
      }
      meditation_sessions: {
        Row: {
          actual_minutes: number | null
          completed: boolean
          created_at: string
          ended_at: string | null
          id: string
          planned_minutes: number
          points_change: number
          sound_id: string | null
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_minutes?: number | null
          completed?: boolean
          created_at?: string
          ended_at?: string | null
          id?: string
          planned_minutes: number
          points_change?: number
          sound_id?: string | null
          started_at?: string
          user_id: string
        }
        Update: {
          actual_minutes?: number | null
          completed?: boolean
          created_at?: string
          ended_at?: string | null
          id?: string
          planned_minutes?: number
          points_change?: number
          sound_id?: string | null
          started_at?: string
          user_id?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          appointment_id: string | null
          content: string
          created_at: string
          id: string
          read: boolean | null
          receiver_id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          content: string
          created_at?: string
          id?: string
          read?: boolean | null
          receiver_id: string
          sender_id: string
        }
        Update: {
          appointment_id?: string | null
          content?: string
          created_at?: string
          id?: string
          read?: boolean | null
          receiver_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          message: string
          metadata: Json | null
          read: boolean | null
          title: string
          type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          metadata?: Json | null
          read?: boolean | null
          title: string
          type?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          metadata?: Json | null
          read?: boolean | null
          title?: string
          type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      onboarding_emails: {
        Row: {
          attempts: number
          claimed_at: string | null
          first_name: string
          id: string
          kind: string
          organization: string
          queued_at: string
          referral_code: string
          sent_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string | null
          first_name?: string
          id?: string
          kind: string
          organization?: string
          queued_at?: string
          referral_code?: string
          sent_at?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          first_name?: string
          id?: string
          kind?: string
          organization?: string
          queued_at?: string
          referral_code?: string
          sent_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          created_at: string
          currency: string | null
          id: string
          items: NonNullable<Json>
          payment_reference: string | null
          shipping_address: Json | null
          status: string | null
          total_amount: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string | null
          id?: string
          items: NonNullable<Json>
          payment_reference?: string | null
          shipping_address?: Json | null
          status?: string | null
          total_amount: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          currency?: string | null
          id?: string
          items?: NonNullable<Json>
          payment_reference?: string | null
          shipping_address?: Json | null
          status?: string | null
          total_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      patient_intake: {
        Row: {
          allergies: string | null
          created_at: string
          current_medications: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relationship: string | null
          medical_history: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allergies?: string | null
          created_at?: string
          current_medications?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          medical_history?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          allergies?: string | null
          created_at?: string
          current_medications?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          medical_history?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      patient_prescriptions: {
        Row: {
          created_at: string
          doctor_id: string
          dosage: string | null
          drug_name: string
          duration: string | null
          frequency: string | null
          id: string
          patient_id: string
          prescription_id: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doctor_id: string
          dosage?: string | null
          drug_name: string
          duration?: string | null
          frequency?: string | null
          id?: string
          patient_id: string
          prescription_id?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string
          doctor_id?: string
          dosage?: string | null
          drug_name?: string
          duration?: string | null
          frequency?: string | null
          id?: string
          patient_id?: string
          prescription_id?: string | null
          status?: string | null
        }
        Relationships: []
      }
      patient_record_files: {
        Row: {
          appointment_id: string | null
          category: string
          created_at: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          notes: string | null
          patient_id: string
          session_id: string | null
          title: string
          updated_at: string
          uploaded_by: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          category?: string
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          notes?: string | null
          patient_id: string
          session_id?: string | null
          title: string
          updated_at?: string
          uploaded_by: string
          verified?: boolean
        }
        Update: {
          appointment_id?: string | null
          category?: string
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          notes?: string | null
          patient_id?: string
          session_id?: string | null
          title?: string
          updated_at?: string
          uploaded_by?: string
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "patient_record_files_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "consultation_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      patients: {
        Row: {
          created_at: string
          doctor_id: string
          id: string
          notes: string | null
          patient_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doctor_id: string
          id?: string
          notes?: string | null
          patient_id: string
        }
        Update: {
          created_at?: string
          doctor_id?: string
          id?: string
          notes?: string | null
          patient_id?: string
        }
        Relationships: []
      }
      pending_drug_approvals: {
        Row: {
          created_at: string
          doctor_id: string
          dosage: string | null
          drug_name: string
          id: string
          patient_id: string
          reason: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          doctor_id: string
          dosage?: string | null
          drug_name: string
          id?: string
          patient_id: string
          reason?: string | null
          status?: string | null
        }
        Update: {
          created_at?: string
          doctor_id?: string
          dosage?: string | null
          drug_name?: string
          id?: string
          patient_id?: string
          reason?: string | null
          status?: string | null
        }
        Relationships: []
      }
      period_logs: {
        Row: {
          created_at: string
          flow: string | null
          id: string
          log_date: string
          mood: string | null
          notes: string | null
          pain_level: number | null
          symptoms: string[] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          flow?: string | null
          id?: string
          log_date?: string
          mood?: string | null
          notes?: string | null
          pain_level?: number | null
          symptoms?: string[] | null
          user_id: string
        }
        Update: {
          created_at?: string
          flow?: string | null
          id?: string
          log_date?: string
          mood?: string | null
          notes?: string | null
          pain_level?: number | null
          symptoms?: string[] | null
          user_id?: string
        }
        Relationships: []
      }
      pharmacies: {
        Row: {
          address: string | null
          admin_notes: string | null
          city: string | null
          created_at: string
          delivery_eta: string | null
          description: string | null
          email: string | null
          id: string
          is_active: boolean
          license_number: string | null
          logo_url: string | null
          name: string
          opening_hours: string | null
          owner_user_id: string | null
          phone: string | null
          rating: number | null
          review_count: number | null
          state: string | null
          status: string
          stock_status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_notes?: string | null
          city?: string | null
          created_at?: string
          delivery_eta?: string | null
          description?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          license_number?: string | null
          logo_url?: string | null
          name: string
          opening_hours?: string | null
          owner_user_id?: string | null
          phone?: string | null
          rating?: number | null
          review_count?: number | null
          state?: string | null
          status?: string
          stock_status?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          admin_notes?: string | null
          city?: string | null
          created_at?: string
          delivery_eta?: string | null
          description?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          license_number?: string | null
          logo_url?: string | null
          name?: string
          opening_hours?: string | null
          owner_user_id?: string | null
          phone?: string | null
          rating?: number | null
          review_count?: number | null
          state?: string | null
          status?: string
          stock_status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      pharmacy_inventory: {
        Row: {
          created_at: string
          drug_name: string
          generic_name: string | null
          id: string
          is_available: boolean
          pharmacy_id: string
          quantity_available: number
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          drug_name: string
          generic_name?: string | null
          id?: string
          is_available?: boolean
          pharmacy_id: string
          quantity_available?: number
          unit_price?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          drug_name?: string
          generic_name?: string | null
          id?: string
          is_available?: boolean
          pharmacy_id?: string
          quantity_available?: number
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pharmacy_inventory_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      pharmacy_messages: {
        Row: {
          content: string | null
          created_at: string
          id: string
          image_url: string | null
          message_type: string
          order_id: string
          sender_id: string | null
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          message_type?: string
          order_id: string
          sender_id?: string | null
          sender_role?: string
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          message_type?: string
          order_id?: string
          sender_id?: string | null
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "pharmacy_messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "pharmacy_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pharmacy_orders: {
        Row: {
          created_at: string
          delivery_address: string | null
          id: string
          items: NonNullable<Json>
          patient_id: string
          pharmacy_id: string | null
          prescription_id: string | null
          rider_name: string | null
          rider_phone: string | null
          session_id: string | null
          status: string
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_address?: string | null
          id?: string
          items?: NonNullable<Json>
          patient_id: string
          pharmacy_id?: string | null
          prescription_id?: string | null
          rider_name?: string | null
          rider_phone?: string | null
          session_id?: string | null
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_address?: string | null
          id?: string
          items?: NonNullable<Json>
          patient_id?: string
          pharmacy_id?: string | null
          prescription_id?: string | null
          rider_name?: string | null
          rider_phone?: string | null
          session_id?: string | null
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pharmacy_orders_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      pharmacy_reports: {
        Row: {
          admin_notes: string | null
          created_at: string
          details: string | null
          id: string
          order_id: string | null
          pharmacy_id: string
          reason: string
          reporter_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          details?: string | null
          id?: string
          order_id?: string | null
          pharmacy_id: string
          reason: string
          reporter_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          details?: string | null
          id?: string
          order_id?: string | null
          pharmacy_id?: string
          reason?: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pharmacy_reports_pharmacy_id_fkey"
            columns: ["pharmacy_id"]
            isOneToOne: false
            referencedRelation: "pharmacies"
            referencedColumns: ["id"]
          },
        ]
      }
      pregnancy_logs: {
        Row: {
          created_at: string
          exercise_minutes: number | null
          id: string
          log_date: string
          mood: string | null
          notes: string | null
          sleep_hours: number | null
          symptoms: string[] | null
          user_id: string
          water_glasses: number | null
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercise_minutes?: number | null
          id?: string
          log_date?: string
          mood?: string | null
          notes?: string | null
          sleep_hours?: number | null
          symptoms?: string[] | null
          user_id: string
          water_glasses?: number | null
          weight_kg?: number | null
        }
        Update: {
          created_at?: string
          exercise_minutes?: number | null
          id?: string
          log_date?: string
          mood?: string | null
          notes?: string | null
          sleep_hours?: number | null
          symptoms?: string[] | null
          user_id?: string
          water_glasses?: number | null
          weight_kg?: number | null
        }
        Relationships: []
      }
      pregnancy_profiles: {
        Row: {
          created_at: string
          due_date: string | null
          lmp_date: string | null
          started_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_date?: string | null
          lmp_date?: string | null
          started_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          due_date?: string | null
          lmp_date?: string | null
          started_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      prescriptions: {
        Row: {
          appointment_id: string | null
          created_at: string
          diagnosis: string | null
          doctor_id: string
          dosage: string | null
          duration: string | null
          frequency: string | null
          id: string
          instructions: string | null
          medication: string
          patient_id: string
          session_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          created_at?: string
          diagnosis?: string | null
          doctor_id: string
          dosage?: string | null
          duration?: string | null
          frequency?: string | null
          id?: string
          instructions?: string | null
          medication: string
          patient_id: string
          session_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          diagnosis?: string | null
          doctor_id?: string
          dosage?: string | null
          duration?: string | null
          frequency?: string | null
          id?: string
          instructions?: string | null
          medication?: string
          patient_id?: string
          session_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      prescriptions_v2: {
        Row: {
          appointment_id: string | null
          created_at: string
          diagnosis: string | null
          doctor_id: string
          id: string
          medications: NonNullable<Json>
          notes: string | null
          patient_id: string
          status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          created_at?: string
          diagnosis?: string | null
          doctor_id: string
          id?: string
          medications?: NonNullable<Json>
          notes?: string | null
          patient_id: string
          status?: string | null
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          diagnosis?: string | null
          doctor_id?: string
          id?: string
          medications?: NonNullable<Json>
          notes?: string | null
          patient_id?: string
          status?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          country: string | null
          created_at: string
          dashboard_tour_completed: boolean | null
          date_of_birth: string | null
          email: string | null
          first_name: string | null
          gender: string | null
          id: string
          is_legacy: boolean | null
          last_name: string | null
          location_country: string | null
          location_state: string | null
          onboarding_completed: boolean | null
          phone: string | null
          role: string
          updated_at: string
          user_id: string
          womens_health_access: boolean
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          dashboard_tour_completed?: boolean | null
          date_of_birth?: string | null
          email?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string
          is_legacy?: boolean | null
          last_name?: string | null
          location_country?: string | null
          location_state?: string | null
          onboarding_completed?: boolean | null
          phone?: string | null
          role?: string
          updated_at?: string
          user_id: string
          womens_health_access?: boolean
        }
        Update: {
          avatar_url?: string | null
          country?: string | null
          created_at?: string
          dashboard_tour_completed?: boolean | null
          date_of_birth?: string | null
          email?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string
          is_legacy?: boolean | null
          last_name?: string | null
          location_country?: string | null
          location_state?: string | null
          onboarding_completed?: boolean | null
          phone?: string | null
          role?: string
          updated_at?: string
          user_id?: string
          womens_health_access?: boolean
        }
        Relationships: []
      }
      promo_banners: {
        Row: {
          badge_text: string
          created_at: string
          cta_label: string
          cta_link: string
          id: string
          image_path: string | null
          is_active: boolean
          sort_order: number
          subtitle: string
          theme: string
          title: string
        }
        ComputedFields: never
        Insert: {
          badge_text?: string
          created_at?: string
          cta_label?: string
          cta_link: string
          id?: string
          image_path?: string | null
          is_active?: boolean
          sort_order?: number
          subtitle?: string
          theme?: string
          title: string
        }
        Update: {
          badge_text?: string
          created_at?: string
          cta_label?: string
          cta_link?: string
          id?: string
          image_path?: string | null
          is_active?: boolean
          sort_order?: number
          subtitle?: string
          theme?: string
          title?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string | null
          created_at: string
          endpoint: string
          id: string
          p256dh: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth?: string | null
          created_at?: string
          endpoint: string
          id?: string
          p256dh?: string | null
          user_id: string
        }
        Update: {
          auth?: string | null
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recent_activities: {
        Row: {
          activity_type: string
          created_at: string
          description: string | null
          id: string
          metadata: Json | null
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          title?: string | null
          user_id: string
        }
        Update: {
          activity_type?: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          title?: string | null
          user_id?: string
        }
        Relationships: []
      }
      referral_earnings: {
        Row: {
          amount: number
          created_at: string
          id: string
          referred_user_id: string
          referrer_id: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          id?: string
          referred_user_id: string
          referrer_id: string
          session_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          referred_user_id?: string
          referrer_id?: string
          session_id?: string
        }
        Relationships: []
      }
      registration_codes: {
        Row: {
          appointment_id: string | null
          code: string
          created_at: string
          facility_id: string | null
          id: string
          patient_id: string
          status: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          code: string
          created_at?: string
          facility_id?: string | null
          id?: string
          patient_id: string
          status?: string
          verified_at?: string | null
        }
        Update: {
          appointment_id?: string | null
          code?: string
          created_at?: string
          facility_id?: string | null
          id?: string
          patient_id?: string
          status?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "registration_codes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      registration_otps: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          email: string
          expires_at: string
          id: string
          last_sent_at: string
          send_count: number
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          last_sent_at?: string
          send_count?: number
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          last_sent_at?: string
          send_count?: number
        }
        Relationships: []
      }
      scheduled_push: {
        Row: {
          body: string
          created_at: string
          fire_at: string
          id: string
          repeat_daily: boolean
          repeat_until: string | null
          sent_at: string | null
          tag: string
          title: string
          url: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          fire_at: string
          id?: string
          repeat_daily?: boolean
          repeat_until?: string | null
          sent_at?: string | null
          tag: string
          title: string
          url?: string | null
          user_id?: string | null
        }
        Update: {
          body?: string
          created_at?: string
          fire_at?: string
          id?: string
          repeat_daily?: boolean
          repeat_until?: string | null
          sent_at?: string | null
          tag?: string
          title?: string
          url?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      secret_chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          role: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          role: string
          session_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          role?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "secret_chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "secret_chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      secret_chat_sessions: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      secret_chat_unlocks: {
        Row: {
          expires_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          user_id: string
        }
        Update: {
          expires_at?: string
          user_id?: string
        }
        Relationships: []
      }
      shopping_cart: {
        Row: {
          created_at: string
          id: string
          quantity: number
          remedy_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          quantity?: number
          remedy_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          quantity?: number
          remedy_id?: string
          user_id?: string
        }
        Relationships: []
      }
      sleep_preferences: {
        Row: {
          bedtime: string
          user_id: string
          wake_time: string
        }
        ComputedFields: never
        Insert: {
          bedtime?: string
          user_id: string
          wake_time?: string
        }
        Update: {
          bedtime?: string
          user_id?: string
          wake_time?: string
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          amount: number | null
          created_at: string
          currency: string | null
          expires_at: string | null
          id: string
          payment_reference: string | null
          plan: string
          starts_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          currency?: string | null
          expires_at?: string | null
          id?: string
          payment_reference?: string | null
          plan?: string
          starts_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          currency?: string | null
          expires_at?: string | null
          id?: string
          payment_reference?: string | null
          plan?: string
          starts_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      symptom_logs: {
        Row: {
          created_at: string
          id: string
          log_date: string
          notes: string | null
          severity: number | null
          symptom: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          log_date?: string
          notes?: string | null
          severity?: number | null
          symptom: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          log_date?: string
          notes?: string | null
          severity?: number | null
          symptom?: string
          user_id?: string
        }
        Relationships: []
      }
      symptoms: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      user_achievements: {
        Row: {
          badge_description: string
          badge_name: string
          badge_type: string
          date_awarded: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_description: string
          badge_name: string
          badge_type: string
          date_awarded?: string
          id?: string
          user_id: string
        }
        Update: {
          badge_description?: string
          badge_name?: string
          badge_type?: string
          date_awarded?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_assessments: {
        Row: {
          answers: Json | null
          assessment_type: string
          created_at: string
          id: string
          score: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          assessment_type: string
          created_at?: string
          id?: string
          score?: number | null
          user_id: string
        }
        Update: {
          answers?: Json | null
          assessment_type?: string
          created_at?: string
          id?: string
          score?: number | null
          user_id?: string
        }
        Relationships: []
      }
      user_challenges: {
        Row: {
          challenge_name: string
          challenge_type: string
          completed_at: string | null
          created_at: string
          id: string
          progress: number | null
          started_at: string
          status: string
          target: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          challenge_name: string
          challenge_type: string
          completed_at?: string | null
          created_at?: string
          id?: string
          progress?: number | null
          started_at?: string
          status?: string
          target?: number | null
          user_id: string
        }
        Update: {
          challenge_name?: string
          challenge_type?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          progress?: number | null
          started_at?: string
          status?: string
          target?: number | null
          user_id?: string
        }
        Relationships: []
      }
      user_daily_checkins: {
        Row: {
          created_at: string
          date: string
          energy_level: number | null
          id: string
          mood: string | null
          notes: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          energy_level?: number | null
          id?: string
          mood?: string | null
          notes?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          energy_level?: number | null
          id?: string
          mood?: string | null
          notes?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_diagnosis_history: {
        Row: {
          ai_model: string | null
          confidence: number | null
          created_at: string
          diagnosis: string | null
          id: string
          metadata: Json | null
          recommendations: string[] | null
          severity: string | null
          symptoms: string[] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_model?: string | null
          confidence?: number | null
          created_at?: string
          diagnosis?: string | null
          id?: string
          metadata?: Json | null
          recommendations?: string[] | null
          severity?: string | null
          symptoms?: string[] | null
          user_id: string
        }
        Update: {
          ai_model?: string | null
          confidence?: number | null
          created_at?: string
          diagnosis?: string | null
          id?: string
          metadata?: Json | null
          recommendations?: string[] | null
          severity?: string | null
          symptoms?: string[] | null
          user_id?: string
        }
        Relationships: []
      }
      user_encryption_keys: {
        Row: {
          created_at: string
          encrypted_private_key: string
          id: string
          public_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          encrypted_private_key: string
          id?: string
          public_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          encrypted_private_key?: string
          id?: string
          public_key?: string
          user_id?: string
        }
        Relationships: []
      }
      user_history: {
        Row: {
          action: string
          created_at: string
          description: string | null
          id: string
          metadata: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: []
      }
      user_hydration_log: {
        Row: {
          created_at: string
          date: string
          glasses_drank: number
          goal: number
          goal_liters: number
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          glasses_drank?: number
          goal?: number
          goal_liters?: number
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          glasses_drank?: number
          goal?: number
          goal_liters?: number
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      user_mindfulness_log: {
        Row: {
          created_at: string
          date: string
          id: string
          minutes_practiced: number | null
          session_type: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          id?: string
          minutes_practiced?: number | null
          session_type?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          id?: string
          minutes_practiced?: number | null
          session_type?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_points: {
        Row: {
          id: string
          level: number
          points: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          level?: number
          points?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          level?: number
          points?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_routes: {
        Row: {
          activity_type: string
          avg_pace_min_per_km: number | null
          calories_burned: number | null
          created_at: string
          duration_minutes: number
          end_time: string | null
          id: string
          route_points: Json | null
          start_time: string
          total_distance_km: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity_type?: string
          avg_pace_min_per_km?: number | null
          calories_burned?: number | null
          created_at?: string
          duration_minutes?: number
          end_time?: string | null
          id?: string
          route_points?: Json | null
          start_time?: string
          total_distance_km?: number
          user_id: string
        }
        Update: {
          activity_type?: string
          avg_pace_min_per_km?: number | null
          calories_burned?: number | null
          created_at?: string
          duration_minutes?: number
          end_time?: string | null
          id?: string
          route_points?: Json | null
          start_time?: string
          total_distance_km?: number
          user_id?: string
        }
        Relationships: []
      }
      user_sessions: {
        Row: {
          created_at: string
          id: string
          session_data: Json | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          session_data?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          session_data?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_sleep_log: {
        Row: {
          awakenings: number
          bedtime: string | null
          created_at: string
          date: string
          dream_type: string | null
          hours_slept: number | null
          id: string
          late_caffeine: boolean
          mood_on_wake: string | null
          notes: string | null
          quality: string | null
          restfulness: number | null
          screens_before_bed: boolean
          updated_at: string
          user_id: string
          wake_time: string | null
        }
        ComputedFields: never
        Insert: {
          awakenings?: number
          bedtime?: string | null
          created_at?: string
          date: string
          dream_type?: string | null
          hours_slept?: number | null
          id?: string
          late_caffeine?: boolean
          mood_on_wake?: string | null
          notes?: string | null
          quality?: string | null
          restfulness?: number | null
          screens_before_bed?: boolean
          updated_at?: string
          user_id: string
          wake_time?: string | null
        }
        Update: {
          awakenings?: number
          bedtime?: string | null
          created_at?: string
          date?: string
          dream_type?: string | null
          hours_slept?: number | null
          id?: string
          late_caffeine?: boolean
          mood_on_wake?: string | null
          notes?: string | null
          quality?: string | null
          restfulness?: number | null
          screens_before_bed?: boolean
          updated_at?: string
          user_id?: string
          wake_time?: string | null
        }
        Relationships: []
      }
      user_steps: {
        Row: {
          created_at: string
          date: string
          goal: number
          goal_reached: boolean
          id: string
          step_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          goal?: number
          goal_reached?: boolean
          id?: string
          step_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          date?: string
          goal?: number
          goal_reached?: boolean
          id?: string
          step_count?: number
          user_id?: string
        }
        Relationships: []
      }
      welcome_emails: {
        Row: {
          attempts: number
          claimed_at: string | null
          email: string
          first_name: string
          queued_at: string
          sent_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string | null
          email: string
          first_name?: string
          queued_at?: string
          sent_at?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          email?: string
          first_name?: string
          queued_at?: string
          sent_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      wellness_alarm_queue: {
        Row: {
          body: string
          created_at: string
          fire_at: string
          fired: boolean
          id: string
          kind: string
          ref_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          fire_at: string
          fired?: boolean
          id?: string
          kind: string
          ref_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          fire_at?: string
          fired?: boolean
          id?: string
          kind?: string
          ref_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      wellness_check_results: {
        Row: {
          check_type: string
          created_at: string
          id: string
          results: Json | null
          score: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          check_type: string
          created_at?: string
          id?: string
          results?: Json | null
          score?: number | null
          user_id: string
        }
        Update: {
          check_type?: string
          created_at?: string
          id?: string
          results?: Json | null
          score?: number | null
          user_id?: string
        }
        Relationships: []
      }
      wellness_eod_summary: {
        Row: {
          created_at: string
          email_sent: boolean
          id: string
          in_app_sent: boolean
          meditation_minutes: number
          meds_missed: number
          meds_taken: number
          points_earned: number
          points_lost: number
          sleep_hours: number
          steps: number
          summary_date: string
          total_score: number
          user_id: string
          water_missed: number
          water_taken: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_sent?: boolean
          id?: string
          in_app_sent?: boolean
          meditation_minutes?: number
          meds_missed?: number
          meds_taken?: number
          points_earned?: number
          points_lost?: number
          sleep_hours?: number
          steps?: number
          summary_date?: string
          total_score?: number
          user_id: string
          water_missed?: number
          water_taken?: number
        }
        Update: {
          created_at?: string
          email_sent?: boolean
          id?: string
          in_app_sent?: boolean
          meditation_minutes?: number
          meds_missed?: number
          meds_taken?: number
          points_earned?: number
          points_lost?: number
          sleep_hours?: number
          steps?: number
          summary_date?: string
          total_score?: number
          user_id?: string
          water_missed?: number
          water_taken?: number
        }
        Relationships: []
      }
      wellness_logs: {
        Row: {
          created_at: string
          drugs_taken: number
          id: string
          log_date: string
          sleep_hours: number
          steps: number
          updated_at: string
          user_id: string
          water_glasses: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          drugs_taken?: number
          id?: string
          log_date?: string
          sleep_hours?: number
          steps?: number
          updated_at?: string
          user_id: string
          water_glasses?: number
        }
        Update: {
          created_at?: string
          drugs_taken?: number
          id?: string
          log_date?: string
          sleep_hours?: number
          steps?: number
          updated_at?: string
          user_id?: string
          water_glasses?: number
        }
        Relationships: []
      }
      wellness_points_ledger: {
        Row: {
          activity: string
          awarded_at: string
          id: string
          points: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activity: string
          awarded_at?: string
          id?: string
          points: number
          user_id: string
        }
        Update: {
          activity?: string
          awarded_at?: string
          id?: string
          points?: number
          user_id?: string
        }
        Relationships: []
      }
      wellness_rewards: {
        Row: {
          created_at: string
          credit_amount: number | null
          description: string | null
          id: string
          is_redeemed: boolean
          redeemed_at: string | null
          reward_key: string
          reward_type: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_amount?: number | null
          description?: string | null
          id?: string
          is_redeemed?: boolean
          redeemed_at?: string | null
          reward_key: string
          reward_type: string
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          credit_amount?: number | null
          description?: string | null
          id?: string
          is_redeemed?: boolean
          redeemed_at?: string | null
          reward_key?: string
          reward_type?: string
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      wellness_streaks: {
        Row: {
          current_streak: number
          last_activity_date: string | null
          longest_streak: number
          total_active_days: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          current_streak?: number
          last_activity_date?: string | null
          longest_streak?: number
          total_active_days?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          current_streak?: number
          last_activity_date?: string | null
          longest_streak?: number
          total_active_days?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      women_daily_log: {
        Row: {
          cravings: string[]
          created_at: string
          id: string
          log_date: string
          mood: string | null
          mood_reason: string | null
          notes: string | null
          symptoms: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cravings?: string[]
          created_at?: string
          id?: string
          log_date?: string
          mood?: string | null
          mood_reason?: string | null
          notes?: string | null
          symptoms?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          cravings?: string[]
          created_at?: string
          id?: string
          log_date?: string
          mood?: string | null
          mood_reason?: string | null
          notes?: string | null
          symptoms?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      women_partner_access: {
        Row: {
          can_view_cycle: boolean
          can_view_pregnancy: boolean
          can_view_symptoms: boolean
          created_at: string
          id: string
          owner_id: string
          partner_email: string
          partner_user_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          can_view_cycle?: boolean
          can_view_pregnancy?: boolean
          can_view_symptoms?: boolean
          created_at?: string
          id?: string
          owner_id: string
          partner_email: string
          partner_user_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          can_view_cycle?: boolean
          can_view_pregnancy?: boolean
          can_view_symptoms?: boolean
          created_at?: string
          id?: string
          owner_id?: string
          partner_email?: string
          partner_user_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      women_profiles: {
        Row: {
          avg_cycle_length: number
          avg_period_length: number
          created_at: string
          due_date: string | null
          height_cm: number | null
          language: string | null
          last_period_start: string | null
          lmp_date: string | null
          mode: string
          notifications_enabled: boolean
          updated_at: string
          user_id: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          avg_cycle_length?: number
          avg_period_length?: number
          created_at?: string
          due_date?: string | null
          height_cm?: number | null
          language?: string | null
          last_period_start?: string | null
          lmp_date?: string | null
          mode?: string
          notifications_enabled?: boolean
          updated_at?: string
          user_id: string
          weight_kg?: number | null
        }
        Update: {
          avg_cycle_length?: number
          avg_period_length?: number
          created_at?: string
          due_date?: string | null
          height_cm?: number | null
          language?: string | null
          last_period_start?: string | null
          lmp_date?: string | null
          mode?: string
          notifications_enabled?: boolean
          updated_at?: string
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      women_secret_pin: {
        Row: {
          created_at: string
          pin_hash: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          pin_hash: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          pin_hash?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ack_phase3_email: {
        Args: { p_id: string; p_lease: string }
        Returns: boolean
      }
      admin_appointment_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_blog_comments: {
        Args: Record<PropertyKey, never>
        Returns: {
          approved: boolean
          author_email: string
          author_name: string
          content: string
          created_at: string
          id: string
          post_id: string
        }[]
      }
      admin_list_scans: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          created_at: string
          file_name: string
          id: string
          paid_at: string
          patient_email: string
          patient_name: string
          payment_reference: string
          status: string
          user_id: string
        }[]
      }
      award_wellness_points: {
        Args: { _activity: string; _qty?: number }
        Returns: {
          current_streak: number
          level: number
          points: number
        }[]
      }
      can_listen_appointment_call: {
        Args: { _topic: string }
        Returns: boolean
      }
      can_send_message: { Args: { _receiver: string }; Returns: boolean }
      can_view_women_data:
        | { Args: { _owner: string }; Returns: boolean }
        | { Args: { _owner: string; _scope: string }; Returns: boolean }
      claim_due_pushes: {
        Args: { p_limit?: number }
        Returns: {
          body: string
          id: string
          stale: boolean
          tag: string
          title: string
          url: string
          user_id: string
        }[]
      }
      claim_due_welcome_emails: {
        Args: { p_delay_minutes: number; p_limit?: number }
        Returns: {
          email: string
          first_name: string
          user_id: string
        }[]
      }
      claim_onboarding_emails: {
        Args: { p_limit?: number; p_user_id?: string }
        Returns: {
          email: string
          first_name: string
          id: string
          kind: string
          organization: string
          referral_code: string
        }[]
      }
      claim_phase3_emails: {
        Args: { p_limit?: number }
        Returns: {
          email: string
          first_name: string
          id: string
          kind: string
          lease_token: string
          payload: Json
        }[]
      }
      claim_referral: { Args: { _code: string }; Returns: boolean }
      claim_verified_partner_invites: {
        Args: { _user_id: string }
        Returns: undefined
      }
      compute_eod_summary: {
        Args: { _date?: string; _user_id: string }
        Returns: {
          created_at: string
          email_sent: boolean
          id: string
          in_app_sent: boolean
          meditation_minutes: number
          meds_missed: number
          meds_taken: number
          points_earned: number
          points_lost: number
          sleep_hours: number
          steps: number
          summary_date: string
          total_score: number
          user_id: string
          water_missed: number
          water_taken: number
        }
        SetofOptions: {
          from: "*"
          to: "wellness_eod_summary"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_delivery: {
        Args: { _code: string; _delivery_id: string }
        Returns: string
      }
      confirm_registration_code: { Args: { _code: string }; Returns: boolean }
      ensure_daily_challenges: {
        Args: Record<PropertyKey, never>
        Returns: {
          challenge_name: string
          challenge_type: string
          completed_at: string | null
          created_at: string
          id: string
          progress: number | null
          started_at: string
          status: string
          target: number | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "user_challenges"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_ambassador_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_blog_post_engagement: { Args: { _post_id: string }; Returns: Json }
      get_daily_questions_for_user: {
        Args: { user_uuid: string }
        Returns: {
          category: string
          id: string
          options: Json
          question_text: string
        }[]
      }
      get_my_doctor_credentials: {
        Args: Record<PropertyKey, never>
        Returns: {
          kyc_documents: Json
          license_number: string
        }[]
      }
      get_scan_report: { Args: { _scan_id: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_secret_pin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_approved_doctor: { Args: { _user_id: string }; Returns: boolean }
      is_pharmacy_owner: { Args: { _pharmacy_id: string }; Returns: boolean }
      join_ambassador_program: {
        Args: Record<PropertyKey, never>
        Returns: {
          agreed_terms_at: string
          created_at: string
          referral_code: string
          status: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "ambassador_enrollments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      lock_secret_chats: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      materialize_local_pushes: {
        Args: { p_limit?: number; p_offset?: number }
        Returns: number
      }
      my_facility_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      my_facility_visits: {
        Args: { p_facility: string; p_limit?: number; p_offset?: number }
        Returns: {
          code: string
          created_at: string
          id: string
          patient_name: string
          status: string
          verified_at: string
        }[]
      }
      my_logistics_company_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      my_pharmacy_id: { Args: Record<PropertyKey, never>; Returns: string }
      my_wellness_reports: {
        Args: { p_from: string; p_timezone?: string; p_to: string }
        Returns: {
          date: string
          glasses: number
          medication_taken: number
          medication_total: number
          meditation_minutes: number
          sleep_hours: number
          step_goal: number
          steps: number
          water_goal: number
        }[]
      }
      pharmacy_serves_patient: { Args: { _patient: string }; Returns: boolean }
      phase3_email_eligible: { Args: { p_id: string }; Returns: boolean }
      put_local_push: {
        Args: {
          p_body: string
          p_day: string
          p_key: string
          p_time: string
          p_title: string
          p_url: string
          p_user: string
          p_zone: string
        }
        Returns: undefined
      }
      record_blog_post_view: { Args: { _post_id: string }; Returns: undefined }
      record_steps: {
        Args: { p_date: string; p_delta: number; p_goal: number }
        Returns: number
      }
      refresh_daily_challenges: {
        Args: Record<PropertyKey, never>
        Returns: {
          challenge_name: string
          challenge_type: string
          completed_at: string | null
          created_at: string
          id: string
          progress: number | null
          started_at: string
          status: string
          target: number | null
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "user_challenges"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      register_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string }
        Returns: undefined
      }
      request_ambassador_payout: {
        Args: {
          _account_name: string
          _account_number: string
          _amount: number
          _bank_name: string
        }
        Returns: {
          account_name: string
          account_number: string
          admin_notes: string | null
          amount: number
          bank_name: string
          created_at: string
          id: string
          reviewed_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "ambassador_payout_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      secret_chats_unlocked: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      send_call_signal: {
        Args: { _appointment_id: string; _event: string; _payload: Json }
        Returns: undefined
      }
      set_my_automation_timezone: {
        Args: { p_timezone: string }
        Returns: undefined
      }
      set_secret_pin: { Args: { _pin: string }; Returns: boolean }
      shares_care_relationship: {
        Args: { _a: string; _b: string }
        Returns: boolean
      }
      toggle_blog_post_like: { Args: { _post_id: string }; Returns: Json }
      update_user_points: {
        Args: { points_to_add: number; user_uuid: string }
        Returns: undefined
      }
      verify_registration_code: {
        Args: { _code: string }
        Returns: {
          appointment_id: string
          code: string
          created_at: string
          facility_id: string
          facility_name: string
          id: string
          patient_country: string
          patient_dob: string
          patient_email: string
          patient_first_name: string
          patient_gender: string
          patient_id: string
          patient_last_name: string
          patient_phone: string
          status: string
          verified_at: string
        }[]
      }
      verify_secret_pin: { Args: { _pin: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      wallet_txn_status: "pending" | "succeeded" | "failed"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
      wallet_txn_status: ["pending", "succeeded", "failed"],
    },
  },
} as const
