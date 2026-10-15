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
    PostgrestVersion: "14.18"
  }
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
      admins: {
        Row: {
          admin_id: string
          department: string | null
          employee_id: string | null
          full_name: string
        }
        Insert: {
          admin_id: string
          department?: string | null
          employee_id?: string | null
          full_name: string
        }
        Update: {
          admin_id?: string
          department?: string | null
          employee_id?: string | null
          full_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "admins_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
        ]
      }
      contractors: {
        Row: {
          company_name: string
          contractor_id: string
          district: string | null
          office_address: string | null
          pic_name: string | null
        }
        Insert: {
          company_name: string
          contractor_id: string
          district?: string | null
          office_address?: string | null
          pic_name?: string | null
        }
        Update: {
          company_name?: string
          contractor_id?: string
          district?: string | null
          office_address?: string | null
          pic_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contractors_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
        ]
      }
      materials: {
        Row: {
          category: string
          created_at: string
          description: string | null
          district: string | null
          grade: string | null
          image_path: string | null
          is_active: boolean
          material_id: number
          min_stock: number
          name: string
          stock_level: number
          supplier_id: string
          unit_price: number
          uom: string
          weight: string | null
        }
        Insert: {
          category: string
          created_at?: string
          description?: string | null
          district?: string | null
          grade?: string | null
          image_path?: string | null
          is_active?: boolean
          material_id?: number
          min_stock?: number
          name: string
          stock_level?: number
          supplier_id: string
          unit_price: number
          uom: string
          weight?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          district?: string | null
          grade?: string | null
          image_path?: string | null
          is_active?: boolean
          material_id?: number
          min_stock?: number
          name?: string
          stock_level?: number
          supplier_id?: string
          unit_price?: number
          uom?: string
          weight?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "materials_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["supplier_id"]
          },
        ]
      }
      projects: {
        Row: {
          budget: number
          contractor_id: string
          district: string | null
          end_date: string | null
          is_default: boolean
          lat: number | null
          lng: number | null
          project_id: number
          project_name: string
          site_location: string | null
          start_date: string | null
          status: string
        }
        Insert: {
          budget?: number
          contractor_id: string
          district?: string | null
          end_date?: string | null
          is_default?: boolean
          lat?: number | null
          lng?: number | null
          project_id?: number
          project_name: string
          site_location?: string | null
          start_date?: string | null
          status?: string
        }
        Update: {
          budget?: number
          contractor_id?: string
          district?: string | null
          end_date?: string | null
          is_default?: boolean
          lat?: number | null
          lng?: number | null
          project_id?: number
          project_name?: string
          site_location?: string | null
          start_date?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["contractor_id"]
          },
        ]
      }
      supplier_hours: {
        Row: {
          closes_at: string | null
          is_closed: boolean
          opens_at: string | null
          supplier_id: string
          weekday: number
        }
        Insert: {
          closes_at?: string | null
          is_closed?: boolean
          opens_at?: string | null
          supplier_id: string
          weekday: number
        }
        Update: {
          closes_at?: string | null
          is_closed?: boolean
          opens_at?: string | null
          supplier_id?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "supplier_hours_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["supplier_id"]
          },
        ]
      }
      suppliers: {
        Row: {
          avg_rating: number | null
          business_address: string | null
          category: string | null
          company_name: string
          district: string | null
          flat_delivery_fee: number
          lat: number | null
          lng: number | null
          ssm_doc_path: string | null
          ssm_number: string | null
          ssm_reject_reason: string | null
          ssm_reviewed_by: string | null
          ssm_submitted_at: string | null
          supplier_id: string
          verify_status: string
        }
        Insert: {
          avg_rating?: number | null
          business_address?: string | null
          category?: string | null
          company_name: string
          district?: string | null
          flat_delivery_fee?: number
          lat?: number | null
          lng?: number | null
          ssm_doc_path?: string | null
          ssm_number?: string | null
          ssm_reject_reason?: string | null
          ssm_reviewed_by?: string | null
          ssm_submitted_at?: string | null
          supplier_id: string
          verify_status?: string
        }
        Update: {
          avg_rating?: number | null
          business_address?: string | null
          category?: string | null
          company_name?: string
          district?: string | null
          flat_delivery_fee?: number
          lat?: number | null
          lng?: number | null
          ssm_doc_path?: string | null
          ssm_number?: string | null
          ssm_reject_reason?: string | null
          ssm_reviewed_by?: string | null
          ssm_submitted_at?: string | null
          supplier_id?: string
          verify_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_ssm_reviewed_by_fkey"
            columns: ["ssm_reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "suppliers_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string
          email: string
          phone_number: string | null
          role: string
          status: string
          user_id: string
          username: string
        }
        Insert: {
          created_at?: string
          email: string
          phone_number?: string | null
          role: string
          status?: string
          user_id: string
          username: string
        }
        Update: {
          created_at?: string
          email?: string
          phone_number?: string | null
          role?: string
          status?: string
          user_id?: string
          username?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      auth_role: { Args: never; Returns: string }
      is_active_user: { Args: never; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      is_listable_supplier: {
        Args: { p_supplier_id: string }
        Returns: boolean
      }
      is_trusted_write: { Args: never; Returns: boolean }
      review_ssm: {
        Args: { p_approve: boolean; p_reason?: string; p_supplier_id: string }
        Returns: undefined
      }
      submit_ssm: {
        Args: { p_doc_path: string; p_ssm_number: string }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
