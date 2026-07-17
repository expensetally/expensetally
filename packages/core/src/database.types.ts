// GENERATED from the live Supabase schema via MCP — do not hand-edit. Regenerate after every migration.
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
      bank_connection_events: {
        Row: {
          connection_id: string
          created_at: string
          detail: Json
          event: string
          id: string
          user_id: string
        }
        Insert: {
          connection_id: string
          created_at?: string
          detail?: Json
          event: string
          id?: string
          user_id: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          detail?: Json
          event?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_connection_events_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "bank_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_connections: {
        Row: {
          created_at: string
          id: string
          institution_id: string | null
          institution_name: string | null
          last_synced_at: string | null
          provider: string
          provider_item_id: string
          removal_reason: string | null
          removed_at: string | null
          status: string
          updated_at: string
          user_id: string
          vault_secret_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          institution_id?: string | null
          institution_name?: string | null
          last_synced_at?: string | null
          provider: string
          provider_item_id: string
          removal_reason?: string | null
          removed_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
          vault_secret_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          institution_id?: string | null
          institution_name?: string | null
          last_synced_at?: string | null
          provider?: string
          provider_item_id?: string
          removal_reason?: string | null
          removed_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          vault_secret_id?: string | null
        }
        Relationships: []
      }
      budgets: {
        Row: {
          alert_threshold_pct: number
          amount_minor: number
          category_id: string | null
          created_at: string
          currency: string
          id: string
          period: string
          updated_at: string
          user_id: string
        }
        Insert: {
          alert_threshold_pct?: number
          amount_minor: number
          category_id?: string | null
          created_at?: string
          currency: string
          id?: string
          period?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          alert_threshold_pct?: number
          amount_minor?: number
          category_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          period?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          name: string
          qbo_account_ref: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name: string
          qbo_account_ref?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          name?: string
          qbo_account_ref?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount_minor: number
          billable: boolean
          category_id: string | null
          created_at: string
          currency: string
          id: string
          match_confidence: number | null
          matched_at: string | null
          merchant: string
          needs_review: boolean
          notes: string | null
          origin: string
          receipt_id: string | null
          reimbursable: boolean
          spent_on: string
          tags: string[]
          tax_minor: number | null
          transaction_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_minor: number
          billable?: boolean
          category_id?: string | null
          created_at?: string
          currency: string
          id?: string
          match_confidence?: number | null
          matched_at?: string | null
          merchant?: string
          needs_review?: boolean
          notes?: string | null
          origin: string
          receipt_id?: string | null
          reimbursable?: boolean
          spent_on: string
          tags?: string[]
          tax_minor?: number | null
          transaction_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_minor?: number
          billable?: boolean
          category_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          match_confidence?: number | null
          matched_at?: string | null
          merchant?: string
          needs_review?: boolean
          notes?: string | null
          origin?: string
          receipt_id?: string | null
          reimbursable?: boolean
          spent_on?: string
          tags?: string[]
          tax_minor?: number | null
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_receipt_id_fkey"
            columns: ["receipt_id"]
            isOneToOne: false
            referencedRelation: "receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "expenses_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      inbound_emails: {
        Row: {
          alias: string
          created_at: string
          failure_reason: string | null
          from_address: string
          id: string
          raw_ref: string
          receipt_ids: string[]
          status: string
          subject: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          alias: string
          created_at?: string
          failure_reason?: string | null
          from_address: string
          id?: string
          raw_ref: string
          receipt_ids?: string[]
          status: string
          subject?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          alias?: string
          created_at?: string
          failure_reason?: string | null
          from_address?: string
          id?: string
          raw_ref?: string
          receipt_ids?: string[]
          status?: string
          subject?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      match_proposals: {
        Row: {
          auto: boolean
          created_at: string
          duplicate_expense_id: string | null
          expense_id: string
          id: string
          kind: string
          resolved_at: string | null
          score: number
          status: string
          transaction_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          auto?: boolean
          created_at?: string
          duplicate_expense_id?: string | null
          expense_id: string
          id?: string
          kind?: string
          resolved_at?: string | null
          score: number
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          auto?: boolean
          created_at?: string
          duplicate_expense_id?: string | null
          expense_id?: string
          id?: string
          kind?: string
          resolved_at?: string | null
          score?: number
          status?: string
          transaction_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_proposals_duplicate_expense_id_fkey"
            columns: ["duplicate_expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_proposals_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_proposals_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      merchant_rules: {
        Row: {
          category_id: string
          created_at: string
          id: string
          last_applied_at: string | null
          merchant_normalized: string
          times_applied: number
          updated_at: string
          user_id: string
        }
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          last_applied_at?: string | null
          merchant_normalized: string
          times_applied?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          last_applied_at?: string | null
          merchant_normalized?: string
          times_applied?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "merchant_rules_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      receipts: {
        Row: {
          captured_at: string
          channel: string
          created_at: string
          extracted: Json | null
          extraction_provider: string | null
          extraction_status: string
          id: string
          inbound_email_id: string | null
          raw_extraction: Json | null
          storage_path: string
          updated_at: string
          user_id: string
        }
        Insert: {
          captured_at?: string
          channel: string
          created_at?: string
          extracted?: Json | null
          extraction_provider?: string | null
          extraction_status?: string
          id?: string
          inbound_email_id?: string | null
          raw_extraction?: Json | null
          storage_path: string
          updated_at?: string
          user_id: string
        }
        Update: {
          captured_at?: string
          channel?: string
          created_at?: string
          extracted?: Json | null
          extraction_provider?: string | null
          extraction_status?: string
          id?: string
          inbound_email_id?: string | null
          raw_extraction?: Json | null
          storage_path?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipts_inbound_email_id_fkey"
            columns: ["inbound_email_id"]
            isOneToOne: false
            referencedRelation: "inbound_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      report_expenses: {
        Row: {
          created_at: string
          expense_id: string
          report_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          expense_id: string
          report_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          expense_id?: string
          report_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_expenses_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "report_expenses_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "reports"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          date_from: string
          date_to: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          date_from: string
          date_to: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          date_from?: string
          date_to?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      sender_addresses: {
        Row: {
          created_at: string
          email: string
          id: string
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      sync_records: {
        Row: {
          attempts: number
          connector: string
          created_at: string
          expense_id: string
          external_id: string | null
          id: string
          last_error: string | null
          status: string
          synced_at: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          attempts?: number
          connector?: string
          created_at?: string
          expense_id: string
          external_id?: string | null
          id?: string
          last_error?: string | null
          status?: string
          synced_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          attempts?: number
          connector?: string
          created_at?: string
          expense_id?: string
          external_id?: string | null
          id?: string
          last_error?: string | null
          status?: string
          synced_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sync_records_expense_id_fkey"
            columns: ["expense_id"]
            isOneToOne: false
            referencedRelation: "expenses"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount_minor: number
          bank_connection_id: string
          created_at: string
          currency: string
          description: string | null
          id: string
          merchant_name: string | null
          pending: boolean
          posted_on: string
          provider_transaction_id: string
          raw: Json | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_minor: number
          bank_connection_id: string
          created_at?: string
          currency: string
          description?: string | null
          id?: string
          merchant_name?: string | null
          pending?: boolean
          posted_on: string
          provider_transaction_id: string
          raw?: Json | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_minor?: number
          bank_connection_id?: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          merchant_name?: string | null
          pending?: boolean
          posted_on?: string
          provider_transaction_id?: string
          raw?: Json | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_bank_connection_id_fkey"
            columns: ["bank_connection_id"]
            isOneToOne: false
            referencedRelation: "bank_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string
          email: string
          home_currency: string
          id: string
          inbound_alias: string
          plan: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          home_currency?: string
          id: string
          inbound_alias: string
          plan?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          home_currency?: string
          id?: string
          inbound_alias?: string
          plan?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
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
  public: {
    Enums: {},
  },
} as const
