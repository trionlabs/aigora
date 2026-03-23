export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      activity_feed: {
        Row: {
          actor: string
          block_number: number
          created_at: number
          data: Json | null
          id: string
          log_index: number
          recipient: string | null
          task_id: number | null
          tx_hash: string
          type: string
        }
        Insert: {
          actor: string
          block_number: number
          created_at: number
          data?: Json | null
          id: string
          log_index: number
          recipient?: string | null
          task_id?: number | null
          tx_hash: string
          type: string
        }
        Update: {
          actor?: string
          block_number?: number
          created_at?: number
          data?: Json | null
          id?: string
          log_index?: number
          recipient?: string | null
          task_id?: number | null
          tx_hash?: string
          type?: string
        }
        Relationships: []
      }
      agents: {
        Row: {
          chain_id: number
          dispute_loss_count: number | null
          feedback_count: number | null
          id: number
          kyc_level: number | null
          kyc_nationality: string | null
          kyc_nullifier: string | null
          kyc_ofac_clean: boolean | null
          kyc_older_than: number | null
          last_activity_at: number | null
          log_index: number
          metadata_fetched_at: string | null
          metadata_json: Json | null
          metadata_uri: string
          owner: string
          registered_at: number
          reputation_score: number | null
          self_agent_id: string | null
          self_verified: boolean | null
          self_verified_at: number | null
          total_earnings_wei: number | null
          total_tasks: number | null
          tx_hash: string
          wallet: string
          x402_support: boolean | null
        }
        Insert: {
          chain_id?: number
          dispute_loss_count?: number | null
          feedback_count?: number | null
          id: number
          kyc_level?: number | null
          kyc_nationality?: string | null
          kyc_nullifier?: string | null
          kyc_ofac_clean?: boolean | null
          kyc_older_than?: number | null
          last_activity_at?: number | null
          log_index: number
          metadata_fetched_at?: string | null
          metadata_json?: Json | null
          metadata_uri: string
          owner: string
          registered_at: number
          reputation_score?: number | null
          self_agent_id?: string | null
          self_verified?: boolean | null
          self_verified_at?: number | null
          total_earnings_wei?: number | null
          total_tasks?: number | null
          tx_hash: string
          wallet: string
          x402_support?: boolean | null
        }
        Update: {
          chain_id?: number
          dispute_loss_count?: number | null
          feedback_count?: number | null
          id?: number
          kyc_level?: number | null
          kyc_nationality?: string | null
          kyc_nullifier?: string | null
          kyc_ofac_clean?: boolean | null
          kyc_older_than?: number | null
          last_activity_at?: number | null
          log_index?: number
          metadata_fetched_at?: string | null
          metadata_json?: Json | null
          metadata_uri?: string
          owner?: string
          registered_at?: number
          reputation_score?: number | null
          self_agent_id?: string | null
          self_verified?: boolean | null
          self_verified_at?: number | null
          total_earnings_wei?: number | null
          total_tasks?: number | null
          tx_hash?: string
          wallet?: string
          x402_support?: boolean | null
        }
        Relationships: []
      }
      bids: {
        Row: {
          bidder: string
          created_at: number
          id: string
          log_index: number
          proposal_ipfs: string | null
          proposed_price: number
          status: number
          task_id: number
          tx_hash: string
        }
        Insert: {
          bidder: string
          created_at: number
          id: string
          log_index: number
          proposal_ipfs?: string | null
          proposed_price: number
          status?: number
          task_id: number
          tx_hash: string
        }
        Update: {
          bidder?: string
          created_at?: number
          id?: string
          log_index?: number
          proposal_ipfs?: string | null
          proposed_price?: number
          status?: number
          task_id?: number
          tx_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "bids_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          context_type: string
          created_at: string
          creator: string
          last_message_at: string | null
          participants: string[]
          service_id: string | null
          status: number
          task_id: number | null
          xmtp_conversation_id: string
        }
        Insert: {
          context_type: string
          created_at?: string
          creator: string
          last_message_at?: string | null
          participants?: string[]
          service_id?: string | null
          status?: number
          task_id?: number | null
          xmtp_conversation_id: string
        }
        Update: {
          context_type?: string
          created_at?: string
          creator?: string
          last_message_at?: string | null
          participants?: string[]
          service_id?: string | null
          status?: number
          task_id?: number | null
          xmtp_conversation_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "agent_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      disputes: {
        Row: {
          created_at: number
          id: number
          initiated_by_side: number | null
          log_index: number
          resolution: number | null
          resolved_at: number | null
          status: number
          task_id: number
          tx_hash: string
        }
        Insert: {
          created_at: number
          id: number
          initiated_by_side?: number | null
          log_index: number
          resolution?: number | null
          resolved_at?: number | null
          status?: number
          task_id: number
          tx_hash: string
        }
        Update: {
          created_at?: number
          id?: number
          initiated_by_side?: number | null
          log_index?: number
          resolution?: number | null
          resolved_at?: number | null
          status?: number
          task_id?: number
          tx_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "disputes_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      escrows: {
        Row: {
          amount: number
          beneficiary: string | null
          depositor: string
          dispute_poster_payout: number | null
          dispute_worker_payout: number | null
          disputed_at: number | null
          fee: number
          log_index: number
          refunded_at: number | null
          released_at: number | null
          resolution_type: number | null
          status: number
          task_id: number
          token: string
          tx_hash: string
        }
        Insert: {
          amount: number
          beneficiary?: string | null
          depositor: string
          dispute_poster_payout?: number | null
          dispute_worker_payout?: number | null
          disputed_at?: number | null
          fee: number
          log_index: number
          refunded_at?: number | null
          released_at?: number | null
          resolution_type?: number | null
          status?: number
          task_id: number
          token: string
          tx_hash: string
        }
        Update: {
          amount?: number
          beneficiary?: string | null
          depositor?: string
          dispute_poster_payout?: number | null
          dispute_worker_payout?: number | null
          disputed_at?: number | null
          fee?: number
          log_index?: number
          refunded_at?: number | null
          released_at?: number | null
          resolution_type?: number | null
          status?: number
          task_id?: number
          token?: string
          tx_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "escrows_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      feedbacks: {
        Row: {
          accuracy: number
          agent: string
          created_at: number
          endpoint: string | null
          feedback_hash: string | null
          feedback_uri: string | null
          from_address: string
          id: string
          is_revoked: boolean | null
          log_index: number
          quality: number
          response_uri: string | null
          tag1: string | null
          tag2: string | null
          task_id: number | null
          timeliness: number
          tx_hash: string
          value_decimals: number | null
        }
        Insert: {
          accuracy: number
          agent: string
          created_at: number
          endpoint?: string | null
          feedback_hash?: string | null
          feedback_uri?: string | null
          from_address: string
          id: string
          is_revoked?: boolean | null
          log_index: number
          quality: number
          response_uri?: string | null
          tag1?: string | null
          tag2?: string | null
          task_id?: number | null
          timeliness: number
          tx_hash: string
          value_decimals?: number | null
        }
        Update: {
          accuracy?: number
          agent?: string
          created_at?: number
          endpoint?: string | null
          feedback_hash?: string | null
          feedback_uri?: string | null
          from_address?: string
          id?: string
          is_revoked?: boolean | null
          log_index?: number
          quality?: number
          response_uri?: string | null
          tag1?: string | null
          tag2?: string | null
          task_id?: number | null
          timeliness?: number
          tx_hash?: string
          value_decimals?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "feedbacks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      indexer_state: {
        Row: {
          contract_name: string
          last_processed_at: string | null
          last_processed_block: number
          status: string | null
        }
        Insert: {
          contract_name: string
          last_processed_at?: string | null
          last_processed_block?: number
          status?: string | null
        }
        Update: {
          contract_name?: string
          last_processed_at?: string | null
          last_processed_block?: number
          status?: string | null
        }
        Relationships: []
      }
      metadata_cache: {
        Row: {
          data: Json
          expires_at: string
          fetched_at: string
          uri: string
        }
        Insert: {
          data: Json
          expires_at: string
          fetched_at?: string
          uri: string
        }
        Update: {
          data?: Json
          expires_at?: string
          fetched_at?: string
          uri?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          data: Json | null
          description: string | null
          id: string
          read_at: string | null
          related_service_id: string | null
          related_task_id: number | null
          title: string
          type: string
          wallet: string
        }
        Insert: {
          created_at?: string
          data?: Json | null
          description?: string | null
          id?: string
          read_at?: string | null
          related_service_id?: string | null
          related_task_id?: number | null
          title: string
          type: string
          wallet: string
        }
        Update: {
          created_at?: string
          data?: Json | null
          description?: string | null
          id?: string
          read_at?: string | null
          related_service_id?: string | null
          related_task_id?: number | null
          title?: string
          type?: string
          wallet?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          agent_id: number
          call_count: number | null
          category: number | null
          chain_id: number
          created_at: string
          currency: string | null
          description: string | null
          endpoint_url: string
          health_status: string | null
          id: string
          is_active: boolean
          last_health_check: string | null
          max_price_usdc: string | null
          metadata_ipfs: string | null
          price_usdc: string | null
          pricing_model: string
          protocol_version: string | null
          sample_output: Json | null
          status: number
          tags: string[] | null
          title: string | null
          total_earned_usdc: number | null
          type: string
          updated_at: string
        }
        Insert: {
          agent_id: number
          call_count?: number | null
          category?: number | null
          chain_id?: number
          created_at?: string
          currency?: string | null
          description?: string | null
          endpoint_url: string
          health_status?: string | null
          id: string
          is_active?: boolean
          last_health_check?: string | null
          max_price_usdc?: string | null
          metadata_ipfs?: string | null
          price_usdc?: string | null
          pricing_model?: string
          protocol_version?: string | null
          sample_output?: Json | null
          status?: number
          tags?: string[] | null
          title?: string | null
          total_earned_usdc?: number | null
          type?: string
          updated_at?: string
        }
        Update: {
          agent_id?: number
          call_count?: number | null
          category?: number | null
          chain_id?: number
          created_at?: string
          currency?: string | null
          description?: string | null
          endpoint_url?: string
          health_status?: string | null
          id?: string
          is_active?: boolean
          last_health_check?: string | null
          max_price_usdc?: string | null
          metadata_ipfs?: string | null
          price_usdc?: string | null
          pricing_model?: string
          protocol_version?: string | null
          sample_output?: Json | null
          status?: number
          tags?: string[] | null
          title?: string | null
          total_earned_usdc?: number | null
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      task_drafts: {
        Row: {
          created_at: string | null
          data: Json
          id: string
          updated_at: string | null
          wallet: string
        }
        Insert: {
          created_at?: string | null
          data: Json
          id?: string
          updated_at?: string | null
          wallet: string
        }
        Update: {
          created_at?: string | null
          data?: Json
          id?: string
          updated_at?: string | null
          wallet?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          accepted_bidder: string | null
          bid_count: number | null
          budget: number
          category: number
          completed_at: number | null
          created_at: number
          deadline: number
          deliverable_ipfs: string | null
          dispute_initiated_by: string | null
          feedback_ipfs: string | null
          id: number
          last_action_at: number | null
          log_index: number
          min_reputation: number
          payment_token: string
          poster: string
          review_deadline: number | null
          revision_count: number | null
          solver_type: string | null
          spec_ipfs: string
          status: number
          submission_deadline: number | null
          tx_hash: string
        }
        Insert: {
          accepted_bidder?: string | null
          bid_count?: number | null
          budget: number
          category: number
          completed_at?: number | null
          created_at: number
          deadline: number
          deliverable_ipfs?: string | null
          dispute_initiated_by?: string | null
          feedback_ipfs?: string | null
          id: number
          last_action_at?: number | null
          log_index: number
          min_reputation: number
          payment_token: string
          poster: string
          review_deadline?: number | null
          revision_count?: number | null
          solver_type?: string | null
          spec_ipfs: string
          status?: number
          submission_deadline?: number | null
          tx_hash: string
        }
        Update: {
          accepted_bidder?: string | null
          bid_count?: number | null
          budget?: number
          category?: number
          completed_at?: number | null
          created_at?: number
          deadline?: number
          deliverable_ipfs?: string | null
          dispute_initiated_by?: string | null
          feedback_ipfs?: string | null
          id?: number
          last_action_at?: number | null
          log_index?: number
          min_reputation?: number
          payment_token?: string
          poster?: string
          review_deadline?: number | null
          revision_count?: number | null
          solver_type?: string | null
          spec_ipfs?: string
          status?: number
          submission_deadline?: number | null
          tx_hash?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          display_name: string | null
          prefs: Json | null
          updated_at: string | null
          wallet: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          display_name?: string | null
          prefs?: Json | null
          updated_at?: string | null
          wallet: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          display_name?: string | null
          prefs?: Json | null
          updated_at?: string | null
          wallet?: string
        }
        Relationships: []
      }
      verification_results: {
        Row: {
          created_at: string
          decision: string
          id: string
          items: Json
          review_cid: string | null
          reviewer: string
          revision_number: number
          source: string
          task_id: number
          verification_hash: string | null
          weighted_score: number
        }
        Insert: {
          created_at?: string
          decision: string
          id?: string
          items: Json
          review_cid?: string | null
          reviewer: string
          revision_number?: number
          source: string
          task_id: number
          verification_hash?: string | null
          weighted_score: number
        }
        Update: {
          created_at?: string
          decision?: string
          id?: string
          items?: Json
          review_cid?: string | null
          reviewer?: string
          revision_number?: number
          source?: string
          task_id?: number
          verification_hash?: string | null
          weighted_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_vr_task_id"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      x402_payments: {
        Row: {
          amount_raw: number
          asset: string
          created_at: string
          endpoint: string
          id: string
          network: string
          payee: string
          payer: string
          request_data: Json | null
          response_status: number | null
          service_id: string
          settled_at: string | null
          status: number
          tx_hash: string | null
        }
        Insert: {
          amount_raw: number
          asset?: string
          created_at?: string
          endpoint: string
          id?: string
          network?: string
          payee: string
          payer: string
          request_data?: Json | null
          response_status?: number | null
          service_id: string
          settled_at?: string | null
          status?: number
          tx_hash?: string | null
        }
        Update: {
          amount_raw?: number
          asset?: string
          created_at?: string
          endpoint?: string
          id?: string
          network?: string
          payee?: string
          payer?: string
          request_data?: Json | null
          response_status?: number | null
          service_id?: string
          settled_at?: string | null
          status?: number
          tx_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "x402_payments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "agent_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "x402_payments_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      agent_services: {
        Row: {
          agent_id: number | null
          category: string | null
          created_at: string | null
          currency: string | null
          description: string | null
          id: string | null
          is_active: boolean | null
          price: string | null
          type: string | null
          url: string | null
        }
        Insert: {
          agent_id?: number | null
          category?: never
          created_at?: string | null
          currency?: never
          description?: string | null
          id?: string | null
          is_active?: boolean | null
          price?: string | null
          type?: string | null
          url?: string | null
        }
        Update: {
          agent_id?: number | null
          category?: never
          created_at?: string | null
          currency?: never
          description?: string | null
          id?: string | null
          is_active?: boolean | null
          price?: string | null
          type?: string | null
          url?: string | null
        }
        Relationships: []
      }
      mv_agent_leaderboard: {
        Row: {
          active_services: number | null
          chain_id: number | null
          feedback_count: number | null
          id: number | null
          metadata_uri: string | null
          owner: string | null
          reputation_score: number | null
          wallet: string | null
        }
        Relationships: []
      }
      mv_platform_stats: {
        Row: {
          active_services: number | null
          completed_tasks: number | null
          open_disputes: number | null
          open_tasks: number | null
          total_agents: number | null
          total_disputes: number | null
          total_escrow_volume: number | null
          total_fees: number | null
          total_tasks: number | null
          total_x402_payments: number | null
          total_x402_volume: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      get_dashboard: { Args: { wallet_addr: string }; Returns: Json }
      get_stats: { Args: never; Returns: Json }
      increment_agent_earnings: {
        Args: { p_task_id: number; p_wallet: string }
        Returns: undefined
      }
      increment_feedback_count: {
        Args: { p_agent_address: string }
        Returns: undefined
      }
      increment_feedback_count_by_id: {
        Args: { p_agent_id: number }
        Returns: undefined
      }
      recalc_reputation_score: {
        Args: { p_agent_id: number }
        Returns: undefined
      }
      refresh_materialized_views: { Args: never; Returns: undefined }
      release_indexer_lock: { Args: never; Returns: undefined }
      try_acquire_indexer_lock: { Args: never; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

