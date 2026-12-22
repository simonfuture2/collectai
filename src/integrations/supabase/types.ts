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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      agent_activities: {
        Row: {
          body: string | null
          created_at: string
          id: string
          lead_id: string
          meta: NonNullable<Json>
          rep_id: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          lead_id: string
          meta?: NonNullable<Json>
          rep_id?: string | null
          type: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          lead_id?: string
          meta?: NonNullable<Json>
          rep_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "agent_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_admins: {
        Row: {
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      agent_attribution: {
        Row: {
          anon_id: string | null
          created_at: string
          event_type: string
          id: number
          meta: NonNullable<Json>
          ref_code: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          anon_id?: string | null
          created_at?: string
          event_type: string
          id?: number
          meta?: NonNullable<Json>
          ref_code: string
          user_id?: string | null
        }
        Update: {
          anon_id?: string | null
          created_at?: string
          event_type?: string
          id?: number
          meta?: NonNullable<Json>
          ref_code?: string
          user_id?: string | null
        }
        Relationships: []
      }
      agent_enrollments: {
        Row: {
          clock_minutes: number | null
          current_step: number
          id: string
          last_email_at: string | null
          lead_id: string | null
          next_due_at: string
          rep_id: string | null
          sequence_id: string
          started_at: string
          status: string
          stop_reason: string | null
          stopped_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          clock_minutes?: number | null
          current_step?: number
          id?: string
          last_email_at?: string | null
          lead_id?: string | null
          next_due_at?: string
          rep_id?: string | null
          sequence_id: string
          started_at?: string
          status?: string
          stop_reason?: string | null
          stopped_at?: string | null
          user_id?: string | null
        }
        Update: {
          clock_minutes?: number | null
          current_step?: number
          id?: string
          last_email_at?: string | null
          lead_id?: string | null
          next_due_at?: string
          rep_id?: string | null
          sequence_id?: string
          started_at?: string
          status?: string
          stop_reason?: string | null
          stopped_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_enrollments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "agent_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_enrollments_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "agent_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_events: {
        Row: {
          checklist: NonNullable<Json>
          city: string | null
          created_at: string
          id: string
          name: string
          notes: string | null
          ref_code: string | null
          start_date: string | null
          state: string | null
          url: string | null
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          city?: string | null
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          ref_code?: string | null
          start_date?: string | null
          state?: string | null
          url?: string | null
        }
        Update: {
          checklist?: NonNullable<Json>
          city?: string | null
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          ref_code?: string | null
          start_date?: string | null
          state?: string | null
          url?: string | null
        }
        Relationships: []
      }
      agent_lead_runs: {
        Row: {
          created_at: string
          id: string
          kind: string
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          summary?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          summary?: NonNullable<Json>
        }
        Relationships: []
      }
      agent_leads: {
        Row: {
          business_name: string | null
          city: string | null
          consent_email: boolean
          consent_sms: boolean
          consent_source: string | null
          country: string | null
          county: string | null
          created_at: string
          do_not_contact: boolean
          email: string | null
          enrich_attempts: number
          enrich_status: string
          enriched_at: string | null
          event_id: string | null
          external_id: string | null
          fit_score: number | null
          followers: number | null
          handle: string | null
          id: string
          last_contacted_at: string | null
          lead_type: string
          legacy_lead_id: string | null
          merged_into: string | null
          name: string | null
          next_action: string | null
          next_action_at: string | null
          notes: string | null
          owner_id: string | null
          partner_code: string | null
          phone: string | null
          place_id: string | null
          platform: string
          replied_at: string | null
          reply_intent: string | null
          reply_summary: string | null
          research: NonNullable<Json>
          source: string | null
          stage: string
          state: string | null
          status: string
          tags: string[]
          unsubscribed_at: string | null
          user_id: string | null
          website: string | null
        }
        ComputedFields: never
        Insert: {
          business_name?: string | null
          city?: string | null
          consent_email?: boolean
          consent_sms?: boolean
          consent_source?: string | null
          country?: string | null
          county?: string | null
          created_at?: string
          do_not_contact?: boolean
          email?: string | null
          enrich_attempts?: number
          enrich_status?: string
          enriched_at?: string | null
          event_id?: string | null
          external_id?: string | null
          fit_score?: number | null
          followers?: number | null
          handle?: string | null
          id?: string
          last_contacted_at?: string | null
          lead_type?: string
          legacy_lead_id?: string | null
          merged_into?: string | null
          name?: string | null
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          owner_id?: string | null
          partner_code?: string | null
          phone?: string | null
          place_id?: string | null
          platform: string
          replied_at?: string | null
          reply_intent?: string | null
          reply_summary?: string | null
          research?: NonNullable<Json>
          source?: string | null
          stage?: string
          state?: string | null
          status?: string
          tags?: string[]
          unsubscribed_at?: string | null
          user_id?: string | null
          website?: string | null
        }
        Update: {
          business_name?: string | null
          city?: string | null
          consent_email?: boolean
          consent_sms?: boolean
          consent_source?: string | null
          country?: string | null
          county?: string | null
          created_at?: string
          do_not_contact?: boolean
          email?: string | null
          enrich_attempts?: number
          enrich_status?: string
          enriched_at?: string | null
          event_id?: string | null
          external_id?: string | null
          fit_score?: number | null
          followers?: number | null
          handle?: string | null
          id?: string
          last_contacted_at?: string | null
          lead_type?: string
          legacy_lead_id?: string | null
          merged_into?: string | null
          name?: string | null
          next_action?: string | null
          next_action_at?: string | null
          notes?: string | null
          owner_id?: string | null
          partner_code?: string | null
          phone?: string | null
          place_id?: string | null
          platform?: string
          replied_at?: string | null
          reply_intent?: string | null
          reply_summary?: string | null
          research?: NonNullable<Json>
          source?: string | null
          stage?: string
          state?: string | null
          status?: string
          tags?: string[]
          unsubscribed_at?: string | null
          user_id?: string | null
          website?: string | null
        }
        Relationships: []
      }
      agent_outreach: {
        Row: {
          broadcast_id: string | null
          channel: string
          claimed_at: string | null
          created_at: string
          decided_at: string | null
          draft_text: string | null
          enrollment_id: string | null
          error: string | null
          external_ref: string | null
          final_text: string | null
          from_name: string | null
          id: string
          lead_id: string | null
          provider_ref: string | null
          ref_code: string | null
          reply_to: string | null
          scheduled_for: string | null
          sending_account_id: string | null
          sent_at: string | null
          source_text: string | null
          source_url: string | null
          status: string
          step_id: string | null
          subject: string | null
          workflow: string
        }
        ComputedFields: never
        Insert: {
          broadcast_id?: string | null
          channel: string
          claimed_at?: string | null
          created_at?: string
          decided_at?: string | null
          draft_text?: string | null
          enrollment_id?: string | null
          error?: string | null
          external_ref?: string | null
          final_text?: string | null
          from_name?: string | null
          id?: string
          lead_id?: string | null
          provider_ref?: string | null
          ref_code?: string | null
          reply_to?: string | null
          scheduled_for?: string | null
          sending_account_id?: string | null
          sent_at?: string | null
          source_text?: string | null
          source_url?: string | null
          status?: string
          step_id?: string | null
          subject?: string | null
          workflow: string
        }
        Update: {
          broadcast_id?: string | null
          channel?: string
          claimed_at?: string | null
          created_at?: string
          decided_at?: string | null
          draft_text?: string | null
          enrollment_id?: string | null
          error?: string | null
          external_ref?: string | null
          final_text?: string | null
          from_name?: string | null
          id?: string
          lead_id?: string | null
          provider_ref?: string | null
          ref_code?: string | null
          reply_to?: string | null
          scheduled_for?: string | null
          sending_account_id?: string | null
          sent_at?: string | null
          source_text?: string | null
          source_url?: string | null
          status?: string
          step_id?: string | null
          subject?: string | null
          workflow?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_outreach_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "agent_enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_outreach_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "agent_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_outreach_sending_account_id_fkey"
            columns: ["sending_account_id"]
            isOneToOne: false
            referencedRelation: "sending_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_outreach_step_id_fkey"
            columns: ["step_id"]
            isOneToOne: false
            referencedRelation: "agent_sequence_steps"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_replies: {
        Row: {
          body: string | null
          from_email: string | null
          id: string
          intent: string | null
          lead_id: string | null
          message_id: string
          received_at: string
          subject: string | null
          summary: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          from_email?: string | null
          id?: string
          intent?: string | null
          lead_id?: string | null
          message_id: string
          received_at?: string
          subject?: string | null
          summary?: string | null
        }
        Update: {
          body?: string | null
          from_email?: string | null
          id?: string
          intent?: string | null
          lead_id?: string | null
          message_id?: string
          received_at?: string
          subject?: string | null
          summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_replies_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "agent_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_sequence_steps: {
        Row: {
          angle: string | null
          channel: string
          created_at: string
          day_offset: number
          id: string
          include_link: boolean
          include_video: boolean
          require_approval: boolean
          sequence_id: string
          step_no: number
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          angle?: string | null
          channel?: string
          created_at?: string
          day_offset?: number
          id?: string
          include_link?: boolean
          include_video?: boolean
          require_approval?: boolean
          sequence_id: string
          step_no: number
          template_id?: string | null
        }
        Update: {
          angle?: string | null
          channel?: string
          created_at?: string
          day_offset?: number
          id?: string
          include_link?: boolean
          include_video?: boolean
          require_approval?: boolean
          sequence_id?: string
          step_no?: number
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agent_sequence_steps_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "agent_sequences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agent_sequence_steps_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "email_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_sequences: {
        Row: {
          active: boolean
          approved_unedited: number
          auto_approve: boolean
          created_at: string
          id: string
          lane: string
          lead_type: string | null
          name: string
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          approved_unedited?: number
          auto_approve?: boolean
          created_at?: string
          id?: string
          lane: string
          lead_type?: string | null
          name: string
          slug?: string | null
        }
        Update: {
          active?: boolean
          approved_unedited?: number
          auto_approve?: boolean
          created_at?: string
          id?: string
          lane?: string
          lead_type?: string | null
          name?: string
          slug?: string | null
        }
        Relationships: []
      }
      agent_settings: {
        Row: {
          config: NonNullable<Json>
          enabled: boolean
          key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          enabled?: boolean
          key: string
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          enabled?: boolean
          key?: string
          updated_at?: string
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      bakeoff_truth: {
        Row: {
          card_id: string
          card_name: string | null
          card_number: string | null
          card_set: string | null
          card_year: string | null
          created_at: string
          created_by: string | null
          notes: string | null
          rarity: string | null
          updated_at: string
          variant: string | null
        }
        ComputedFields: never
        Insert: {
          card_id: string
          card_name?: string | null
          card_number?: string | null
          card_set?: string | null
          card_year?: string | null
          created_at?: string
          created_by?: string | null
          notes?: string | null
          rarity?: string | null
          updated_at?: string
          variant?: string | null
        }
        Update: {
          card_id?: string
          card_name?: string | null
          card_number?: string | null
          card_set?: string | null
          card_year?: string | null
          created_at?: string
          created_by?: string | null
          notes?: string | null
          rarity?: string | null
          updated_at?: string
          variant?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bakeoff_truth_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: true
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      beta_shop_codes: {
        Row: {
          beta_until: string | null
          claimed_at: string | null
          claimed_by: string | null
          code: string
          created_at: string
          id: string
          lead_id: string
        }
        ComputedFields: never
        Insert: {
          beta_until?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          code: string
          created_at?: string
          id?: string
          lead_id: string
        }
        Update: {
          beta_until?: string | null
          claimed_at?: string | null
          claimed_by?: string | null
          code?: string
          created_at?: string
          id?: string
          lead_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "beta_shop_codes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: true
            referencedRelation: "agent_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_job_state: {
        Row: {
          id: number
          last_result: Json | null
          last_run_at: string | null
          locked_until: string | null
          paused_reason: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          last_result?: Json | null
          last_run_at?: string | null
          locked_until?: string | null
          paused_reason?: string | null
        }
        Update: {
          id?: number
          last_result?: Json | null
          last_run_at?: string | null
          locked_until?: string | null
          paused_reason?: string | null
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          created_at: string
          game: string
          id: string
          kind: string
          sections: NonNullable<Json>
          slug: string
          snapshot: NonNullable<Json>
          source_id: string | null
          source_url: string | null
          status: string
          summary: string
          title: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game: string
          id?: string
          kind?: string
          sections?: NonNullable<Json>
          slug: string
          snapshot?: NonNullable<Json>
          source_id?: string | null
          source_url?: string | null
          status?: string
          summary: string
          title: string
          week_start: string
        }
        Update: {
          created_at?: string
          game?: string
          id?: string
          kind?: string
          sections?: NonNullable<Json>
          slug?: string
          snapshot?: NonNullable<Json>
          source_id?: string | null
          source_url?: string | null
          status?: string
          summary?: string
          title?: string
          week_start?: string
        }
        Relationships: []
      }
      blog_sources: {
        Row: {
          created_at: string
          enabled: boolean
          id: string
          last_checked_at: string | null
          last_error: string | null
          name: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enabled?: boolean
          id?: string
          last_checked_at?: string | null
          last_error?: string | null
          name: string
          url: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          id?: string
          last_checked_at?: string | null
          last_error?: string | null
          name?: string
          url?: string
        }
        Relationships: []
      }
      broadcast_recipients: {
        Row: {
          broadcast_id: string
          created_at: string
          email: string
          error: string | null
          id: string
          lane: string
          lead_id: string | null
          outreach_id: string | null
          replied_at: string | null
          scheduled_for: string
          sent_at: string | null
          status: string
          unsubscribed_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          broadcast_id: string
          created_at?: string
          email: string
          error?: string | null
          id?: string
          lane: string
          lead_id?: string | null
          outreach_id?: string | null
          replied_at?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          unsubscribed_at?: string | null
          user_id?: string | null
        }
        Update: {
          broadcast_id?: string
          created_at?: string
          email?: string
          error?: string | null
          id?: string
          lane?: string
          lead_id?: string | null
          outreach_id?: string | null
          replied_at?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          unsubscribed_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_recipients_broadcast_id_fkey"
            columns: ["broadcast_id"]
            isOneToOne: false
            referencedRelation: "broadcasts"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcasts: {
        Row: {
          created_at: string
          created_by: string | null
          filters: NonNullable<Json>
          id: string
          name: string
          ref_code: string
          scheduled_at: string | null
          spread_days: number
          status: string
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          filters?: NonNullable<Json>
          id?: string
          name: string
          ref_code: string
          scheduled_at?: string | null
          spread_days?: number
          status?: string
          template_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          filters?: NonNullable<Json>
          id?: string
          name?: string
          ref_code?: string
          scheduled_at?: string | null
          spread_days?: number
          status?: string
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "broadcasts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "email_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_templates: {
        Row: {
          body: string
          channel: Database["public"]["Enums"]["campaign_channel"]
          created_at: string
          created_by: string | null
          id: string
          name: string
          subject: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel?: Database["public"]["Enums"]["campaign_channel"]
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          body?: string
          channel?: Database["public"]["Enums"]["campaign_channel"]
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      card_folders: {
        Row: {
          card_id: string
          created_at: string
          folder_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          folder_id: string
          id?: string
        }
        Update: {
          card_id?: string
          created_at?: string
          folder_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_folders_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_folders_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "folders"
            referencedColumns: ["id"]
          },
        ]
      }
      cards: {
        Row: {
          ai_analysis: Json | null
          analysis_completed_at: string | null
          analysis_depth: string
          analysis_error: string | null
          analysis_started_at: string | null
          analysis_status: string
          asking_price: number | null
          authenticated_at: string | null
          authentication_data: Json | null
          authentiseal_serial: string | null
          back_image_url: string | null
          card_name: string | null
          card_number: string | null
          card_set: string | null
          card_year: string | null
          category: string | null
          cert_number: string | null
          cert_verified: boolean
          condition_grade: string | null
          created_at: string
          ebay_recent_sales: Json | null
          edition: string | null
          estimated_value_high: number | null
          estimated_value_low: number | null
          grade: string | null
          grade_numeric: number | null
          grade_special: string | null
          grading_cert_number: string | null
          grading_company: string | null
          id: string
          image_url: string
          insight_event: string | null
          is_authenticated: boolean
          is_graded: boolean
          is_listed: boolean
          is_public: boolean
          item_type: string
          last_scanned_at: string | null
          moved_to_collection_at: string | null
          notes: string | null
          paired_raw_card_id: string | null
          pc_prices: Json | null
          pc_synced_at: string | null
          pricecharting_id: number | null
          psa_population_data: Json | null
          rarity: string | null
          scan_purpose: string
          special_features: string[] | null
          superseded_by_card_id: string | null
          tcgplayer_price: Json | null
          upc: string | null
          updated_at: string
          user_id: string
          variant: string | null
        }
        ComputedFields: never
        Insert: {
          ai_analysis?: Json | null
          analysis_completed_at?: string | null
          analysis_depth?: string
          analysis_error?: string | null
          analysis_started_at?: string | null
          analysis_status?: string
          asking_price?: number | null
          authenticated_at?: string | null
          authentication_data?: Json | null
          authentiseal_serial?: string | null
          back_image_url?: string | null
          card_name?: string | null
          card_number?: string | null
          card_set?: string | null
          card_year?: string | null
          category?: string | null
          cert_number?: string | null
          cert_verified?: boolean
          condition_grade?: string | null
          created_at?: string
          ebay_recent_sales?: Json | null
          edition?: string | null
          estimated_value_high?: number | null
          estimated_value_low?: number | null
          grade?: string | null
          grade_numeric?: number | null
          grade_special?: string | null
          grading_cert_number?: string | null
          grading_company?: string | null
          id?: string
          image_url: string
          insight_event?: string | null
          is_authenticated?: boolean
          is_graded?: boolean
          is_listed?: boolean
          is_public?: boolean
          item_type?: string
          last_scanned_at?: string | null
          moved_to_collection_at?: string | null
          notes?: string | null
          paired_raw_card_id?: string | null
          pc_prices?: Json | null
          pc_synced_at?: string | null
          pricecharting_id?: number | null
          psa_population_data?: Json | null
          rarity?: string | null
          scan_purpose?: string
          special_features?: string[] | null
          superseded_by_card_id?: string | null
          tcgplayer_price?: Json | null
          upc?: string | null
          updated_at?: string
          user_id: string
          variant?: string | null
        }
        Update: {
          ai_analysis?: Json | null
          analysis_completed_at?: string | null
          analysis_depth?: string
          analysis_error?: string | null
          analysis_started_at?: string | null
          analysis_status?: string
          asking_price?: number | null
          authenticated_at?: string | null
          authentication_data?: Json | null
          authentiseal_serial?: string | null
          back_image_url?: string | null
          card_name?: string | null
          card_number?: string | null
          card_set?: string | null
          card_year?: string | null
          category?: string | null
          cert_number?: string | null
          cert_verified?: boolean
          condition_grade?: string | null
          created_at?: string
          ebay_recent_sales?: Json | null
          edition?: string | null
          estimated_value_high?: number | null
          estimated_value_low?: number | null
          grade?: string | null
          grade_numeric?: number | null
          grade_special?: string | null
          grading_cert_number?: string | null
          grading_company?: string | null
          id?: string
          image_url?: string
          insight_event?: string | null
          is_authenticated?: boolean
          is_graded?: boolean
          is_listed?: boolean
          is_public?: boolean
          item_type?: string
          last_scanned_at?: string | null
          moved_to_collection_at?: string | null
          notes?: string | null
          paired_raw_card_id?: string | null
          pc_prices?: Json | null
          pc_synced_at?: string | null
          pricecharting_id?: number | null
          psa_population_data?: Json | null
          rarity?: string | null
          scan_purpose?: string
          special_features?: string[] | null
          superseded_by_card_id?: string | null
          tcgplayer_price?: Json | null
          upc?: string | null
          updated_at?: string
          user_id?: string
          variant?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cards_paired_raw_card_id_fkey"
            columns: ["paired_raw_card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cards_superseded_by_card_id_fkey"
            columns: ["superseded_by_card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_drafts: {
        Row: {
          back_path: string | null
          card_id: string | null
          created_at: string
          extracted: NonNullable<Json>
          finish: string | null
          front_path: string | null
          id: string
          pricecharting_id: number | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          back_path?: string | null
          card_id?: string | null
          created_at?: string
          extracted?: NonNullable<Json>
          finish?: string | null
          front_path?: string | null
          id?: string
          pricecharting_id?: number | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Update: {
          back_path?: string | null
          card_id?: string | null
          created_at?: string
          extracted?: NonNullable<Json>
          finish?: string | null
          front_path?: string | null
          id?: string
          pricecharting_id?: number | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_drafts_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_transactions: {
        Row: {
          amount: number
          amount_cents: number | null
          created_at: string
          description: string | null
          id: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          amount_cents?: number | null
          created_at?: string
          description?: string | null
          id?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          amount_cents?: number | null
          created_at?: string
          description?: string | null
          id?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      daily_budget_counters: {
        Row: {
          bucket_key: string
          count: number
          day: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bucket_key: string
          count?: number
          day: string
          updated_at?: string
        }
        Update: {
          bucket_key?: string
          count?: number
          day?: string
          updated_at?: string
        }
        Relationships: []
      }
      demo_scan_rate_limit: {
        Row: {
          ip_hash: string
          scan_count: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          ip_hash: string
          scan_count?: number
          window_start?: string
        }
        Update: {
          ip_hash?: string
          scan_count?: number
          window_start?: string
        }
        Relationships: []
      }
      drip_campaign_queue: {
        Row: {
          body: string
          cancelled_at: string | null
          created_at: string
          id: string
          lead_id: string
          scheduled_for: string
          sent: boolean
          sent_at: string | null
          step: number
          subject: string
        }
        ComputedFields: never
        Insert: {
          body: string
          cancelled_at?: string | null
          created_at?: string
          id?: string
          lead_id: string
          scheduled_for: string
          sent?: boolean
          sent_at?: string | null
          step: number
          subject: string
        }
        Update: {
          body?: string
          cancelled_at?: string | null
          created_at?: string
          id?: string
          lead_id?: string
          scheduled_for?: string
          sent?: boolean
          sent_at?: string | null
          step?: number
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "drip_campaign_queue_agent_lead_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "agent_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      email_events: {
        Row: {
          created_at: string
          email: string | null
          event: string
          ext_id: string | null
          id: string
          outreach_id: string | null
          provider: string
          reason: string | null
          sending_account_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          event: string
          ext_id?: string | null
          id?: string
          outreach_id?: string | null
          provider: string
          reason?: string | null
          sending_account_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          event?: string
          ext_id?: string | null
          id?: string
          outreach_id?: string | null
          provider?: string
          reason?: string | null
          sending_account_id?: string | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_suppressions: {
        Row: {
          created_at: string
          email: string
          reason: string
          source: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          reason: string
          source?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          reason?: string
          source?: string | null
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          audience_note: string | null
          body: string
          created_at: string
          id: string
          lane: string
          legacy_template_id: string | null
          name: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_note?: string | null
          body?: string
          created_at?: string
          id?: string
          lane?: string
          legacy_template_id?: string | null
          name: string
          subject?: string
          updated_at?: string
        }
        Update: {
          audience_note?: string | null
          body?: string
          created_at?: string
          id?: string
          lane?: string
          legacy_template_id?: string | null
          name?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      folders: {
        Row: {
          color: string | null
          created_at: string
          icon: string | null
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ip_rate_limits: {
        Row: {
          bucket_key: string
          ip_hash: string
          request_count: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket_key: string
          ip_hash: string
          request_count?: number
          window_start?: string
        }
        Update: {
          bucket_key?: string
          ip_hash?: string
          request_count?: number
          window_start?: string
        }
        Relationships: []
      }
      lead_activities: {
        Row: {
          content: string | null
          created_at: string
          created_by: string | null
          id: string
          lead_id: string
          metadata: Json | null
          type: Database["public"]["Enums"]["activity_type"]
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id: string
          metadata?: Json | null
          type: Database["public"]["Enums"]["activity_type"]
        }
        Update: {
          content?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id?: string
          metadata?: Json | null
          type?: Database["public"]["Enums"]["activity_type"]
        }
        Relationships: [
          {
            foreignKeyName: "lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          assigned_to: string | null
          company: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          partner_code: string | null
          phone: string | null
          source: Database["public"]["Enums"]["lead_source"]
          status: Database["public"]["Enums"]["lead_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          company?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          partner_code?: string | null
          phone?: string | null
          source?: Database["public"]["Enums"]["lead_source"]
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          company?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          partner_code?: string | null
          phone?: string | null
          source?: Database["public"]["Enums"]["lead_source"]
          status?: Database["public"]["Enums"]["lead_status"]
          updated_at?: string
        }
        Relationships: []
      }
      legacy_lead_map: {
        Row: {
          agent_lead_id: string
          legacy_id: string
        }
        ComputedFields: never
        Insert: {
          agent_lead_id: string
          legacy_id: string
        }
        Update: {
          agent_lead_id?: string
          legacy_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "legacy_lead_map_agent_lead_id_fkey"
            columns: ["agent_lead_id"]
            isOneToOne: false
            referencedRelation: "agent_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_listings: {
        Row: {
          card_id: string
          chain: Database["public"]["Enums"]["blockchain_network"]
          contract_listing_id: string | null
          created_at: string
          description: string | null
          id: string
          payment_token: Database["public"]["Enums"]["payment_token"]
          price: number
          seller_id: string
          seller_wallet: string
          status: Database["public"]["Enums"]["listing_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          chain: Database["public"]["Enums"]["blockchain_network"]
          contract_listing_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          payment_token: Database["public"]["Enums"]["payment_token"]
          price: number
          seller_id: string
          seller_wallet: string
          status?: Database["public"]["Enums"]["listing_status"]
          updated_at?: string
        }
        Update: {
          card_id?: string
          chain?: Database["public"]["Enums"]["blockchain_network"]
          contract_listing_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          payment_token?: Database["public"]["Enums"]["payment_token"]
          price?: number
          seller_id?: string
          seller_wallet?: string
          status?: Database["public"]["Enums"]["listing_status"]
          updated_at?: string
        }
        Relationships: []
      }
      marketplace_orders: {
        Row: {
          amount: number
          auto_release_at: string | null
          buyer_id: string
          buyer_wallet: string
          chain: Database["public"]["Enums"]["blockchain_network"]
          created_at: string
          delivery_confirmed_at: string | null
          escrow_address: string | null
          escrow_tx_hash: string | null
          id: string
          listing_id: string
          payment_token: Database["public"]["Enums"]["payment_token"]
          release_tx_hash: string | null
          seller_id: string
          seller_wallet: string
          status: Database["public"]["Enums"]["order_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          auto_release_at?: string | null
          buyer_id: string
          buyer_wallet: string
          chain: Database["public"]["Enums"]["blockchain_network"]
          created_at?: string
          delivery_confirmed_at?: string | null
          escrow_address?: string | null
          escrow_tx_hash?: string | null
          id?: string
          listing_id: string
          payment_token: Database["public"]["Enums"]["payment_token"]
          release_tx_hash?: string | null
          seller_id: string
          seller_wallet: string
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          auto_release_at?: string | null
          buyer_id?: string
          buyer_wallet?: string
          chain?: Database["public"]["Enums"]["blockchain_network"]
          created_at?: string
          delivery_confirmed_at?: string | null
          escrow_address?: string | null
          escrow_tx_hash?: string | null
          id?: string
          listing_id?: string
          payment_token?: Database["public"]["Enums"]["payment_token"]
          release_tx_hash?: string | null
          seller_id?: string
          seller_wallet?: string
          status?: Database["public"]["Enums"]["order_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_orders_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "marketplace_listings"
            referencedColumns: ["id"]
          },
        ]
      }
      nft_certificates: {
        Row: {
          authentiseal_serial: string | null
          card_id: string
          chain: Database["public"]["Enums"]["blockchain_network"]
          contract_address: string
          id: string
          metadata_uri: string | null
          mint_tx_hash: string
          minted_at: string
          order_id: string
          owner_wallet: string
          token_id: string
        }
        ComputedFields: never
        Insert: {
          authentiseal_serial?: string | null
          card_id: string
          chain: Database["public"]["Enums"]["blockchain_network"]
          contract_address: string
          id?: string
          metadata_uri?: string | null
          mint_tx_hash: string
          minted_at?: string
          order_id: string
          owner_wallet: string
          token_id: string
        }
        Update: {
          authentiseal_serial?: string | null
          card_id?: string
          chain?: Database["public"]["Enums"]["blockchain_network"]
          contract_address?: string
          id?: string
          metadata_uri?: string | null
          mint_tx_hash?: string
          minted_at?: string
          order_id?: string
          owner_wallet?: string
          token_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "nft_certificates_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "marketplace_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_shipments: {
        Row: {
          carrier: string
          created_at: string
          delivered_at: string | null
          id: string
          order_id: string
          ship_address_encrypted: string | null
          shipped_at: string | null
          tracking_number: string
          tracking_payload: Json | null
          tracking_status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          carrier: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          order_id: string
          ship_address_encrypted?: string | null
          shipped_at?: string | null
          tracking_number: string
          tracking_payload?: Json | null
          tracking_status?: string | null
          updated_at?: string
        }
        Update: {
          carrier?: string
          created_at?: string
          delivered_at?: string | null
          id?: string
          order_id?: string
          ship_address_encrypted?: string | null
          shipped_at?: string | null
          tracking_number?: string
          tracking_payload?: Json | null
          tracking_status?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_shipments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "marketplace_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      outreach_campaigns: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          sent_count: number
          status: Database["public"]["Enums"]["campaign_status"]
          target_filter: Json | null
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          sent_count?: number
          status?: Database["public"]["Enums"]["campaign_status"]
          target_filter?: Json | null
          template_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          sent_count?: number
          status?: Database["public"]["Enums"]["campaign_status"]
          target_filter?: Json | null
          template_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outreach_campaigns_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "campaign_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      pack_rips: {
        Row: {
          best_pull_name: string | null
          best_pull_value: number | null
          created_at: string
          id: string
          pulls: NonNullable<Json>
          retail_cost: number | null
          set_name: string
          share_token: string
          total_value: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          best_pull_name?: string | null
          best_pull_value?: number | null
          created_at?: string
          id?: string
          pulls?: NonNullable<Json>
          retail_cost?: number | null
          set_name: string
          share_token?: string
          total_value?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          best_pull_name?: string | null
          best_pull_value?: number | null
          created_at?: string
          id?: string
          pulls?: NonNullable<Json>
          retail_cost?: number | null
          set_name?: string
          share_token?: string
          total_value?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      partner_shop_staff: {
        Row: {
          created_at: string
          id: string
          role: string
          shop_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: string
          shop_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          shop_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_shop_staff_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "partner_shops"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_shops: {
        Row: {
          address: string | null
          buy_offer_pct: number
          checklist: NonNullable<Json>
          city: string | null
          created_at: string
          id: string
          joined_at: string | null
          lead_id: string | null
          logo_path: string | null
          name: string
          notes: string | null
          owner_approved_at: string | null
          owner_user_id: string | null
          partner_code: string
          rep_id: string | null
          revenue_share_pct: number
          show_address: boolean
          show_website: boolean
          slug: string
          state: string | null
          status: string
          tier: string
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          buy_offer_pct?: number
          checklist?: NonNullable<Json>
          city?: string | null
          created_at?: string
          id?: string
          joined_at?: string | null
          lead_id?: string | null
          logo_path?: string | null
          name: string
          notes?: string | null
          owner_approved_at?: string | null
          owner_user_id?: string | null
          partner_code: string
          rep_id?: string | null
          revenue_share_pct?: number
          show_address?: boolean
          show_website?: boolean
          slug: string
          state?: string | null
          status?: string
          tier?: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          buy_offer_pct?: number
          checklist?: NonNullable<Json>
          city?: string | null
          created_at?: string
          id?: string
          joined_at?: string | null
          lead_id?: string | null
          logo_path?: string | null
          name?: string
          notes?: string | null
          owner_approved_at?: string | null
          owner_user_id?: string | null
          partner_code?: string
          rep_id?: string | null
          revenue_share_pct?: number
          show_address?: boolean
          show_website?: boolean
          slug?: string
          state?: string | null
          status?: string
          tier?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "partner_shops_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "agent_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_staff_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          id: string
          invited_by: string | null
          role: string
          shop_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          id?: string
          invited_by?: string | null
          role?: string
          shop_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          id?: string
          invited_by?: string | null
          role?: string
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_staff_invites_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "partner_shops"
            referencedColumns: ["id"]
          },
        ]
      }
      pc_import_runs: {
        Row: {
          cards_refreshed: Json | null
          category: string
          error: string | null
          file_rows: number
          finished_at: string | null
          id: string
          saved_rows: number
          skipped_rows: number
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          cards_refreshed?: Json | null
          category: string
          error?: string | null
          file_rows?: number
          finished_at?: string | null
          id?: string
          saved_rows?: number
          skipped_rows?: number
          started_at?: string
          status?: string
        }
        Update: {
          cards_refreshed?: Json | null
          category?: string
          error?: string | null
          file_rows?: number
          finished_at?: string | null
          id?: string
          saved_rows?: number
          skipped_rows?: number
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      pc_import_staging: {
        Row: {
          asin: string | null
          bgs_10_price: number | null
          box_only_price: number | null
          cib_price: number | null
          condition_17_price: number | null
          condition_18_price: number | null
          console_name: string | null
          epid: string | null
          genre: string | null
          graded_price: number | null
          id: number
          loose_price: number | null
          manual_only_price: number | null
          new_price: number | null
          product_name: string | null
          release_date: string | null
          retail_cib_buy: number | null
          retail_cib_sell: number | null
          retail_loose_buy: number | null
          retail_loose_sell: number | null
          retail_new_buy: number | null
          retail_new_sell: number | null
          sales_volume: number | null
          upc: string | null
        }
        ComputedFields: never
        Insert: {
          asin?: string | null
          bgs_10_price?: number | null
          box_only_price?: number | null
          cib_price?: number | null
          condition_17_price?: number | null
          condition_18_price?: number | null
          console_name?: string | null
          epid?: string | null
          genre?: string | null
          graded_price?: number | null
          id: number
          loose_price?: number | null
          manual_only_price?: number | null
          new_price?: number | null
          product_name?: string | null
          release_date?: string | null
          retail_cib_buy?: number | null
          retail_cib_sell?: number | null
          retail_loose_buy?: number | null
          retail_loose_sell?: number | null
          retail_new_buy?: number | null
          retail_new_sell?: number | null
          sales_volume?: number | null
          upc?: string | null
        }
        Update: {
          asin?: string | null
          bgs_10_price?: number | null
          box_only_price?: number | null
          cib_price?: number | null
          condition_17_price?: number | null
          condition_18_price?: number | null
          console_name?: string | null
          epid?: string | null
          genre?: string | null
          graded_price?: number | null
          id?: number
          loose_price?: number | null
          manual_only_price?: number | null
          new_price?: number | null
          product_name?: string | null
          release_date?: string | null
          retail_cib_buy?: number | null
          retail_cib_sell?: number | null
          retail_loose_buy?: number | null
          retail_loose_sell?: number | null
          retail_new_buy?: number | null
          retail_new_sell?: number | null
          sales_volume?: number | null
          upc?: string | null
        }
        Relationships: []
      }
      price_check_lab_items: {
        Row: {
          created_at: string
          created_by: string
          expected_product_id: number
          file_name: string | null
          game: string
          id: string
          image_path: string
          is_japanese: boolean
          is_slab: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expected_product_id: number
          file_name?: string | null
          game: string
          id?: string
          image_path: string
          is_japanese?: boolean
          is_slab?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string
          expected_product_id?: number
          file_name?: string | null
          game?: string
          id?: string
          image_path?: string
          is_japanese?: boolean
          is_slab?: boolean
        }
        Relationships: []
      }
      price_check_lab_results: {
        Row: {
          api_calls: number
          created_at: string
          error: string | null
          id: string
          item_id: string
          latency_ms: number | null
          mode: string
          no_match: boolean
          rank: number | null
          run_id: string
          top_product_id: number | null
        }
        ComputedFields: never
        Insert: {
          api_calls?: number
          created_at?: string
          error?: string | null
          id?: string
          item_id: string
          latency_ms?: number | null
          mode: string
          no_match?: boolean
          rank?: number | null
          run_id: string
          top_product_id?: number | null
        }
        Update: {
          api_calls?: number
          created_at?: string
          error?: string | null
          id?: string
          item_id?: string
          latency_ms?: number | null
          mode?: string
          no_match?: boolean
          rank?: number | null
          run_id?: string
          top_product_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "price_check_lab_results_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "price_check_lab_items"
            referencedColumns: ["id"]
          },
        ]
      }
      price_checks: {
        Row: {
          added_card_id: string | null
          back_image_path: string | null
          candidates: Json | null
          created_at: string
          game: string | null
          id: string
          identification: Json | null
          image_path: string | null
          latency_ms: number | null
          pack_rip_id: string | null
          picked_rank: number | null
          selected_prices: Json | null
          selected_product_id: number | null
          source: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_card_id?: string | null
          back_image_path?: string | null
          candidates?: Json | null
          created_at?: string
          game?: string | null
          id?: string
          identification?: Json | null
          image_path?: string | null
          latency_ms?: number | null
          pack_rip_id?: string | null
          picked_rank?: number | null
          selected_prices?: Json | null
          selected_product_id?: number | null
          source?: string | null
          user_id: string
        }
        Update: {
          added_card_id?: string | null
          back_image_path?: string | null
          candidates?: Json | null
          created_at?: string
          game?: string | null
          id?: string
          identification?: Json | null
          image_path?: string | null
          latency_ms?: number | null
          pack_rip_id?: string | null
          picked_rank?: number | null
          selected_prices?: Json | null
          selected_product_id?: number | null
          source?: string | null
          user_id?: string
        }
        Relationships: []
      }
      price_history: {
        Row: {
          card_id: string
          high_price: number | null
          id: string
          low_price: number | null
          median_price: number | null
          price_count: number | null
          raw_prices: Json | null
          recorded_at: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          high_price?: number | null
          id?: string
          low_price?: number | null
          median_price?: number | null
          price_count?: number | null
          raw_prices?: Json | null
          recorded_at?: string
          source: string
          user_id: string
        }
        Update: {
          card_id?: string
          high_price?: number | null
          id?: string
          low_price?: number | null
          median_price?: number | null
          price_count?: number | null
          raw_prices?: Json | null
          recorded_at?: string
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "price_history_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      pricecharting_api_throttle: {
        Row: {
          calls_total: number
          id: number
          next_allowed_at: string
        }
        ComputedFields: never
        Insert: {
          calls_total?: number
          id?: number
          next_allowed_at?: string
        }
        Update: {
          calls_total?: number
          id?: number
          next_allowed_at?: string
        }
        Relationships: []
      }
      pricecharting_catalog: {
        Row: {
          asin: string | null
          bgs_10_price: number | null
          box_only_price: number | null
          category: string
          cib_price: number | null
          condition_10_price: number | null
          condition_13_price: number | null
          condition_14_price: number | null
          condition_15_price: number | null
          condition_16_price: number | null
          condition_17_price: number | null
          condition_18_price: number | null
          condition_19_price: number | null
          condition_20_price: number | null
          condition_21_price: number | null
          condition_22_price: number | null
          condition_9_price: number | null
          console_name: string | null
          epid: string | null
          genre: string | null
          graded_price: number | null
          id: number
          last_synced_at: string
          loose_price: number | null
          manual_only_price: number | null
          new_price: number | null
          product_name: string
          release_date: string | null
          retail_cib_buy: number | null
          retail_cib_sell: number | null
          retail_loose_buy: number | null
          retail_loose_sell: number | null
          retail_new_buy: number | null
          retail_new_sell: number | null
          sales_volume: number | null
          upc: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asin?: string | null
          bgs_10_price?: number | null
          box_only_price?: number | null
          category: string
          cib_price?: number | null
          condition_10_price?: number | null
          condition_13_price?: number | null
          condition_14_price?: number | null
          condition_15_price?: number | null
          condition_16_price?: number | null
          condition_17_price?: number | null
          condition_18_price?: number | null
          condition_19_price?: number | null
          condition_20_price?: number | null
          condition_21_price?: number | null
          condition_22_price?: number | null
          condition_9_price?: number | null
          console_name?: string | null
          epid?: string | null
          genre?: string | null
          graded_price?: number | null
          id: number
          last_synced_at?: string
          loose_price?: number | null
          manual_only_price?: number | null
          new_price?: number | null
          product_name: string
          release_date?: string | null
          retail_cib_buy?: number | null
          retail_cib_sell?: number | null
          retail_loose_buy?: number | null
          retail_loose_sell?: number | null
          retail_new_buy?: number | null
          retail_new_sell?: number | null
          sales_volume?: number | null
          upc?: string | null
          updated_at?: string
        }
        Update: {
          asin?: string | null
          bgs_10_price?: number | null
          box_only_price?: number | null
          category?: string
          cib_price?: number | null
          condition_10_price?: number | null
          condition_13_price?: number | null
          condition_14_price?: number | null
          condition_15_price?: number | null
          condition_16_price?: number | null
          condition_17_price?: number | null
          condition_18_price?: number | null
          condition_19_price?: number | null
          condition_20_price?: number | null
          condition_21_price?: number | null
          condition_22_price?: number | null
          condition_9_price?: number | null
          console_name?: string | null
          epid?: string | null
          genre?: string | null
          graded_price?: number | null
          id?: number
          last_synced_at?: string
          loose_price?: number | null
          manual_only_price?: number | null
          new_price?: number | null
          product_name?: string
          release_date?: string | null
          retail_cib_buy?: number | null
          retail_cib_sell?: number | null
          retail_loose_buy?: number | null
          retail_loose_sell?: number | null
          retail_new_buy?: number | null
          retail_new_sell?: number | null
          sales_volume?: number | null
          upc?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      pricecharting_live_cache: {
        Row: {
          fetched_at: string
          payload: NonNullable<Json>
          product_id: number
          query: string | null
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          payload: NonNullable<Json>
          product_id: number
          query?: string | null
        }
        Update: {
          fetched_at?: string
          payload?: NonNullable<Json>
          product_id?: number
          query?: string | null
        }
        Relationships: []
      }
      processed_stripe_events: {
        Row: {
          event_id: string
          event_type: string | null
          processed_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type?: string | null
          processed_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string | null
          processed_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          marketing_opt_in: boolean
          marketing_opt_in_at: string | null
          public_collection_enabled: boolean
          public_collection_slug: string | null
          signup_ref: string | null
          tutorial_collect_hidden: boolean
          tutorial_price_check_hidden: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          marketing_opt_in?: boolean
          marketing_opt_in_at?: string | null
          public_collection_enabled?: boolean
          public_collection_slug?: string | null
          signup_ref?: string | null
          tutorial_collect_hidden?: boolean
          tutorial_price_check_hidden?: boolean
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          marketing_opt_in?: boolean
          marketing_opt_in_at?: string | null
          public_collection_enabled?: boolean
          public_collection_slug?: string | null
          signup_ref?: string | null
          tutorial_collect_hidden?: boolean
          tutorial_price_check_hidden?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          id: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          platform?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          credited: boolean
          friend_credited_at: string | null
          friend_reward_eligible: boolean
          id: string
          referral_code: string
          referred_id: string
          referrer_amount: number | null
          referrer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credited?: boolean
          friend_credited_at?: string | null
          friend_reward_eligible?: boolean
          id?: string
          referral_code: string
          referred_id: string
          referrer_amount?: number | null
          referrer_id: string
        }
        Update: {
          created_at?: string
          credited?: boolean
          friend_credited_at?: string | null
          friend_reward_eligible?: boolean
          id?: string
          referral_code?: string
          referred_id?: string
          referrer_amount?: number | null
          referrer_id?: string
        }
        Relationships: []
      }
      sales_rep_invites: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          commission_rate: number
          created_at: string
          daily_touch_goal: number
          display_name: string
          email: string
          invited_by: string | null
          ref_code: string
          territories: string[]
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          commission_rate?: number
          created_at?: string
          daily_touch_goal?: number
          display_name: string
          email: string
          invited_by?: string | null
          ref_code: string
          territories?: string[]
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          commission_rate?: number
          created_at?: string
          daily_touch_goal?: number
          display_name?: string
          email?: string
          invited_by?: string | null
          ref_code?: string
          territories?: string[]
        }
        Relationships: []
      }
      sales_reps: {
        Row: {
          active: boolean
          booking_link: string | null
          commission_rate: number
          created_at: string
          daily_touch_goal: number
          display_name: string
          email: string | null
          email_signature: string | null
          last_assigned_at: string | null
          phone: string | null
          ref_code: string
          territories: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          booking_link?: string | null
          commission_rate?: number
          created_at?: string
          daily_touch_goal?: number
          display_name: string
          email?: string | null
          email_signature?: string | null
          last_assigned_at?: string | null
          phone?: string | null
          ref_code: string
          territories?: string[]
          user_id: string
        }
        Update: {
          active?: boolean
          booking_link?: string | null
          commission_rate?: number
          created_at?: string
          daily_touch_goal?: number
          display_name?: string
          email?: string | null
          email_signature?: string | null
          last_assigned_at?: string | null
          phone?: string | null
          ref_code?: string
          territories?: string[]
          user_id?: string
        }
        Relationships: []
      }
      scan_events: {
        Row: {
          blurry: boolean
          card_cut_off: boolean
          created_at: string
          glare_on_text: boolean
          id: string
          image_type: string
          readable: boolean
          reason: string
          too_dark: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blurry?: boolean
          card_cut_off?: boolean
          created_at?: string
          glare_on_text?: boolean
          id?: string
          image_type: string
          readable?: boolean
          reason: string
          too_dark?: boolean
          user_id: string
        }
        Update: {
          blurry?: boolean
          card_cut_off?: boolean
          created_at?: string
          glare_on_text?: boolean
          id?: string
          image_type?: string
          readable?: boolean
          reason?: string
          too_dark?: boolean
          user_id?: string
        }
        Relationships: []
      }
      sealed_chase_cache: {
        Row: {
          cache_key: string
          category: string
          payload: NonNullable<Json>
          refreshed_at: string
          set_name: string
          source: string
        }
        ComputedFields: never
        Insert: {
          cache_key: string
          category: string
          payload: NonNullable<Json>
          refreshed_at?: string
          set_name: string
          source: string
        }
        Update: {
          cache_key?: string
          category?: string
          payload?: NonNullable<Json>
          refreshed_at?: string
          set_name?: string
          source?: string
        }
        Relationships: []
      }
      sending_accounts: {
        Row: {
          active: boolean
          check_error: string | null
          connection_secret: string | null
          created_at: string
          daily_limit: number
          display_name: string | null
          domain: string | null
          email: string
          id: string
          last_checked_at: string | null
          last_sent_at: string | null
          paused_reason: string | null
          provider: string
          sent_today: number
          warmup_daily_increase: number
          warmup_start_date: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          check_error?: string | null
          connection_secret?: string | null
          created_at?: string
          daily_limit?: number
          display_name?: string | null
          domain?: string | null
          email: string
          id?: string
          last_checked_at?: string | null
          last_sent_at?: string | null
          paused_reason?: string | null
          provider?: string
          sent_today?: number
          warmup_daily_increase?: number
          warmup_start_date?: string | null
        }
        Update: {
          active?: boolean
          check_error?: string | null
          connection_secret?: string | null
          created_at?: string
          daily_limit?: number
          display_name?: string | null
          domain?: string | null
          email?: string
          id?: string
          last_checked_at?: string | null
          last_sent_at?: string | null
          paused_reason?: string | null
          provider?: string
          sent_today?: number
          warmup_daily_increase?: number
          warmup_start_date?: string | null
        }
        Relationships: []
      }
      social_videos: {
        Row: {
          caption: string | null
          category: string
          created_at: string
          featured: boolean
          id: string
          platform: string
          poster_url: string | null
          published: boolean
          sort_order: number
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          category?: string
          created_at?: string
          featured?: boolean
          id?: string
          platform: string
          poster_url?: string | null
          published?: boolean
          sort_order?: number
          title: string
          url: string
        }
        Update: {
          caption?: string | null
          category?: string
          created_at?: string
          featured?: boolean
          id?: string
          platform?: string
          poster_url?: string | null
          published?: boolean
          sort_order?: number
          title?: string
          url?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      user_credits: {
        Row: {
          beta_access_until: string | null
          beta_eligible: boolean
          beta_price_locked_at: string | null
          billing_source: string | null
          created_at: string
          credits: number
          id: string
          plan: string
          price_check_beta: boolean
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          beta_access_until?: string | null
          beta_eligible?: boolean
          beta_price_locked_at?: string | null
          billing_source?: string | null
          created_at?: string
          credits?: number
          id?: string
          plan?: string
          price_check_beta?: boolean
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          beta_access_until?: string | null
          beta_eligible?: boolean
          beta_price_locked_at?: string | null
          billing_source?: string | null
          created_at?: string
          credits?: number
          id?: string
          plan?: string
          price_check_beta?: boolean
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      wallets: {
        Row: {
          address: string
          chain: Database["public"]["Enums"]["blockchain_network"]
          created_at: string
          id: string
          is_primary: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address: string
          chain: Database["public"]["Enums"]["blockchain_network"]
          created_at?: string
          id?: string
          is_primary?: boolean
          user_id: string
        }
        Update: {
          address?: string
          chain?: Database["public"]["Enums"]["blockchain_network"]
          created_at?: string
          id?: string
          is_primary?: boolean
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      agent_funnel: {
        Row: {
          channel: string | null
          demo_scans: number | null
          first_scans: number | null
          last_event_at: string | null
          paid: number | null
          ref_code: string | null
          signups: number | null
          visits: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_profiles: {
        Row: {
          avatar_url: string | null
          display_name: string | null
          id: string | null
          public_collection_enabled: boolean | null
          public_collection_slug: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          display_name?: string | null
          id?: string | null
          public_collection_enabled?: boolean | null
          public_collection_slug?: string | null
        }
        Update: {
          avatar_url?: string | null
          display_name?: string | null
          id?: string | null
          public_collection_enabled?: boolean | null
          public_collection_slug?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_rep_invite: { Args: Record<PropertyKey, never>; Returns: boolean }
      add_credits: {
        Args: { _amount: number; _user_id: string }
        Returns: number
      }
      admin_assign_unassigned: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_invite_rep: {
        Args: {
          _display_name: string
          _email: string
          _goal?: number
          _rate?: number
          _ref_code: string
          _territories?: string[]
        }
        Returns: Json
      }
      admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_purge_pricecharting: { Args: { _confirm: string }; Returns: Json }
      admin_reassign_lead: {
        Args: { _lead_id: string; _owner: string }
        Returns: undefined
      }
      admin_role_of: { Args: { _user_id: string }; Returns: boolean }
      agent_advance_enrollment: {
        Args: { p_enrollment_id: string; p_from_step?: number }
        Returns: Json
      }
      agent_attach_draft: {
        Args: { p_draft: string; p_id: string; p_subject?: string }
        Returns: Json
      }
      agent_claim_approved_emails: {
        Args: Record<PropertyKey, never>
        Returns: {
          base_url: string
          body: string
          from_email: string
          from_name: string
          id: string
          lead_id: string
          physical_address: string
          ref_code: string
          reply_to: string
          sending_account_id: string
          subject: string
          to_email: string
          to_name: string
        }[]
      }
      agent_claim_ig_comment: {
        Args: {
          p_comment_id: string
          p_ig_user_id: string
          p_media_id: string
          p_text: string
          p_username: string
        }
        Returns: Json
      }
      agent_event_funnel: {
        Args: { _days: number }
        Returns: {
          event_type: string
          events: number
          people: number
          ref_code: string
        }[]
      }
      agent_mark_outreach: {
        Args: { p_error?: string; p_id: string; p_status: string }
        Returns: Json
      }
      agent_match_reply: {
        Args: { p_from_email: string; p_message_id: string }
        Returns: Json
      }
      agent_next_leads_to_draft: {
        Args: { p_limit?: number }
        Returns: {
          business_name: string | null
          city: string | null
          consent_email: boolean
          consent_sms: boolean
          consent_source: string | null
          country: string | null
          county: string | null
          created_at: string
          do_not_contact: boolean
          email: string | null
          enrich_attempts: number
          enrich_status: string
          enriched_at: string | null
          event_id: string | null
          external_id: string | null
          fit_score: number | null
          followers: number | null
          handle: string | null
          id: string
          last_contacted_at: string | null
          lead_type: string
          legacy_lead_id: string | null
          merged_into: string | null
          name: string | null
          next_action: string | null
          next_action_at: string | null
          notes: string | null
          owner_id: string | null
          partner_code: string | null
          phone: string | null
          place_id: string | null
          platform: string
          replied_at: string | null
          reply_intent: string | null
          reply_summary: string | null
          research: NonNullable<Json>
          source: string | null
          stage: string
          state: string | null
          status: string
          tags: string[]
          unsubscribed_at: string | null
          user_id: string | null
          website: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "agent_leads"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      agent_next_posts_to_draft: {
        Args: { p_limit?: number }
        Returns: {
          broadcast_id: string | null
          channel: string
          claimed_at: string | null
          created_at: string
          decided_at: string | null
          draft_text: string | null
          enrollment_id: string | null
          error: string | null
          external_ref: string | null
          final_text: string | null
          from_name: string | null
          id: string
          lead_id: string | null
          provider_ref: string | null
          ref_code: string | null
          reply_to: string | null
          scheduled_for: string | null
          sending_account_id: string | null
          sent_at: string | null
          source_text: string | null
          source_url: string | null
          status: string
          step_id: string | null
          subject: string | null
          workflow: string
        }[]
        SetofOptions: {
          from: "*"
          to: "agent_outreach"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      agent_next_steps_to_draft: { Args: { p_limit?: number }; Returns: Json }
      agent_queue_community_post: {
        Args: {
          p_author: string
          p_body: string
          p_channel?: string
          p_title: string
          p_url: string
        }
        Returns: Json
      }
      agent_queue_email: {
        Args: { p_body: string; p_lead_id: string; p_subject: string }
        Returns: Json
      }
      agent_record_bounce: {
        Args: {
          p_email: string
          p_kind?: string
          p_message_id?: string
          p_outreach_id?: string
          p_reason?: string
        }
        Returns: Json
      }
      agent_record_reply: {
        Args: {
          p_body: string
          p_from_email: string
          p_intent: string
          p_lead_id: string
          p_message_id: string
          p_subject: string
          p_summary: string
        }
        Returns: Json
      }
      agent_stage_to_status: { Args: { _stage: string }; Returns: string }
      agent_start_enrollment: {
        Args: {
          p_clock_minutes?: number
          p_lead_id?: string
          p_rep_id?: string
          p_sequence_id: string
          p_start_at?: string
          p_user_id?: string
        }
        Returns: string
      }
      agent_status_to_stage: { Args: { _status: string }; Returns: string }
      agent_stop_enrollment: {
        Args: {
          p_enrollment_id?: string
          p_lead_id?: string
          p_reason?: string
          p_status?: string
          p_user_id?: string
        }
        Returns: Json
      }
      agent_unsubscribe: { Args: { p_lead_id: string }; Returns: undefined }
      beta_shop_claim: { Args: { p_code: string }; Returns: Json }
      beta_shop_code_for: { Args: { p_lead_id: string }; Returns: string }
      beta_shop_code_status: { Args: { p_code: string }; Returns: string }
      blog_job_acquire: { Args: Record<PropertyKey, never>; Returns: boolean }
      can_manage_shop: { Args: { _shop: string }; Returns: boolean }
      can_run_shop: { Args: { _shop: string }; Returns: boolean }
      can_use_price_check: { Args: { _uid: string }; Returns: boolean }
      cold_capacity_today: { Args: Record<PropertyKey, never>; Returns: Json }
      cold_send_window_open: {
        Args: { _at?: string; _state: string }
        Returns: boolean
      }
      consume_daily_budget: {
        Args: { _bucket_key: string; _max_per_day: number }
        Returns: {
          allowed: boolean
          remaining: number
          used: number
        }[]
      }
      consume_demo_scan: {
        Args: { _ip_hash: string; _max_per_day?: number }
        Returns: {
          allowed: boolean
          remaining: number
        }[]
      }
      consume_ip_rate_limit: {
        Args: {
          _bucket_key: string
          _ip_hash: string
          _max_requests: number
          _window_seconds: number
        }
        Returns: {
          allowed: boolean
          remaining: number
        }[]
      }
      deduct_credit: { Args: { _user_id: string }; Returns: number }
      deliverability_enforce_inbox: { Args: { _acc: string }; Returns: string }
      deliverability_resume_broadcasts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      deliverability_status: { Args: Record<PropertyKey, never>; Returns: Json }
      inbox_health: { Args: Record<PropertyKey, never>; Returns: Json }
      inbox_stats: { Args: { _acc: string; _since: string }; Returns: Json }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_agent_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_email_suppressed: { Args: { _email: string }; Returns: boolean }
      is_lead_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_listed_card_image: { Args: { _name: string }; Returns: boolean }
      is_sales_rep: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_shop_owner: { Args: { _shop: string }; Returns: boolean }
      is_shop_staff: { Args: { _shop: string }; Returns: boolean }
      lab_pc_calls_total: { Args: Record<PropertyKey, never>; Returns: number }
      marketplace_listing_cards: {
        Args: { _card_ids: string[] }
        Returns: {
          card_name: string
          card_set: string
          card_year: string
          condition_grade: string
          grade_numeric: number
          grading_company: string
          id: string
          image_url: string
          rarity: string
        }[]
      }
      partner_approve_page: { Args: { _shop: string }; Returns: undefined }
      partner_claim_invites: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      partner_create_from_lead: { Args: { _lead_id: string }; Returns: string }
      partner_invite_staff: {
        Args: { _email: string; _role?: string; _shop: string }
        Returns: Json
      }
      partner_revenue_report: {
        Args: { _since: string; _until: string }
        Returns: {
          conversions: number
          name: string
          owed_cents: number
          partner_code: string
          revenue_cents: number
          revenue_share_pct: number
          shop_id: string
          signups: number
          status: string
        }[]
      }
      partner_shop_public: { Args: { _slug: string }; Returns: Json }
      partner_slugify: { Args: { _name: string }; Returns: string }
      partner_stats: { Args: { _shop: string; _since: string }; Returns: Json }
      partner_sync_user_pro: { Args: { _user: string }; Returns: undefined }
      partner_unique_code: { Args: { _name: string }; Returns: string }
      partner_unique_slug: { Args: { _name: string }; Returns: string }
      pc_acquire_slot: { Args: Record<PropertyKey, never>; Returns: number }
      pc_cents: { Args: { v: string }; Returns: number }
      pc_csv_fields: { Args: { line: string }; Returns: string[] }
      pc_date: { Args: { v: string }; Returns: string }
      pc_import_chunk: {
        Args: {
          p_body: string
          p_category: string
          p_header: string
          p_run: string
        }
        Returns: Json
      }
      pc_refresh_cards_from_catalog: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      pick_rep_for: {
        Args: { _county: string; _state: string }
        Returns: string
      }
      price_check_accuracy: {
        Args: { _days?: number }
        Returns: {
          game: string
          top1_pct: number
          top3_pct: number
          total: number
        }[]
      }
      refund_demo_scan: { Args: { _ip_hash: string }; Returns: undefined }
      rep_can_see_lead: { Args: { _lead_id: string }; Returns: boolean }
      rep_claim_lead: { Args: { _lead_id: string }; Returns: boolean }
      rep_commission_report: {
        Args: { _since: string; _until?: string }
        Returns: {
          commission_cents: number
          commission_rate: number
          display_name: string
          paid_conversions: number
          paid_users: number
          ref_code: string
          revenue_cents: number
          signups: number
          user_id: string
        }[]
      }
      rep_leaderboard: {
        Args: { _since: string }
        Returns: {
          active: boolean
          display_name: string
          stats: Json
          user_id: string
        }[]
      }
      rep_log_call: {
        Args: {
          _lead_id: string
          _note?: string
          _outcome: string
          _task_id?: string
        }
        Returns: Json
      }
      rep_log_reply: {
        Args: { _body: string; _intent?: string; _lead_id: string }
        Returns: Json
      }
      rep_log_touch: {
        Args: { _kind: string; _lead_id: string; _note?: string }
        Returns: undefined
      }
      rep_owns_lead: { Args: { _lead_id: string }; Returns: boolean }
      rep_set_stage: {
        Args: { _lead_id: string; _stage: string }
        Returns: undefined
      }
      rep_stats: { Args: { _rep: string; _since: string }; Returns: Json }
      rep_territory_match: {
        Args: { _county: string; _state: string; _territories: string[] }
        Returns: boolean
      }
      rep_update_profile: {
        Args: {
          _booking_link: string
          _display_name: string
          _phone: string
          _signature: string
        }
        Returns: undefined
      }
      results_report: {
        Args: { _since: string; _until: string }
        Returns: Json
      }
      sending_account_capacity: { Args: { _id: string }; Returns: number }
      sending_account_used_today: { Args: { _id: string }; Returns: number }
      seq_unit: { Args: { _clock_minutes: number }; Returns: string }
      suppress_email: {
        Args: { _email: string; _reason: string; _source: string }
        Returns: undefined
      }
      us_state_tz: { Args: { _state: string }; Returns: string }
    }
    Enums: {
      activity_type:
        | "email_sent"
        | "sms_sent"
        | "status_change"
        | "note"
        | "call"
      blockchain_network: "ethereum" | "solana"
      campaign_channel: "email" | "sms"
      campaign_status: "draft" | "sending" | "sent"
      lead_source: "form" | "manual" | "csv" | "lead_magnet"
      lead_status: "new" | "contacted" | "interested" | "converted" | "lost"
      listing_status: "active" | "pending" | "sold" | "cancelled"
      order_status:
        | "escrowed"
        | "shipped"
        | "delivered"
        | "released"
        | "refunded"
        | "disputed"
      payment_token: "USDC" | "USDT"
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
      activity_type: [
        "email_sent",
        "sms_sent",
        "status_change",
        "note",
        "call",
      ],
      blockchain_network: ["ethereum", "solana"],
      campaign_channel: ["email", "sms"],
      campaign_status: ["draft", "sending", "sent"],
      lead_source: ["form", "manual", "csv", "lead_magnet"],
      lead_status: ["new", "contacted", "interested", "converted", "lost"],
      listing_status: ["active", "pending", "sold", "cancelled"],
      order_status: [
        "escrowed",
        "shipped",
        "delivered",
        "released",
        "refunded",
        "disputed",
      ],
      payment_token: ["USDC", "USDT"],
    },
  },
} as const
