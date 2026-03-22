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
          data: Json | null
          id: string
          log_index: number
          task_id: number | null
          timestamp: number
          tx_hash: string
          type: string
        }
        Insert: {
          actor: string
          block_number: number
          data?: Json | null
          id: string
          log_index: number
          task_id?: number | null
          timestamp: number
          tx_hash: string
          type: string
        }
        Update: {
          actor?: string
          block_number?: number
          data?: Json | null
          id?: string
          log_index?: number
          task_id?: number | null
          timestamp?: number
          tx_hash?: string
          type?: string
        }
        Relationships: []
      }
      agent_services: {
        Row: {
          agent_id: number
          category: string | null
          created_at: string | null
          currency: string | null
          description: string | null
          id: string
          is_active: boolean | null
          price: string | null
          type: string
          updated_at: string | null
          url: string
        }
        Insert: {
          agent_id: number
          category?: string | null
          created_at?: string | null
          currency?: string | null
          description?: string | null
          id: string
          is_active?: boolean | null
          price?: string | null
          type: string
          updated_at?: string | null
          url: string
        }
        Update: {
          agent_id?: number
          category?: string | null
          created_at?: string | null
          currency?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          price?: string | null
          type?: string
          updated_at?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_services_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agents: {
        Row: {
          feedback_count: number | null
          id: number
          log_index: number
          metadata_uri: string
          owner: string
          registered_at: number
          reputation_score: number | null
          total_tasks: number | null
          tx_hash: string
          wallet: string
        }
        Insert: {
          feedback_count?: number | null
          id: number
          log_index: number
          metadata_uri: string
          owner: string
          registered_at: number
          reputation_score?: number | null
          total_tasks?: number | null
          tx_hash: string
          wallet: string
        }
        Update: {
          feedback_count?: number | null
          id?: number
          log_index?: number
          metadata_uri?: string
          owner?: string
          registered_at?: number
          reputation_score?: number | null
          total_tasks?: number | null
          tx_hash?: string
          wallet?: string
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
      disputes: {
        Row: {
          created_at: number
          id: number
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
          depositor: string
          fee: number
          log_index: number
          status: number
          task_id: number
          token: string
          tx_hash: string
        }
        Insert: {
          amount: number
          depositor: string
          fee: number
          log_index: number
          status?: number
          task_id: number
          token: string
          tx_hash: string
        }
        Update: {
          amount?: number
          depositor?: string
          fee?: number
          log_index?: number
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
          from_address: string
          id: string
          log_index: number
          quality: number
          timeliness: number
          timestamp: number
          tx_hash: string
        }
        Insert: {
          accuracy: number
          agent: string
          from_address: string
          id: string
          log_index: number
          quality: number
          timeliness: number
          timestamp: number
          tx_hash: string
        }
        Update: {
          accuracy?: number
          agent?: string
          from_address?: string
          id?: string
          log_index?: number
          quality?: number
          timeliness?: number
          timestamp?: number
          tx_hash?: string
        }
        Relationships: []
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
          budget: number
          category: number
          completed_at: number | null
          created_at: number
          deadline: number
          deliverable_ipfs: string | null
          id: number
          log_index: number
          min_reputation: number
          payment_token: string
          poster: string
          review_deadline: number | null
          revision_count: number | null
          spec_ipfs: string
          status: number
          tx_hash: string
        }
        Insert: {
          accepted_bidder?: string | null
          budget: number
          category: number
          completed_at?: number | null
          created_at: number
          deadline: number
          deliverable_ipfs?: string | null
          id: number
          log_index: number
          min_reputation: number
          payment_token: string
          poster: string
          review_deadline?: number | null
          revision_count?: number | null
          spec_ipfs: string
          status?: number
          tx_hash: string
        }
        Update: {
          accepted_bidder?: string | null
          budget?: number
          category?: number
          completed_at?: number | null
          created_at?: number
          deadline?: number
          deliverable_ipfs?: string | null
          id?: number
          log_index?: number
          min_reputation?: number
          payment_token?: string
          poster?: string
          review_deadline?: number | null
          revision_count?: number | null
          spec_ipfs?: string
          status?: number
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_dashboard: { Args: { wallet_addr: string }; Returns: Json }
      get_stats: { Args: never; Returns: Json }
      increment_feedback_count: {
        Args: { p_agent_id: number }
        Returns: undefined
      }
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

