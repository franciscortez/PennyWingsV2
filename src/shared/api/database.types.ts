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
      account_memberships: {
        Row: {
          id: string
          invited_by: string
          is_hidden: boolean
          joined_at: string
          resource_id: string
          resource_type: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          invited_by: string
          is_hidden?: boolean
          joined_at?: string
          resource_id: string
          resource_type: string
          role?: string
          user_id: string
        }
        Update: {
          id?: string
          invited_by?: string
          is_hidden?: boolean
          joined_at?: string
          resource_id?: string
          resource_type?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      bank_cards: {
        Row: {
          balance: number
          card_name: string
          card_type: string
          color: string | null
          created_at: string
          id: string
          is_active: boolean
          is_hidden: boolean
          last_four: string | null
          status: string
          text_color: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          balance?: number
          card_name: string
          card_type: string
          color?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_hidden?: boolean
          last_four?: string | null
          status?: string
          text_color?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          card_name?: string
          card_type?: string
          color?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_hidden?: boolean
          last_four?: string | null
          status?: string
          text_color?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      budgets: {
        Row: {
          category_id: string
          created_at: string
          id: string
          last_alert_percent: number
          limit_amount: number
          period: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          id?: string
          last_alert_percent?: number
          limit_amount: number
          period?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          id?: string
          last_alert_percent?: number
          limit_amount?: number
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
          color: string | null
          created_at: string
          icon: string | null
          id: string
          is_default: boolean
          name: string
          type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          is_default?: boolean
          name: string
          type: string
          user_id?: string | null
        }
        Update: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          is_default?: boolean
          name?: string
          type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      debt_charges: {
        Row: {
          amount: number
          charge_date: string
          created_at: string
          debt_id: string
          id: string
          note: string | null
          status: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          charge_date?: string
          created_at?: string
          debt_id: string
          id?: string
          note?: string | null
          status?: string
          user_id: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Update: {
          amount?: number
          charge_date?: string
          created_at?: string
          debt_id?: string
          id?: string
          note?: string | null
          status?: string
          user_id?: string
          void_reason?: string | null
          voided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "debt_charges_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "debts"
            referencedColumns: ["id"]
          },
        ]
      }
      debt_payments: {
        Row: {
          amount: number
          card_id: string | null
          created_at: string
          debt_id: string
          id: string
          note: string | null
          payment_date: string
          payment_method: string
          reversal_reason: string | null
          reversed_at: string | null
          status: string
          user_id: string
          wallet_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          card_id?: string | null
          created_at?: string
          debt_id: string
          id?: string
          note?: string | null
          payment_date?: string
          payment_method: string
          reversal_reason?: string | null
          reversed_at?: string | null
          status?: string
          user_id: string
          wallet_id?: string | null
        }
        Update: {
          amount?: number
          card_id?: string | null
          created_at?: string
          debt_id?: string
          id?: string
          note?: string | null
          payment_date?: string
          payment_method?: string
          reversal_reason?: string | null
          reversed_at?: string | null
          status?: string
          user_id?: string
          wallet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "debt_payments_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "bank_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debt_payments_debt_id_fkey"
            columns: ["debt_id"]
            isOneToOne: false
            referencedRelation: "debts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "debt_payments_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "e_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      debts: {
        Row: {
          created_at: string
          debt_type: string
          due_date: string | null
          id: string
          note: string | null
          original_amount: number
          outstanding_amount: number
          paid_at: string | null
          provider_name: string
          removed_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          debt_type: string
          due_date?: string | null
          id?: string
          note?: string | null
          original_amount: number
          outstanding_amount: number
          paid_at?: string | null
          provider_name: string
          removed_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          debt_type?: string
          due_date?: string | null
          id?: string
          note?: string | null
          original_amount?: number
          outstanding_amount?: number
          paid_at?: string | null
          provider_name?: string
          removed_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      e_wallets: {
        Row: {
          account_identifier: string | null
          balance: number
          color: string | null
          created_at: string
          id: string
          is_active: boolean
          is_hidden: boolean
          status: string
          text_color: string | null
          updated_at: string
          user_id: string
          wallet_name: string
          wallet_type: string
        }
        ComputedFields: never
        Insert: {
          account_identifier?: string | null
          balance?: number
          color?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_hidden?: boolean
          status?: string
          text_color?: string | null
          updated_at?: string
          user_id: string
          wallet_name: string
          wallet_type: string
        }
        Update: {
          account_identifier?: string | null
          balance?: number
          color?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_hidden?: boolean
          status?: string
          text_color?: string | null
          updated_at?: string
          user_id?: string
          wallet_name?: string
          wallet_type?: string
        }
        Relationships: []
      }
      goals: {
        Row: {
          created_at: string
          current_amount: number
          id: string
          last_alert_percent: number
          linked_card_id: string | null
          linked_wallet_id: string | null
          name: string
          target_amount: number
          target_date: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_amount?: number
          id?: string
          last_alert_percent?: number
          linked_card_id?: string | null
          linked_wallet_id?: string | null
          name: string
          target_amount: number
          target_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_amount?: number
          id?: string
          last_alert_percent?: number
          linked_card_id?: string | null
          linked_wallet_id?: string | null
          name?: string
          target_amount?: number
          target_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_linked_card_id_fkey"
            columns: ["linked_card_id"]
            isOneToOne: false
            referencedRelation: "bank_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goals_linked_wallet_id_fkey"
            columns: ["linked_wallet_id"]
            isOneToOne: false
            referencedRelation: "e_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
      joint_account_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          owner_id: string
          resource_id: string
          resource_type: string
          revoked_at: string | null
          role: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          owner_id: string
          resource_id: string
          resource_type: string
          revoked_at?: string | null
          role?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          owner_id?: string
          resource_id?: string
          resource_type?: string
          revoked_at?: string | null
          role?: string
        }
        Relationships: []
      }
      monthly_reports: {
        Row: {
          account_snapshot: NonNullable<Json>
          category_breakdown: NonNullable<Json>
          created_at: string
          expense_total: number
          generated_at: string
          id: string
          income_total: number
          net_cashflow: number
          report_month: string
          transaction_count: number
          transfer_total: number
          updated_at: string
          user_id: string
          withdrawal_total: number
        }
        ComputedFields: never
        Insert: {
          account_snapshot?: NonNullable<Json>
          category_breakdown?: NonNullable<Json>
          created_at?: string
          expense_total?: number
          generated_at?: string
          id?: string
          income_total?: number
          net_cashflow?: number
          report_month: string
          transaction_count?: number
          transfer_total?: number
          updated_at?: string
          user_id: string
          withdrawal_total?: number
        }
        Update: {
          account_snapshot?: NonNullable<Json>
          category_breakdown?: NonNullable<Json>
          created_at?: string
          expense_total?: number
          generated_at?: string
          id?: string
          income_total?: number
          net_cashflow?: number
          report_month?: string
          transaction_count?: number
          transfer_total?: number
          updated_at?: string
          user_id?: string
          withdrawal_total?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          card_id: string | null
          category_id: string | null
          created_at: string
          created_by: string | null
          debt_payment_id: string | null
          description: string | null
          fee_amount: number
          id: string
          payment_method: string
          receipt_url: string | null
          to_card_id: string | null
          to_wallet_id: string | null
          transaction_date: string
          type: string
          updated_at: string
          user_id: string
          wallet_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          card_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          debt_payment_id?: string | null
          description?: string | null
          fee_amount?: number
          id?: string
          payment_method: string
          receipt_url?: string | null
          to_card_id?: string | null
          to_wallet_id?: string | null
          transaction_date?: string
          type: string
          updated_at?: string
          user_id: string
          wallet_id?: string | null
        }
        Update: {
          amount?: number
          card_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          debt_payment_id?: string | null
          description?: string | null
          fee_amount?: number
          id?: string
          payment_method?: string
          receipt_url?: string | null
          to_card_id?: string | null
          to_wallet_id?: string | null
          transaction_date?: string
          type?: string
          updated_at?: string
          user_id?: string
          wallet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "bank_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_debt_payment_id_fkey"
            columns: ["debt_payment_id"]
            isOneToOne: false
            referencedRelation: "debt_payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_to_card_id_fkey"
            columns: ["to_card_id"]
            isOneToOne: false
            referencedRelation: "bank_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_to_wallet_id_fkey"
            columns: ["to_wallet_id"]
            isOneToOne: false
            referencedRelation: "e_wallets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_wallet_id_fkey"
            columns: ["wallet_id"]
            isOneToOne: false
            referencedRelation: "e_wallets"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_joint_account_invite: {
        Args: { p_code: string }
        Returns: undefined
      }
      add_debt_charge_checked: {
        Args: {
          p_amount: number
          p_charge_date?: string
          p_debt_id: string
          p_note?: string
        }
        Returns: Json
      }
      archive_debt_checked: { Args: { p_id: string }; Returns: undefined }
      can_transact_account: {
        Args: { p_resource_id: string; p_resource_type: string }
        Returns: boolean
      }
      can_view_account: {
        Args: { p_resource_id: string; p_resource_type: string }
        Returns: boolean
      }
      create_debt_checked: {
        Args: {
          p_debt_type: string
          p_due_date?: string
          p_note?: string
          p_original_amount: number
          p_provider_name: string
        }
        Returns: Json
      }
      delete_transaction: { Args: { p_id: string }; Returns: undefined }
      delete_user_data_checked: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_account_owner: {
        Args: { p_resource_id: string; p_resource_type: string }
        Returns: string
      }
      map_share_user_id: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      pay_debt_checked: {
        Args: {
          p_amount: number
          p_card_id?: string
          p_debt_id: string
          p_note?: string
          p_payment_date?: string
          p_payment_method: string
          p_wallet_id?: string
        }
        Returns: Json
      }
      process_transaction:
        | {
            Args: {
              p_amount: number
              p_card_id?: string
              p_category_id: string
              p_description: string
              p_payment_method: string
              p_to_card_id?: string
              p_to_wallet_id?: string
              p_transaction_date: string
              p_type: string
              p_user_id?: string
              p_wallet_id?: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_amount: number
              p_card_id?: string
              p_category_id: string
              p_description: string
              p_fee_amount?: number
              p_payment_method: string
              p_to_card_id?: string
              p_to_wallet_id?: string
              p_transaction_date: string
              p_type: string
              p_user_id?: string
              p_wallet_id?: string
            }
            Returns: Json
          }
      process_transaction_checked:
        | {
            Args: {
              p_amount: number
              p_card_id: string
              p_category_id: string
              p_description: string
              p_payment_method: string
              p_to_card_id: string
              p_to_wallet_id: string
              p_transaction_date: string
              p_type: string
              p_wallet_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              p_amount: number
              p_card_id: string
              p_category_id: string
              p_description: string
              p_fee_amount?: number
              p_payment_method: string
              p_to_card_id: string
              p_to_wallet_id: string
              p_transaction_date: string
              p_type: string
              p_wallet_id: string
            }
            Returns: undefined
          }
      remove_debt_checked: { Args: { p_id: string }; Returns: undefined }
      reverse_debt_payment_checked: {
        Args: { p_payment_id: string; p_reason?: string }
        Returns: undefined
      }
      revoke_joint_account_invite: {
        Args: { p_invite_id: string }
        Returns: undefined
      }
      save_monthly_report: {
        Args: { p_report_month?: string }
        Returns: {
          account_snapshot: NonNullable<Json>
          category_breakdown: NonNullable<Json>
          created_at: string
          expense_total: number
          generated_at: string
          id: string
          income_total: number
          net_cashflow: number
          report_month: string
          transaction_count: number
          transfer_total: number
          updated_at: string
          user_id: string
          withdrawal_total: number
        }
        SetofOptions: {
          from: "*"
          to: "monthly_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_account_membership_hidden: {
        Args: { p_hidden: boolean; p_membership_id: string }
        Returns: undefined
      }
      sync_monthly_reports: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      unarchive_debt_checked: { Args: { p_id: string }; Returns: undefined }
      update_account_member_role: {
        Args: { p_membership_id: string; p_role: string }
        Returns: undefined
      }
      update_card_balance: {
        Args: { p_delta: number; p_id: string }
        Returns: undefined
      }
      update_debt_checked: {
        Args: {
          p_debt_type: string
          p_due_date?: string
          p_id: string
          p_note?: string
          p_provider_name: string
        }
        Returns: undefined
      }
      update_transaction: {
        Args: {
          p_amount: number
          p_card_id?: string
          p_category_id: string
          p_description: string
          p_id: string
          p_payment_method: string
          p_to_card_id?: string
          p_to_wallet_id?: string
          p_transaction_date: string
          p_type: string
          p_wallet_id?: string
        }
        Returns: undefined
      }
      update_transaction_checked:
        | {
            Args: {
              p_amount: number
              p_card_id: string
              p_category_id: string
              p_description: string
              p_id: string
              p_payment_method: string
              p_to_card_id: string
              p_to_wallet_id: string
              p_transaction_date: string
              p_type: string
              p_wallet_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              p_amount: number
              p_card_id: string
              p_category_id: string
              p_description: string
              p_fee_amount?: number
              p_id: string
              p_payment_method: string
              p_to_card_id: string
              p_to_wallet_id: string
              p_transaction_date: string
              p_type: string
              p_wallet_id: string
            }
            Returns: undefined
          }
      update_transaction_legacy: {
        Args: {
          p_amount: number
          p_card_id?: string
          p_category_id: string
          p_description: string
          p_id: string
          p_payment_method: string
          p_to_card_id?: string
          p_to_wallet_id?: string
          p_transaction_date: string
          p_type: string
          p_wallet_id?: string
        }
        Returns: undefined
      }
      update_wallet_balance: {
        Args: { p_delta: number; p_id: string }
        Returns: undefined
      }
      void_debt_charge_checked: {
        Args: { p_charge_id: string; p_reason?: string }
        Returns: undefined
      }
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
    Enums: {},
  },
} as const
