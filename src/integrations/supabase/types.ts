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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      analytics_snapshots: {
        Row: {
          captured_at: string
          channel_id: string | null
          collection_day: string | null
          content_id: string | null
          created_at: string
          id: string
          metrics: Json
          workspace_id: string
        }
        Insert: {
          captured_at?: string
          channel_id?: string | null
          collection_day?: string | null
          content_id?: string | null
          created_at?: string
          id?: string
          metrics?: Json
          workspace_id: string
        }
        Update: {
          captured_at?: string
          channel_id?: string | null
          collection_day?: string | null
          content_id?: string | null
          created_at?: string
          id?: string
          metrics?: Json
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "analytics_snapshots_channel_id_fkey"
            columns: ["workspace_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "analytics_snapshots_channel_id_fkey"
            columns: ["workspace_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "v_channel_health"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "analytics_snapshots_content_id_fkey"
            columns: ["workspace_id", "content_id"]
            isOneToOne: false
            referencedRelation: "content"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "analytics_snapshots_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "analytics_snapshots_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          ip_address: unknown
          metadata: Json
          resource_id: string | null
          resource_type: string | null
          user_agent: string | null
          workspace_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          metadata?: Json
          resource_id?: string | null
          resource_type?: string | null
          user_agent?: string | null
          workspace_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          metadata?: Json
          resource_id?: string | null
          resource_type?: string | null
          user_agent?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "audit_logs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      bio_link_clicks: {
        Row: {
          clicked_at: string
          country: string | null
          device: string | null
          id: string
          link_id: string
          page_id: string
          referrer_host: string | null
        }
        Insert: {
          clicked_at?: string
          country?: string | null
          device?: string | null
          id?: string
          link_id: string
          page_id: string
          referrer_host?: string | null
        }
        Update: {
          clicked_at?: string
          country?: string | null
          device?: string | null
          id?: string
          link_id?: string
          page_id?: string
          referrer_host?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bio_link_clicks_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "bio_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bio_link_clicks_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "bio_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      bio_links: {
        Row: {
          click_count: number
          created_at: string
          icon: string | null
          id: string
          is_active: boolean
          kind: string
          label: string
          page_id: string
          position: number
          url: string
        }
        Insert: {
          click_count?: number
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          label: string
          page_id: string
          position?: number
          url: string
        }
        Update: {
          click_count?: number
          created_at?: string
          icon?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          label?: string
          page_id?: string
          position?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "bio_links_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "bio_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      bio_pages: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          headline: string | null
          id: string
          is_published: boolean
          seo_description: string | null
          seo_title: string | null
          slug: string
          theme: string
          updated_at: string
          view_count: number
          workspace_id: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          headline?: string | null
          id?: string
          is_published?: boolean
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          theme?: string
          updated_at?: string
          view_count?: number
          workspace_id: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          headline?: string | null
          id?: string
          is_published?: boolean
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          theme?: string
          updated_at?: string
          view_count?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bio_pages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "bio_pages_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      brain_answers: {
        Row: {
          answer: Json
          computed_at: string
          confidence: number
          expires_at: string | null
          id: string
          question: Database["public"]["Enums"]["brain_question"]
          workspace_id: string
        }
        Insert: {
          answer?: Json
          computed_at?: string
          confidence?: number
          expires_at?: string | null
          id?: string
          question: Database["public"]["Enums"]["brain_question"]
          workspace_id: string
        }
        Update: {
          answer?: Json
          computed_at?: string
          confidence?: number
          expires_at?: string | null
          id?: string
          question?: Database["public"]["Enums"]["brain_question"]
          workspace_id?: string
        }
        Relationships: []
      }
      brain_decisions: {
        Row: {
          category: string
          cost_estimate: number | null
          created_at: string
          decided_at: string | null
          description: string | null
          evaluation: Json
          executed_at: string | null
          expected_benefit: string | null
          id: string
          outcome: Json
          outcome_score: number | null
          reviewed_at: string | null
          status: Database["public"]["Enums"]["decision_status"]
          title: string
          updated_at: string
          user_id: string | null
          workspace_id: string
        }
        Insert: {
          category: string
          cost_estimate?: number | null
          created_at?: string
          decided_at?: string | null
          description?: string | null
          evaluation?: Json
          executed_at?: string | null
          expected_benefit?: string | null
          id?: string
          outcome?: Json
          outcome_score?: number | null
          reviewed_at?: string | null
          status?: Database["public"]["Enums"]["decision_status"]
          title: string
          updated_at?: string
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          category?: string
          cost_estimate?: number | null
          created_at?: string
          decided_at?: string | null
          description?: string | null
          evaluation?: Json
          executed_at?: string | null
          expected_benefit?: string | null
          id?: string
          outcome?: Json
          outcome_score?: number | null
          reviewed_at?: string | null
          status?: Database["public"]["Enums"]["decision_status"]
          title?: string
          updated_at?: string
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      brain_experiments: {
        Row: {
          area: Database["public"]["Enums"]["skill_area"] | null
          created_at: string
          duration_days: number | null
          effort_level: string | null
          ends_at: string | null
          hypothesis: string
          id: string
          insights: string | null
          metric_baseline: number | null
          metric_name: string | null
          metric_result: number | null
          metric_target: number | null
          notes: string | null
          outcome: Json
          starts_at: string | null
          status: Database["public"]["Enums"]["experiment_status"]
          title: string
          updated_at: string
          user_id: string | null
          workspace_id: string
        }
        Insert: {
          area?: Database["public"]["Enums"]["skill_area"] | null
          created_at?: string
          duration_days?: number | null
          effort_level?: string | null
          ends_at?: string | null
          hypothesis: string
          id?: string
          insights?: string | null
          metric_baseline?: number | null
          metric_name?: string | null
          metric_result?: number | null
          metric_target?: number | null
          notes?: string | null
          outcome?: Json
          starts_at?: string | null
          status?: Database["public"]["Enums"]["experiment_status"]
          title: string
          updated_at?: string
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          area?: Database["public"]["Enums"]["skill_area"] | null
          created_at?: string
          duration_days?: number | null
          effort_level?: string | null
          ends_at?: string | null
          hypothesis?: string
          id?: string
          insights?: string | null
          metric_baseline?: number | null
          metric_name?: string | null
          metric_result?: number | null
          metric_target?: number | null
          notes?: string | null
          outcome?: Json
          starts_at?: string | null
          status?: Database["public"]["Enums"]["experiment_status"]
          title?: string
          updated_at?: string
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      brain_memories: {
        Row: {
          content: string
          created_at: string
          embedding: string | null
          id: string
          kind: Database["public"]["Enums"]["brain_memory_kind"]
          metadata: Json
          workspace_id: string
        }
        Insert: {
          content: string
          created_at?: string
          embedding?: string | null
          id?: string
          kind: Database["public"]["Enums"]["brain_memory_kind"]
          metadata?: Json
          workspace_id: string
        }
        Update: {
          content?: string
          created_at?: string
          embedding?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["brain_memory_kind"]
          metadata?: Json
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brain_memories_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "brain_memories_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      brain_memory_events: {
        Row: {
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["brain_event_kind"]
          payload: Json
          sentiment: string | null
          subject: string
          user_id: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["brain_event_kind"]
          payload?: Json
          sentiment?: string | null
          subject: string
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["brain_event_kind"]
          payload?: Json
          sentiment?: string | null
          subject?: string
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      brain_recommendations: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          kind: string
          payload: Json
          rationale: string | null
          score: number
          status: Database["public"]["Enums"]["recommendation_status"]
          title: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          kind: string
          payload?: Json
          rationale?: string | null
          score?: number
          status?: Database["public"]["Enums"]["recommendation_status"]
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          payload?: Json
          rationale?: string | null
          score?: number
          status?: Database["public"]["Enums"]["recommendation_status"]
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brain_recommendations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "brain_recommendations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      brain_snapshots: {
        Row: {
          computed_at: string
          id: string
          scores: Json
          signals: Json
          snapshot: Json
          workspace_id: string
        }
        Insert: {
          computed_at?: string
          id?: string
          scores?: Json
          signals?: Json
          snapshot?: Json
          workspace_id: string
        }
        Update: {
          computed_at?: string
          id?: string
          scores?: Json
          signals?: Json
          snapshot?: Json
          workspace_id?: string
        }
        Relationships: []
      }
      brands: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          logo_url: string | null
          name: string
          palette: Json
          updated_at: string
          voice: Json
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          logo_url?: string | null
          name: string
          palette?: Json
          updated_at?: string
          voice?: Json
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          logo_url?: string | null
          name?: string
          palette?: Json
          updated_at?: string
          voice?: Json
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brands_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "brands_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      business_blueprints: {
        Row: {
          audience: string | null
          channels: string | null
          content_pillars: string | null
          created_at: string
          differentiator: string | null
          funnel: string | null
          id: string
          metric: string | null
          offer: string | null
          price: string | null
          problem: string | null
          promise: string | null
          updated_at: string
          updated_by: string | null
          workspace_id: string
        }
        Insert: {
          audience?: string | null
          channels?: string | null
          content_pillars?: string | null
          created_at?: string
          differentiator?: string | null
          funnel?: string | null
          id?: string
          metric?: string | null
          offer?: string | null
          price?: string | null
          problem?: string | null
          promise?: string | null
          updated_at?: string
          updated_by?: string | null
          workspace_id: string
        }
        Update: {
          audience?: string | null
          channels?: string | null
          content_pillars?: string | null
          created_at?: string
          differentiator?: string | null
          funnel?: string | null
          id?: string
          metric?: string | null
          offer?: string | null
          price?: string | null
          problem?: string | null
          promise?: string | null
          updated_at?: string
          updated_by?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      business_validations: {
        Row: {
          ai_analysis: Json
          business_model: string | null
          competition_score: number
          complexity_score: number
          created_at: string
          id: string
          idea: string
          market_demand_score: number
          model_used: string | null
          next_steps: Json
          opportunity_score: number
          risks: Json
          strengths: Json
          target_audience: string | null
          user_id: string | null
          verdict: string
          workspace_id: string
        }
        Insert: {
          ai_analysis?: Json
          business_model?: string | null
          competition_score?: number
          complexity_score?: number
          created_at?: string
          id?: string
          idea: string
          market_demand_score?: number
          model_used?: string | null
          next_steps?: Json
          opportunity_score?: number
          risks?: Json
          strengths?: Json
          target_audience?: string | null
          user_id?: string | null
          verdict?: string
          workspace_id: string
        }
        Update: {
          ai_analysis?: Json
          business_model?: string | null
          competition_score?: number
          complexity_score?: number
          created_at?: string
          id?: string
          idea?: string
          market_demand_score?: number
          model_used?: string | null
          next_steps?: Json
          opportunity_score?: number
          risks?: Json
          strengths?: Json
          target_audience?: string | null
          user_id?: string | null
          verdict?: string
          workspace_id?: string
        }
        Relationships: []
      }
      channels: {
        Row: {
          authorization_issue: string | null
          oauth_revoked_at: string | null
          oauth_authorization_started_at: string | null
          brand_id: string | null
          connected_at: string | null
          created_at: string
          external_id: string | null
          handle: string | null
          id: string
          last_synced_at: string | null
          metadata: Json
          platform: Database["public"]["Enums"]["social_platform"]
          status: Database["public"]["Enums"]["channel_status"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          authorization_issue?: string | null
          oauth_revoked_at?: string | null
          oauth_authorization_started_at?: string | null
          brand_id?: string | null
          connected_at?: string | null
          created_at?: string
          external_id?: string | null
          handle?: string | null
          id?: string
          last_synced_at?: string | null
          metadata?: Json
          platform: Database["public"]["Enums"]["social_platform"]
          status?: Database["public"]["Enums"]["channel_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          authorization_issue?: string | null
          oauth_revoked_at?: string | null
          oauth_authorization_started_at?: string | null
          brand_id?: string | null
          connected_at?: string | null
          created_at?: string
          external_id?: string | null
          handle?: string | null
          id?: string
          last_synced_at?: string | null
          metadata?: Json
          platform?: Database["public"]["Enums"]["social_platform"]
          status?: Database["public"]["Enums"]["channel_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "channels_brand_id_fkey"
            columns: ["workspace_id", "brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "channels_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "channels_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      coach_recommendations: {
        Row: {
          body: string | null
          completed_at: string | null
          created_at: string
          cta: Json
          dismissed_at: string | null
          id: string
          kind: Database["public"]["Enums"]["coach_kind"]
          score: number
          severity: Database["public"]["Enums"]["coach_severity"]
          title: string
          updated_at: string
          user_id: string | null
          workspace_id: string
        }
        Insert: {
          body?: string | null
          completed_at?: string | null
          created_at?: string
          cta?: Json
          dismissed_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["coach_kind"]
          score?: number
          severity?: Database["public"]["Enums"]["coach_severity"]
          title: string
          updated_at?: string
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          body?: string | null
          completed_at?: string | null
          created_at?: string
          cta?: Json
          dismissed_at?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["coach_kind"]
          score?: number
          severity?: Database["public"]["Enums"]["coach_severity"]
          title?: string
          updated_at?: string
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      competitors: {
        Row: {
          created_at: string
          created_by: string | null
          engagement: number
          followers: number
          gap: string | null
          handle: string | null
          id: string
          name: string
          positioning: string | null
          recent_move: string | null
          tags: string[]
          threat: Database["public"]["Enums"]["competitor_threat"]
          trend: Database["public"]["Enums"]["competitor_trend"]
          updated_at: string
          url: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          engagement?: number
          followers?: number
          gap?: string | null
          handle?: string | null
          id?: string
          name: string
          positioning?: string | null
          recent_move?: string | null
          tags?: string[]
          threat?: Database["public"]["Enums"]["competitor_threat"]
          trend?: Database["public"]["Enums"]["competitor_trend"]
          updated_at?: string
          url?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          engagement?: number
          followers?: number
          gap?: string | null
          handle?: string | null
          id?: string
          name?: string
          positioning?: string | null
          recent_move?: string | null
          tags?: string[]
          threat?: Database["public"]["Enums"]["competitor_threat"]
          trend?: Database["public"]["Enums"]["competitor_trend"]
          updated_at?: string
          url?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      content: {
        Row: {
          ai_generated: boolean
          body: string | null
          brand_id: string | null
          created_at: string
          created_by: string | null
          id: string
          media: Json
          metadata: Json
          status: Database["public"]["Enums"]["content_status"]
          title: string | null
          type: Database["public"]["Enums"]["content_type"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          ai_generated?: boolean
          body?: string | null
          brand_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          media?: Json
          metadata?: Json
          status?: Database["public"]["Enums"]["content_status"]
          title?: string | null
          type?: Database["public"]["Enums"]["content_type"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          ai_generated?: boolean
          body?: string | null
          brand_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          media?: Json
          metadata?: Json
          status?: Database["public"]["Enums"]["content_status"]
          title?: string | null
          type?: Database["public"]["Enums"]["content_type"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_brand_id_fkey"
            columns: ["workspace_id", "brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "content_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "content_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      content_templates: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          tags: string[]
          updated_at: string
          variables: Json
          workspace_id: string
        }
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          tags?: string[]
          updated_at?: string
          variables?: Json
          workspace_id: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          tags?: string[]
          updated_at?: string
          variables?: Json
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_templates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "content_templates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      council_opinions: {
        Row: {
          advisor: Database["public"]["Enums"]["advisor_role"]
          analysis: string | null
          confidence: number
          created_at: string
          id: string
          inputs_hash: string | null
          model_used: string | null
          recommendations: Json
          summary: string
          topic: string
          workspace_id: string
        }
        Insert: {
          advisor: Database["public"]["Enums"]["advisor_role"]
          analysis?: string | null
          confidence?: number
          created_at?: string
          id?: string
          inputs_hash?: string | null
          model_used?: string | null
          recommendations?: Json
          summary: string
          topic: string
          workspace_id: string
        }
        Update: {
          advisor?: Database["public"]["Enums"]["advisor_role"]
          analysis?: string | null
          confidence?: number
          created_at?: string
          id?: string
          inputs_hash?: string | null
          model_used?: string | null
          recommendations?: Json
          summary?: string
          topic?: string
          workspace_id?: string
        }
        Relationships: []
      }
      digital_scores: {
        Row: {
          branding: number
          breakdown: Json
          channel_setup: number
          computed_at: string
          consistency: number
          content: number
          growth: number
          id: string
          overall: number
          presence: number
          workspace_id: string
        }
        Insert: {
          branding?: number
          breakdown?: Json
          channel_setup?: number
          computed_at?: string
          consistency?: number
          content?: number
          growth?: number
          id?: string
          overall?: number
          presence?: number
          workspace_id: string
        }
        Update: {
          branding?: number
          breakdown?: Json
          channel_setup?: number
          computed_at?: string
          consistency?: number
          content?: number
          growth?: number
          id?: string
          overall?: number
          presence?: number
          workspace_id?: string
        }
        Relationships: []
      }
      digital_twins: {
        Row: {
          audience_type: string | null
          avoided_formats: string[] | null
          best_channel: string | null
          created_at: string
          daily_hours: number | null
          id: string
          inferred: Json
          monetization_model: string | null
          observations: Json
          pain_points: string[] | null
          preferred_formats: string[] | null
          strengths: string[] | null
          updated_at: string
          user_id: string
          version: number
          work_style: string | null
          workspace_id: string
        }
        Insert: {
          audience_type?: string | null
          avoided_formats?: string[] | null
          best_channel?: string | null
          created_at?: string
          daily_hours?: number | null
          id?: string
          inferred?: Json
          monetization_model?: string | null
          observations?: Json
          pain_points?: string[] | null
          preferred_formats?: string[] | null
          strengths?: string[] | null
          updated_at?: string
          user_id: string
          version?: number
          work_style?: string | null
          workspace_id: string
        }
        Update: {
          audience_type?: string | null
          avoided_formats?: string[] | null
          best_channel?: string | null
          created_at?: string
          daily_hours?: number | null
          id?: string
          inferred?: Json
          monetization_model?: string | null
          observations?: Json
          pain_points?: string[] | null
          preferred_formats?: string[] | null
          strengths?: string[] | null
          updated_at?: string
          user_id?: string
          version?: number
          work_style?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      domain_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          payload: Json
          processed_at: string | null
          workspace_id: string
        }
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          payload?: Json
          processed_at?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          payload?: Json
          processed_at?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "domain_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "domain_events_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      due_diligence_reports: {
        Row: {
          checks: Json
          created_at: string
          id: string
          raw_input: string | null
          risk_score: number
          source_url: string | null
          summary: string | null
          target_name: string
          target_type: string
          user_id: string | null
          verdict: string
          workspace_id: string
        }
        Insert: {
          checks?: Json
          created_at?: string
          id?: string
          raw_input?: string | null
          risk_score?: number
          source_url?: string | null
          summary?: string | null
          target_name: string
          target_type: string
          user_id?: string | null
          verdict?: string
          workspace_id: string
        }
        Update: {
          checks?: Json
          created_at?: string
          id?: string
          raw_input?: string | null
          risk_score?: number
          source_url?: string | null
          summary?: string | null
          target_name?: string
          target_type?: string
          user_id?: string | null
          verdict?: string
          workspace_id?: string
        }
        Relationships: []
      }
      health_metrics: {
        Row: {
          category: Database["public"]["Enums"]["health_category"]
          computed_at: string
          details: Json
          id: string
          score: number
          strengths: string[]
          weaknesses: string[]
          workspace_id: string
        }
        Insert: {
          category: Database["public"]["Enums"]["health_category"]
          computed_at?: string
          details?: Json
          id?: string
          score?: number
          strengths?: string[]
          weaknesses?: string[]
          workspace_id: string
        }
        Update: {
          category?: Database["public"]["Enums"]["health_category"]
          computed_at?: string
          details?: Json
          id?: string
          score?: number
          strengths?: string[]
          weaknesses?: string[]
          workspace_id?: string
        }
        Relationships: []
      }
      integrations: {
        Row: {
          config: Json
          created_at: string
          id: string
          provider: string
          status: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          config?: Json
          created_at?: string
          id?: string
          provider: string
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          config?: Json
          created_at?: string
          id?: string
          provider?: string
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "integrations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "integrations_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_path_progress: {
        Row: {
          completed_at: string | null
          completed_milestones: string[]
          id: string
          path_id: string
          progress_pct: number
          started_at: string
          updated_at: string
          user_id: string
          workspace_id: string | null
        }
        Insert: {
          completed_at?: string | null
          completed_milestones?: string[]
          id?: string
          path_id: string
          progress_pct?: number
          started_at?: string
          updated_at?: string
          user_id: string
          workspace_id?: string | null
        }
        Update: {
          completed_at?: string | null
          completed_milestones?: string[]
          id?: string
          path_id?: string
          progress_pct?: number
          started_at?: string
          updated_at?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learning_path_progress_path_id_fkey"
            columns: ["path_id"]
            isOneToOne: false
            referencedRelation: "learning_paths"
            referencedColumns: ["id"]
          },
        ]
      }
      learning_paths: {
        Row: {
          category: string | null
          created_at: string
          description: string | null
          difficulty: Database["public"]["Enums"]["experience_level"]
          estimated_hours: number
          id: string
          milestones: Json
          recommended_for: Database["public"]["Enums"]["business_path"][]
          slug: string
          title: string
        }
        Insert: {
          category?: string | null
          created_at?: string
          description?: string | null
          difficulty?: Database["public"]["Enums"]["experience_level"]
          estimated_hours?: number
          id?: string
          milestones?: Json
          recommended_for?: Database["public"]["Enums"]["business_path"][]
          slug: string
          title: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string | null
          difficulty?: Database["public"]["Enums"]["experience_level"]
          estimated_hours?: number
          id?: string
          milestones?: Json
          recommended_for?: Database["public"]["Enums"]["business_path"][]
          slug?: string
          title?: string
        }
        Relationships: []
      }
      missions: {
        Row: {
          assigned_to: string | null
          created_at: string
          created_by: string | null
          description: string | null
          due_at: string | null
          id: string
          metadata: Json
          priority: number
          status: Database["public"]["Enums"]["mission_status"]
          title: string
          updated_at: string
          workspace_id: string
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          metadata?: Json
          priority?: number
          status?: Database["public"]["Enums"]["mission_status"]
          title: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          metadata?: Json
          priority?: number
          status?: Database["public"]["Enums"]["mission_status"]
          title?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "missions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "missions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      oauth_authorization_contexts: {
        Row: {
          workspace_id: string
          platform: Database["public"]["Enums"]["social_platform"]
          version: string
        }
        Insert: {
          workspace_id: string
          platform: Database["public"]["Enums"]["social_platform"]
          version?: string
        }
        Update: {
          workspace_id?: string
          platform?: Database["public"]["Enums"]["social_platform"]
          version?: string
        }
        Relationships: []
      }
      oauth_authorization_attempts: {
        Row: {
          id: string
          state_hash: string
          workspace_id: string
          actor_id: string
          brand_id: string | null
          provider: string
          platform: Database["public"]["Enums"]["social_platform"]
          context_version: string
          target_channel_id: string | null
          target_external_id: string | null
          redirect_uri: string
          created_at: string
          expires_at: string
          state: string
          exchange_token: string | null
          exchange_until: string | null
          finished_at: string | null
          reason: string | null
        }
        Insert: {
          id?: string
          state_hash: string
          workspace_id: string
          actor_id: string
          brand_id?: string | null
          provider: string
          platform: Database["public"]["Enums"]["social_platform"]
          context_version: string
          target_channel_id?: string | null
          target_external_id?: string | null
          redirect_uri: string
          created_at?: string
          expires_at: string
          state?: string
          exchange_token?: string | null
          exchange_until?: string | null
          finished_at?: string | null
          reason?: string | null
        }
        Update: {
          id?: string
          state_hash?: string
          workspace_id?: string
          actor_id?: string
          brand_id?: string | null
          provider?: string
          platform?: Database["public"]["Enums"]["social_platform"]
          context_version?: string
          target_channel_id?: string | null
          target_external_id?: string | null
          redirect_uri?: string
          created_at?: string
          expires_at?: string
          state?: string
          exchange_token?: string | null
          exchange_until?: string | null
          finished_at?: string | null
          reason?: string | null
        }
        Relationships: []
      }
      oauth_tokens: {
        Row: {
          token_version: string
          refresh_lease: string | null
          refresh_locked_until: string | null
          refresh_started_at: string | null
          refresh_retry_after: string | null
          refresh_uncertain: boolean
          access_token_ciphertext: string
          channel_id: string
          created_at: string
          expires_at: string | null
          id: string
          refresh_token_ciphertext: string | null
          scope: string | null
          token_type: string | null
          updated_at: string
        }
        Insert: {
          token_version?: string
          refresh_lease?: string | null
          refresh_locked_until?: string | null
          refresh_started_at?: string | null
          refresh_retry_after?: string | null
          refresh_uncertain?: boolean
          access_token_ciphertext: string
          channel_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          refresh_token_ciphertext?: string | null
          scope?: string | null
          token_type?: string | null
          updated_at?: string
        }
        Update: {
          token_version?: string
          refresh_lease?: string | null
          refresh_locked_until?: string | null
          refresh_started_at?: string | null
          refresh_retry_after?: string | null
          refresh_uncertain?: boolean
          access_token_ciphertext?: string
          channel_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          refresh_token_ciphertext?: string | null
          scope?: string | null
          token_type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "oauth_tokens_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oauth_tokens_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: true
            referencedRelation: "v_channel_health"
            referencedColumns: ["id"]
          },
        ]
      }
      opportunities: {
        Row: {
          actions: Json
          competition: Database["public"]["Enums"]["opportunity_level"]
          created_at: string
          description: string | null
          difficulty: Database["public"]["Enums"]["opportunity_level"]
          expires_at: string | null
          growth_potential: Database["public"]["Enums"]["opportunity_level"]
          id: string
          niche: string | null
          status: Database["public"]["Enums"]["opportunity_status"]
          tags: string[]
          title: string
          workspace_id: string | null
        }
        Insert: {
          actions?: Json
          competition?: Database["public"]["Enums"]["opportunity_level"]
          created_at?: string
          description?: string | null
          difficulty?: Database["public"]["Enums"]["opportunity_level"]
          expires_at?: string | null
          growth_potential?: Database["public"]["Enums"]["opportunity_level"]
          id?: string
          niche?: string | null
          status?: Database["public"]["Enums"]["opportunity_status"]
          tags?: string[]
          title: string
          workspace_id?: string | null
        }
        Update: {
          actions?: Json
          competition?: Database["public"]["Enums"]["opportunity_level"]
          created_at?: string
          description?: string | null
          difficulty?: Database["public"]["Enums"]["opportunity_level"]
          expires_at?: string | null
          growth_potential?: Database["public"]["Enums"]["opportunity_level"]
          id?: string
          niche?: string | null
          status?: Database["public"]["Enums"]["opportunity_status"]
          tags?: string[]
          title?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          default_workspace_id: string | null
          display_name: string | null
          id: string
          locale: string
          onboarding_completed: boolean
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          default_workspace_id?: string | null
          display_name?: string | null
          id: string
          locale?: string
          onboarding_completed?: boolean
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          default_workspace_id?: string | null
          display_name?: string | null
          id?: string
          locale?: string
          onboarding_completed?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      reality_checks: {
        Row: {
          ai_analysis: Json
          caution_level: string
          change_type: string
          created_at: string
          current_state: string
          id: string
          indicators_positive: Json
          indicators_warning: Json
          model_used: string | null
          proposed_change: string
          questions_to_answer: Json
          recommendations: Json
          summary: string | null
          user_id: string | null
          workspace_id: string
        }
        Insert: {
          ai_analysis?: Json
          caution_level?: string
          change_type: string
          created_at?: string
          current_state: string
          id?: string
          indicators_positive?: Json
          indicators_warning?: Json
          model_used?: string | null
          proposed_change: string
          questions_to_answer?: Json
          recommendations?: Json
          summary?: string | null
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          ai_analysis?: Json
          caution_level?: string
          change_type?: string
          created_at?: string
          current_state?: string
          id?: string
          indicators_positive?: Json
          indicators_warning?: Json
          model_used?: string | null
          proposed_change?: string
          questions_to_answer?: Json
          recommendations?: Json
          summary?: string | null
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      scheduler_jobs: {
        Row: {
          delivery_token: string | null
          delivery_started_at: string | null
          provider_platform: Database["public"]["Enums"]["social_platform"] | null
          provider_target: string | null
          provider_reference: string | null
          provider_reference_kind: string | null
          reconcile_state: string
          reconcile_after: string | null
          reconcile_attempts: number
          reconcile_token: string | null
          reconcile_locked_until: string | null
          reconciled_at: string | null
          reconcile_note: string | null
          attempts: number
          channel_id: string
          content_id: string
          created_at: string
          external_post_id: string | null
          id: string
          last_error: string | null
          locked_until: string | null
          max_attempts: number
          run_at: string | null
          scheduled_at: string
          status: Database["public"]["Enums"]["job_status"]
          updated_at: string
          workspace_id: string
        }
        Insert: {
          delivery_token?: string | null
          delivery_started_at?: string | null
          provider_platform?: Database["public"]["Enums"]["social_platform"] | null
          provider_target?: string | null
          provider_reference?: string | null
          provider_reference_kind?: string | null
          reconcile_state?: string
          reconcile_after?: string | null
          reconcile_attempts?: number
          reconcile_token?: string | null
          reconcile_locked_until?: string | null
          reconciled_at?: string | null
          reconcile_note?: string | null
          attempts?: number
          channel_id: string
          content_id: string
          created_at?: string
          external_post_id?: string | null
          id?: string
          last_error?: string | null
          locked_until?: string | null
          max_attempts?: number
          run_at?: string | null
          scheduled_at: string
          status?: Database["public"]["Enums"]["job_status"]
          updated_at?: string
          workspace_id: string
        }
        Update: {
          delivery_token?: string | null
          delivery_started_at?: string | null
          provider_platform?: Database["public"]["Enums"]["social_platform"] | null
          provider_target?: string | null
          provider_reference?: string | null
          provider_reference_kind?: string | null
          reconcile_state?: string
          reconcile_after?: string | null
          reconcile_attempts?: number
          reconcile_token?: string | null
          reconcile_locked_until?: string | null
          reconciled_at?: string | null
          reconcile_note?: string | null
          attempts?: number
          channel_id?: string
          content_id?: string
          created_at?: string
          external_post_id?: string | null
          id?: string
          last_error?: string | null
          locked_until?: string | null
          max_attempts?: number
          run_at?: string | null
          scheduled_at?: string
          status?: Database["public"]["Enums"]["job_status"]
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduler_jobs_channel_id_fkey"
            columns: ["workspace_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "scheduler_jobs_channel_id_fkey"
            columns: ["workspace_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "v_channel_health"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "scheduler_jobs_content_id_fkey"
            columns: ["workspace_id", "content_id"]
            isOneToOne: false
            referencedRelation: "content"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "scheduler_jobs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "scheduler_jobs_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      skill_assessments: {
        Row: {
          area: Database["public"]["Enums"]["skill_area"]
          assessed_at: string
          confidence: number
          evidence: Json
          id: string
          notes: string | null
          score: number
          source: string
          user_id: string
          workspace_id: string
        }
        Insert: {
          area: Database["public"]["Enums"]["skill_area"]
          assessed_at?: string
          confidence?: number
          evidence?: Json
          id?: string
          notes?: string | null
          score?: number
          source?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          area?: Database["public"]["Enums"]["skill_area"]
          assessed_at?: string
          confidence?: number
          evidence?: Json
          id?: string
          notes?: string | null
          score?: number
          source?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: []
      }
      user_profile_digital: {
        Row: {
          business_path: Database["public"]["Enums"]["business_path"] | null
          completed_at: string | null
          content_preferences: string[]
          created_at: string
          experience_level: Database["public"]["Enums"]["experience_level"]
          goals: string[]
          maturity_level: Database["public"]["Enums"]["maturity_level"]
          money_budget_monthly: number
          preferred_channels: string[]
          recommended_actions: Json
          time_budget_hours_week: number
          updated_at: string
          user_id: string
        }
        Insert: {
          business_path?: Database["public"]["Enums"]["business_path"] | null
          completed_at?: string | null
          content_preferences?: string[]
          created_at?: string
          experience_level?: Database["public"]["Enums"]["experience_level"]
          goals?: string[]
          maturity_level?: Database["public"]["Enums"]["maturity_level"]
          money_budget_monthly?: number
          preferred_channels?: string[]
          recommended_actions?: Json
          time_budget_hours_week?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          business_path?: Database["public"]["Enums"]["business_path"] | null
          completed_at?: string | null
          content_preferences?: string[]
          created_at?: string
          experience_level?: Database["public"]["Enums"]["experience_level"]
          goals?: string[]
          maturity_level?: Database["public"]["Enums"]["maturity_level"]
          money_budget_monthly?: number
          preferred_channels?: string[]
          recommended_actions?: Json
          time_budget_hours_week?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workspace_members: {
        Row: {
          invited_by: string | null
          joined_at: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
          workspace_id: string
        }
        Insert: {
          invited_by?: string | null
          joined_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
          workspace_id: string
        }
        Update: {
          invited_by?: string | null
          joined_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          plan: Database["public"]["Enums"]["workspace_plan"]
          settings: Json
          slug: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          plan?: Database["public"]["Enums"]["workspace_plan"]
          settings?: Json
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          plan?: Database["public"]["Enums"]["workspace_plan"]
          settings?: Json
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      v_channel_health: {
        Row: {
          brand_id: string | null
          connected_at: string | null
          handle: string | null
          id: string | null
          last_synced_at: string | null
          platform: Database["public"]["Enums"]["social_platform"] | null
          status: Database["public"]["Enums"]["channel_status"] | null
          token_valid: boolean | null
          workspace_id: string | null
        }
        Insert: {
          brand_id?: string | null
          connected_at?: string | null
          handle?: string | null
          id?: string | null
          last_synced_at?: string | null
          platform?: Database["public"]["Enums"]["social_platform"] | null
          status?: Database["public"]["Enums"]["channel_status"] | null
          token_valid?: never
          workspace_id?: string | null
        }
        Update: {
          brand_id?: string | null
          connected_at?: string | null
          handle?: string | null
          id?: string | null
          last_synced_at?: string | null
          platform?: Database["public"]["Enums"]["social_platform"] | null
          status?: Database["public"]["Enums"]["channel_status"] | null
          token_valid?: never
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "channels_brand_id_fkey"
            columns: ["workspace_id", "brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "channels_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "v_workspace_overview"
            referencedColumns: ["workspace_id"]
          },
          {
            foreignKeyName: "channels_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      v_workspace_overview: {
        Row: {
          brands_count: number | null
          channels_connected: number | null
          channels_count: number | null
          content_count: number | null
          jobs_pending: number | null
          missions_open: number | null
          name: string | null
          plan: Database["public"]["Enums"]["workspace_plan"] | null
          workspace_id: string | null
        }
        Insert: {
          brands_count?: never
          channels_connected?: never
          channels_count?: never
          content_count?: never
          jobs_pending?: never
          missions_open?: never
          name?: string | null
          plan?: Database["public"]["Enums"]["workspace_plan"] | null
          workspace_id?: string | null
        }
        Update: {
          brands_count?: never
          channels_connected?: never
          channels_count?: never
          content_count?: never
          jobs_pending?: never
          missions_open?: never
          name?: string | null
          plan?: Database["public"]["Enums"]["workspace_plan"] | null
          workspace_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      claim_analytics_sync_channels: {
        Args: { _workspace_id?: string | null; _limit?: number }
        Returns: {
          id: string
          workspace_id: string
          platform: Database["public"]["Enums"]["social_platform"]
          external_id: string | null
          metadata: Json
          status: string
        }[]
      }
      consume_workspace_ai_quota: {
        Args: { _workspace_id: string }
        Returns: Json
      }
      commit_analytics_observation: {
        Args: {
          _channel_id: string
          _expected_version: string
          _job_id: string
          _external_post_id: string
          _metrics: Json
        }
        Returns: Json
      }
      merge_analytics_observation_metrics: {
        Args: { _previous: Json; _next: Json }
        Returns: Json
      }
      register_oauth_authorization: {
        Args: {
          _workspace_id: string
          _provider: string
          _platform: Database["public"]["Enums"]["social_platform"]
          _brand_id: string | null
          _state_hash: string
          _redirect_uri: string
          _expires_at: string
          _channel_id?: string | null
        }
        Returns: string
      }
      consume_oauth_authorization: {
        Args: {
          _state_hash: string
          _workspace_id: string
          _actor_id: string
          _provider: string
          _brand_id: string | null
          _redirect_uri: string
          _channel_id?: string | null
        }
        Returns: Database["public"]["Tables"]["oauth_authorization_attempts"]["Row"]
      }
      fail_oauth_authorization: {
        Args: {
          _attempt_id: string
          _exchange_token: string
          _reason: string
        }
        Returns: boolean
      }
      complete_oauth_authorization: {
        Args: {
          _attempt_id: string
          _exchange_token: string
          _external_id: string
          _handle: string | null
          _metadata: Json
          _access_ciphertext: string
          _refresh_ciphertext: string | null
          _token_type: string | null
          _scope: string | null
          _expires_at: string | null
        }
        Returns: Database["public"]["Tables"]["channels"]["Row"]
      }
      claim_oauth_token_refresh: {
        Args: {
          _channel_id: string
          _platform: Database["public"]["Enums"]["social_platform"]
          _expected_version: string
        }
        Returns: Json
      }
      begin_oauth_token_refresh: {
        Args: {
          _channel_id: string
          _expected_version: string
          _lease: string
        }
        Returns: boolean
      }
      complete_oauth_token_refresh: {
        Args: {
          _channel_id: string
          _expected_version: string
          _lease: string
          _new_version: string
          _access_ciphertext: string
          _refresh_ciphertext: string | null
          _expires_at: string
          _scope: string | null
          _token_type: string | null
        }
        Returns: boolean
      }
      fail_oauth_token_refresh: {
        Args: {
          _channel_id: string
          _expected_version: string
          _lease: string
          _outcome: string
        }
        Returns: boolean
      }
      invalidate_oauth_token_version: {
        Args: {
          _channel_id: string
          _expected_version: string
          _issue: string
        }
        Returns: boolean
      }
      bind_google_business_location: {
        Args: {
          _workspace_id: string
          _actor_id: string
          _channel_id: string
          _expected_version: string
          _location_reference: string
          _location_name: string
          _address: string | null
        }
        Returns: Database["public"]["Tables"]["channels"]["Row"]
      }
      read_connected_oauth_token: {
        Args: {
          _channel_id: string
          _platform: Database["public"]["Enums"]["social_platform"]
        }
        Returns: Database["public"]["Tables"]["oauth_tokens"]["Row"]
      }
      claim_publication_jobs: {
        Args: { _limit?: number; _lock_seconds?: number; _workspace_id?: string | null }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"][]
      }
      begin_publication_delivery: {
        Args: { _job_id: string; _delivery_token: string; _platform: Database["public"]["Enums"]["social_platform"]; _target: string }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"]
      }
      checkpoint_publication_delivery: {
        Args: { _job_id: string; _delivery_token: string; _kind: string; _reference: string }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"]
      }
      complete_publication_delivery: {
        Args: { _job_id: string; _delivery_token: string; _external_post_id: string }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"]
      }
      fail_publication_delivery: {
        Args: { _job_id: string; _delivery_token: string; _error: string; _retryable?: boolean; _definite_rejection?: boolean; _reference?: string | null; _reference_kind?: string | null }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"]
      }
      recover_publication_deliveries: {
        Args: { _workspace_id?: string | null; _limit?: number; _job_id?: string | null }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"][]
      }
      claim_publication_reconciliations: {
        Args: { _workspace_id?: string | null; _limit?: number; _lock_seconds?: number; _job_id?: string | null }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"][]
      }
      settle_publication_reconciliation: {
        Args: { _job_id: string; _reconcile_token: string; _state: string; _external_post_id?: string | null; _note?: string | null }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"]
      }
      close_publication_review: {
        Args: { _workspace_id: string; _job_id: string; _note: string; _checked_provider: boolean }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"]
      }
      add_bio_link: {
        Args: { _workspace_id: string; _label: string; _url: string; _kind: string }
        Returns: Database["public"]["Tables"]["bio_links"]["Row"]
      }
      bio_slug_available: { Args: { _slug: string }; Returns: boolean }
      reorder_bio_links: {
        Args: { _workspace_id: string; _ordered_ids: string[] }
        Returns: number
      }
      cancel_publication: {
        Args: { _workspace_id: string; _job_id: string }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"]
      }
      claim_workspace_scheduler_jobs: {
        Args: { _workspace_id: string; _limit?: number; _lock_seconds?: number }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"][]
      }
      complete_oauth_connection: {
        Args: {
          _workspace_id: string
          _actor_id: string
          _brand_id: string | null
          _platform: Database["public"]["Enums"]["social_platform"]
          _external_id: string
          _handle: string | null
          _metadata: Json
          _access_ciphertext: string
          _refresh_ciphertext: string | null
          _token_type: string | null
          _scope: string | null
          _expires_at: string | null
        }
        Returns: Database["public"]["Tables"]["channels"]["Row"]
      }
      disconnect_oauth_channel: {
        Args: { _channel_id: string }
        Returns: Database["public"]["Tables"]["channels"]["Row"]
      }
      bio_register_click: {
        Args: {
          _country?: string
          _device?: string
          _link_id: string
          _referrer_host?: string
        }
        Returns: undefined
      }
      bio_register_view: { Args: { _slug: string }; Returns: string }
      claim_scheduler_jobs: {
        Args: { _limit?: number; _lock_seconds?: number }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"][]
        SetofOptions: {
          from: "*"
          to: "scheduler_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      complete_scheduler_job: {
        Args: { _external_post_id: string; _job_id: string }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"]
        SetofOptions: {
          from: "*"
          to: "scheduler_jobs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      current_workspace_role: {
        Args: { _workspace_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      enqueue_publication: {
        Args: {
          _channel_ids: string[]
          _content_id: string
          _scheduled_at: string
        }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"][]
        SetofOptions: {
          from: "*"
          to: "scheduler_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      fail_scheduler_job: {
        Args: { _error: string; _job_id: string; _retryable?: boolean; _external_post_id?: string | null }
        Returns: Database["public"]["Tables"]["scheduler_jobs"]["Row"]
        SetofOptions: {
          from: "*"
          to: "scheduler_jobs"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      has_workspace_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id?: string
          _workspace_id: string
        }
        Returns: boolean
      }
      is_workspace_member: {
        Args: { _user_id?: string; _workspace_id: string }
        Returns: boolean
      }
      record_analytics_snapshot: {
        Args: {
          _channel_id: string
          _content_id: string
          _metrics: Json
          _workspace_id: string
        }
        Returns: {
          captured_at: string
          channel_id: string | null
          collection_day: string | null
          content_id: string | null
          created_at: string
          id: string
          metrics: Json
          workspace_id: string
        }
        SetofOptions: {
          from: "*"
          to: "analytics_snapshots"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      search_brain_memories: {
        Args: { _limit?: number; _query: string; _workspace_id: string }
        Returns: {
          content: string
          id: string
          kind: string
          metadata: Json
          similarity: number
        }[]
      }
      seed_default_templates: {
        Args: { _workspace_id: string }
        Returns: undefined
      }
    }
    Enums: {
      advisor_role:
        | "marketing"
        | "content"
        | "business"
        | "financial"
        | "strategy"
      app_role: "owner" | "admin" | "editor" | "viewer"
      brain_event_kind:
        | "decision"
        | "result"
        | "pivot"
        | "signal"
        | "reflection"
      brain_memory_kind:
        | "fact"
        | "preference"
        | "goal"
        | "signal"
        | "outcome"
        | "strategy"
      brain_question:
        | "where_am_i"
        | "where_to_go"
        | "whats_blocking"
        | "next_action"
        | "should_pivot"
      business_path:
        | "local_business"
        | "content_creator"
        | "affiliate"
        | "digital_services"
        | "saas_builder"
        | "agency"
        | "freelancer"
        | "ecommerce"
      channel_status: "disconnected" | "connected" | "expired" | "error"
      coach_kind: "insight" | "warning" | "suggestion" | "next_action"
      coach_severity: "info" | "low" | "medium" | "high" | "critical"
      competitor_threat: "high" | "medium" | "low"
      competitor_trend: "up" | "down" | "flat"
      content_status:
        | "draft"
        | "scheduled"
        | "publishing"
        | "published"
        | "failed"
        | "archived"
      content_type:
        | "post"
        | "reel"
        | "story"
        | "short"
        | "video"
        | "article"
        | "carousel"
      decision_status:
        | "draft"
        | "evaluated"
        | "approved"
        | "rejected"
        | "executed"
        | "reverted"
      experience_level: "beginner" | "intermediate" | "advanced"
      experiment_status:
        | "proposed"
        | "active"
        | "succeeded"
        | "neutral"
        | "failed"
        | "cancelled"
      health_category:
        | "marketing"
        | "content"
        | "brand"
        | "channel"
        | "growth"
        | "sales"
        | "positioning"
        | "operations"
        | "learning"
      job_status:
        | "pending"
        | "processing"
        | "succeeded"
        | "failed"
        | "dead_letter"
        | "cancelled"
      maturity_level: "seed" | "sprout" | "growth" | "established" | "scaling"
      mission_status: "pending" | "in_progress" | "done" | "dismissed"
      opportunity_level: "low" | "medium" | "high"
      opportunity_status:
        | "exploding"
        | "growing"
        | "stable"
        | "saturated"
        | "declining"
      recommendation_status: "open" | "applied" | "dismissed" | "expired"
      skill_area:
        | "content"
        | "copy"
        | "sales"
        | "prospecting"
        | "branding"
        | "automation"
        | "analytics"
        | "strategy"
        | "community"
        | "product"
      social_platform:
        | "instagram"
        | "facebook"
        | "youtube"
        | "tiktok"
        | "linkedin"
        | "google_business"
      workspace_plan: "free" | "pro" | "business" | "enterprise"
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
      advisor_role: [
        "marketing",
        "content",
        "business",
        "financial",
        "strategy",
      ],
      app_role: ["owner", "admin", "editor", "viewer"],
      brain_event_kind: ["decision", "result", "pivot", "signal", "reflection"],
      brain_memory_kind: [
        "fact",
        "preference",
        "goal",
        "signal",
        "outcome",
        "strategy",
      ],
      brain_question: [
        "where_am_i",
        "where_to_go",
        "whats_blocking",
        "next_action",
        "should_pivot",
      ],
      business_path: [
        "local_business",
        "content_creator",
        "affiliate",
        "digital_services",
        "saas_builder",
        "agency",
        "freelancer",
        "ecommerce",
      ],
      channel_status: ["disconnected", "connected", "expired", "error"],
      coach_kind: ["insight", "warning", "suggestion", "next_action"],
      coach_severity: ["info", "low", "medium", "high", "critical"],
      competitor_threat: ["high", "medium", "low"],
      competitor_trend: ["up", "down", "flat"],
      content_status: [
        "draft",
        "scheduled",
        "publishing",
        "published",
        "failed",
        "archived",
      ],
      content_type: [
        "post",
        "reel",
        "story",
        "short",
        "video",
        "article",
        "carousel",
      ],
      decision_status: [
        "draft",
        "evaluated",
        "approved",
        "rejected",
        "executed",
        "reverted",
      ],
      experience_level: ["beginner", "intermediate", "advanced"],
      experiment_status: [
        "proposed",
        "active",
        "succeeded",
        "neutral",
        "failed",
        "cancelled",
      ],
      health_category: [
        "marketing",
        "content",
        "brand",
        "channel",
        "growth",
        "sales",
        "positioning",
        "operations",
        "learning",
      ],
      job_status: [
        "pending",
        "processing",
        "succeeded",
        "failed",
        "dead_letter",
        "cancelled",
      ],
      maturity_level: ["seed", "sprout", "growth", "established", "scaling"],
      mission_status: ["pending", "in_progress", "done", "dismissed"],
      opportunity_level: ["low", "medium", "high"],
      opportunity_status: [
        "exploding",
        "growing",
        "stable",
        "saturated",
        "declining",
      ],
      recommendation_status: ["open", "applied", "dismissed", "expired"],
      skill_area: [
        "content",
        "copy",
        "sales",
        "prospecting",
        "branding",
        "automation",
        "analytics",
        "strategy",
        "community",
        "product",
      ],
      social_platform: [
        "instagram",
        "facebook",
        "youtube",
        "tiktok",
        "linkedin",
        "google_business",
      ],
      workspace_plan: ["free", "pro", "business", "enterprise"],
    },
  },
} as const
