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
        ComputedFields: never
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
        ComputedFields: never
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
      conversations: {
        Row: {
          contractor_id: string
          conversation_id: number
          created_at: string
          last_message_at: string | null
          supplier_id: string
        }
        ComputedFields: never
        Insert: {
          contractor_id: string
          conversation_id?: number
          created_at?: string
          last_message_at?: string | null
          supplier_id: string
        }
        Update: {
          contractor_id?: string
          conversation_id?: number
          created_at?: string
          last_message_at?: string | null
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "conversations_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_directory"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "conversations_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["supplier_id"]
          },
        ]
      }
      dashboard_layouts: {
        Row: {
          layout: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          layout: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          layout?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dashboard_layouts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
        ]
      }
      material_reviews: {
        Row: {
          comment: string | null
          contractor_id: string
          created_at: string
          material_id: number
          order_id: number
          review_id: number
          score: number
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          contractor_id: string
          created_at?: string
          material_id: number
          order_id: number
          review_id?: number
          score: number
        }
        Update: {
          comment?: string | null
          contractor_id?: string
          created_at?: string
          material_id?: number
          order_id?: number
          review_id?: number
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "material_reviews_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "material_reviews_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_rating_summary"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "material_reviews_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "material_reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["order_id"]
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
          unit_price: number | null
          uom: string
          weight: string | null
        }
        ComputedFields: never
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
          unit_price?: number | null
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
          unit_price?: number | null
          uom?: string
          weight?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "materials_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_directory"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "materials_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["supplier_id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_path: string | null
          body: string | null
          conversation_id: number
          created_at: string
          kind: string
          message_id: number
          order_id: number | null
          quote_id: number | null
          read_at: string | null
          sender_id: string | null
        }
        ComputedFields: never
        Insert: {
          attachment_path?: string | null
          body?: string | null
          conversation_id: number
          created_at?: string
          kind: string
          message_id?: number
          order_id?: number | null
          quote_id?: number | null
          read_at?: string | null
          sender_id?: string | null
        }
        Update: {
          attachment_path?: string | null
          body?: string | null
          conversation_id?: number
          created_at?: string
          kind?: string
          message_id?: number
          order_id?: number | null
          quote_id?: number | null
          read_at?: string | null
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["conversation_id"]
          },
          {
            foreignKeyName: "messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "messages_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["quote_id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          link: string | null
          notification_id: number
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          link?: string | null
          notification_id?: number
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          link?: string | null
          notification_id?: number
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
        ]
      }
      order_items: {
        Row: {
          material_id: number | null
          material_name: string
          order_id: number
          order_item_id: number
          price_at_purchase: number
          quantity: number
          subtotal: number | null
          uom: string
        }
        ComputedFields: never
        Insert: {
          material_id?: number | null
          material_name: string
          order_id: number
          order_item_id?: number
          price_at_purchase: number
          quantity: number
          subtotal?: never
          uom: string
        }
        Update: {
          material_id?: number | null
          material_name?: string
          order_id?: number
          order_item_id?: number
          price_at_purchase?: number
          quantity?: number
          subtotal?: never
          uom?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "material_rating_summary"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "order_items_material_id_fkey"
            columns: ["material_id"]
            isOneToOne: false
            referencedRelation: "materials"
            referencedColumns: ["material_id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      order_status_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          history_id: number
          order_id: number
          status: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          history_id?: number
          order_id: number
          status: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          history_id?: number
          order_id?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_status_history_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "order_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["order_id"]
          },
        ]
      }
      orders: {
        Row: {
          cancel_reason: string | null
          contractor_company: string
          contractor_id: string
          contractor_phone: string | null
          delivery_address: string
          delivery_date: string | null
          delivery_fee: number
          driver_name: string | null
          driver_phone: string | null
          due_date: string | null
          eta: string | null
          fulfilment: string
          invoice_number: string | null
          milestone_id: number | null
          order_date: string
          order_id: number
          order_status: string
          payment_method: string
          payment_status: string
          po_number: string
          procurement_id: number | null
          project_id: number
          project_name: string
          quote_id: number | null
          supplier_company: string
          supplier_id: string
          supplier_phone: string | null
          supplier_ssm_number: string | null
          total_amount: number
          vehicle_no: string | null
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          contractor_company: string
          contractor_id: string
          contractor_phone?: string | null
          delivery_address: string
          delivery_date?: string | null
          delivery_fee?: number
          driver_name?: string | null
          driver_phone?: string | null
          due_date?: string | null
          eta?: string | null
          fulfilment?: string
          invoice_number?: string | null
          milestone_id?: number | null
          order_date?: string
          order_id?: number
          order_status?: string
          payment_method: string
          payment_status?: string
          po_number: string
          procurement_id?: number | null
          project_id: number
          project_name: string
          quote_id?: number | null
          supplier_company: string
          supplier_id: string
          supplier_phone?: string | null
          supplier_ssm_number?: string | null
          total_amount?: number
          vehicle_no?: string | null
        }
        Update: {
          cancel_reason?: string | null
          contractor_company?: string
          contractor_id?: string
          contractor_phone?: string | null
          delivery_address?: string
          delivery_date?: string | null
          delivery_fee?: number
          driver_name?: string | null
          driver_phone?: string | null
          due_date?: string | null
          eta?: string | null
          fulfilment?: string
          invoice_number?: string | null
          milestone_id?: number | null
          order_date?: string
          order_id?: number
          order_status?: string
          payment_method?: string
          payment_status?: string
          po_number?: string
          procurement_id?: number | null
          project_id?: number
          project_name?: string
          quote_id?: number | null
          supplier_company?: string
          supplier_id?: string
          supplier_phone?: string | null
          supplier_ssm_number?: string | null
          total_amount?: number
          vehicle_no?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "orders_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "project_milestones"
            referencedColumns: ["milestone_id"]
          },
          {
            foreignKeyName: "orders_procurement_id_fkey"
            columns: ["procurement_id"]
            isOneToOne: false
            referencedRelation: "procurements"
            referencedColumns: ["procurement_id"]
          },
          {
            foreignKeyName: "orders_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "orders_quote_fk"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["quote_id"]
          },
          {
            foreignKeyName: "orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_directory"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "orders_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["supplier_id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          method: string
          order_id: number
          payment_id: number
          reject_reason: string | null
          slip_path: string | null
          status: string
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          method: string
          order_id: number
          payment_id?: number
          reject_reason?: string | null
          slip_path?: string | null
          status: string
          verified_by?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          method?: string
          order_id?: number
          payment_id?: number
          reject_reason?: string | null
          slip_path?: string | null
          status?: string
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "payments_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
        ]
      }
      procurements: {
        Row: {
          contractor_id: string
          created_at: string
          delivery_address: string
          payment_method: string
          procurement_id: number
          project_id: number
        }
        ComputedFields: never
        Insert: {
          contractor_id: string
          created_at?: string
          delivery_address: string
          payment_method: string
          procurement_id?: number
          project_id: number
        }
        Update: {
          contractor_id?: string
          created_at?: string
          delivery_address?: string
          payment_method?: string
          procurement_id?: number
          project_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "procurements_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "procurements_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["project_id"]
          },
        ]
      }
      project_milestones: {
        Row: {
          created_at: string
          done_at: string | null
          due_date: string | null
          milestone_id: number
          name: string
          project_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          milestone_id?: number
          name: string
          project_id: number
        }
        Update: {
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          milestone_id?: number
          name?: string
          project_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "project_milestones_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["project_id"]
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
        ComputedFields: never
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
      quote_revisions: {
        Row: {
          created_at: string
          delivery_fee: number | null
          items: NonNullable<Json>
          lead_time_days: number | null
          note: string | null
          proposed_by: string | null
          quote_id: number
          revision_id: number
          round: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_fee?: number | null
          items: NonNullable<Json>
          lead_time_days?: number | null
          note?: string | null
          proposed_by?: string | null
          quote_id: number
          revision_id?: number
          round: number
        }
        Update: {
          created_at?: string
          delivery_fee?: number | null
          items?: NonNullable<Json>
          lead_time_days?: number | null
          note?: string | null
          proposed_by?: string | null
          quote_id?: number
          revision_id?: number
          round?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_revisions_proposed_by_fkey"
            columns: ["proposed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "quote_revisions_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["quote_id"]
          },
        ]
      }
      quotes: {
        Row: {
          contractor_id: string
          conversation_id: number
          created_at: string
          delivery_address: string
          milestone_id: number | null
          needed_by: string | null
          order_id: number | null
          payment_method: string
          project_id: number
          quote_id: number
          status: string
          supplier_id: string
          valid_until: string | null
          quote_is_expired: boolean | null
        }
        ComputedFields: "quote_is_expired"
        Insert: {
          contractor_id: string
          conversation_id: number
          created_at?: string
          delivery_address: string
          milestone_id?: number | null
          needed_by?: string | null
          order_id?: number | null
          payment_method: string
          project_id: number
          quote_id?: number
          status?: string
          supplier_id: string
          valid_until?: string | null
        }
        Update: {
          contractor_id?: string
          conversation_id?: number
          created_at?: string
          delivery_address?: string
          milestone_id?: number | null
          needed_by?: string | null
          order_id?: number | null
          payment_method?: string
          project_id?: number
          quote_id?: number
          status?: string
          supplier_id?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "quotes_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["conversation_id"]
          },
          {
            foreignKeyName: "quotes_milestone_id_fkey"
            columns: ["milestone_id"]
            isOneToOne: false
            referencedRelation: "project_milestones"
            referencedColumns: ["milestone_id"]
          },
          {
            foreignKeyName: "quotes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "quotes_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["project_id"]
          },
          {
            foreignKeyName: "quotes_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_directory"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "quotes_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["supplier_id"]
          },
        ]
      }
      ratings: {
        Row: {
          comment: string | null
          contractor_id: string
          created_at: string
          order_id: number
          rating_id: number
          score: number
          supplier_id: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          contractor_id: string
          created_at?: string
          order_id: number
          rating_id?: number
          score: number
          supplier_id: string
        }
        Update: {
          comment?: string | null
          contractor_id?: string
          created_at?: string
          order_id?: number
          rating_id?: number
          score?: number
          supplier_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ratings_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "ratings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "ratings_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_directory"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "ratings_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["supplier_id"]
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
        ComputedFields: never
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
            referencedRelation: "supplier_directory"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "supplier_hours_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["supplier_id"]
          },
        ]
      }
      supplier_links: {
        Row: {
          contractor_id: string
          created_at: string
          invited_email: string
          link_id: number
          responded_at: string | null
          status: string
          supplier_id: string | null
          notify_link_request: undefined | null
        }
        ComputedFields: "notify_link_request"
        Insert: {
          contractor_id: string
          created_at?: string
          invited_email: string
          link_id?: number
          responded_at?: string | null
          status?: string
          supplier_id?: string | null
        }
        Update: {
          contractor_id?: string
          created_at?: string
          invited_email?: string
          link_id?: number
          responded_at?: string | null
          status?: string
          supplier_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "supplier_links_contractor_id_fkey"
            columns: ["contractor_id"]
            isOneToOne: false
            referencedRelation: "contractors"
            referencedColumns: ["contractor_id"]
          },
          {
            foreignKeyName: "supplier_links_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "supplier_directory"
            referencedColumns: ["supplier_id"]
          },
          {
            foreignKeyName: "supplier_links_supplier_id_fkey"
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
          delivery_fee_min: number
          delivery_fee_per_km: number
          delivery_fee_type: string
          district: string | null
          flat_delivery_fee: number
          fulfilment_options: string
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
        ComputedFields: never
        Insert: {
          avg_rating?: number | null
          business_address?: string | null
          category?: string | null
          company_name: string
          delivery_fee_min?: number
          delivery_fee_per_km?: number
          delivery_fee_type?: string
          district?: string | null
          flat_delivery_fee?: number
          fulfilment_options?: string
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
          delivery_fee_min?: number
          delivery_fee_per_km?: number
          delivery_fee_type?: string
          district?: string | null
          flat_delivery_fee?: number
          fulfilment_options?: string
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
          avatar_path: string | null
          created_at: string
          email: string
          phone_number: string | null
          role: string
          status: string
          user_id: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          email: string
          phone_number?: string | null
          role: string
          status?: string
          user_id: string
          username: string
        }
        Update: {
          avatar_path?: string | null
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
      material_rating_summary: {
        Row: {
          avg_score: number | null
          material_id: number | null
          review_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      supplier_directory: {
        Row: {
          avg_rating: number | null
          category: string | null
          company_name: string | null
          delivery_fee_min: number | null
          delivery_fee_per_km: number | null
          delivery_fee_type: string | null
          district: string | null
          flat_delivery_fee: number | null
          fulfilment_options: string | null
          lat: number | null
          lng: number | null
          phone_number: string | null
          rating_count: number | null
          ssm_number: string | null
          ssm_verified: boolean | null
          supplier_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "suppliers_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["user_id"]
          },
        ]
      }
    }
    Functions: {
      accept_order: { Args: { p_order_id: number }; Returns: undefined }
      accept_quote: { Args: { p_quote_id: number }; Returns: number }
      auth_role: { Args: Record<PropertyKey, never>; Returns: string }
      avg_hours_to: {
        Args: { p_order_ids: number[]; p_status: string }
        Returns: number
      }
      can_see_order: { Args: { p_order_id: number }; Returns: boolean }
      cancel_order: {
        Args: { p_order_id: number; p_reason?: string }
        Returns: undefined
      }
      confirm_delivery: { Args: { p_order_id: number }; Returns: undefined }
      create_order_from_lines: {
        Args: {
          p_address: string
          p_contractor: string
          p_delivery_fee: number
          p_lines: Json
          p_method: string
          p_po: string
          p_procurement: number
          p_project: number
          p_quote: number
          p_supplier: string
        }
        Returns: number
      }
      decline_quote: {
        Args: { p_quote_id: number; p_reason?: string }
        Returns: undefined
      }
      delivery_fee_for: {
        Args: { p_project: number; p_supplier: string }
        Returns: number
      }
      distance_km: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      ensure_conversation: {
        Args: { p_contractor: string; p_supplier: string }
        Returns: number
      }
      in_range: {
        Args: { p_from: string; p_to: string; p_ts: string }
        Returns: boolean
      }
      invite_supplier: { Args: { p_email: string }; Returns: number }
      is_active_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_conversation_party: {
        Args: { p_conversation_id: number }
        Returns: boolean
      }
      is_listable_supplier: {
        Args: { p_supplier_id: string }
        Returns: boolean
      }
      is_seeding: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_trusted_write: { Args: Record<PropertyKey, never>; Returns: boolean }
      list_conversations: {
        Args: Record<PropertyKey, never>
        Returns: {
          contractor_company: string
          contractor_id: string
          conversation_id: number
          last_body: string
          last_message_at: string
          supplier_company: string
          supplier_id: string
          unread: number
        }[]
      }
      list_supplier_links: {
        Args: Record<PropertyKey, never>
        Returns: {
          contractor_company: string
          contractor_id: string
          created_at: string
          invited_email: string
          link_id: number
          responded_at: string
          status: string
          supplier_company: string
          supplier_id: string
        }[]
      }
      lock_order_for: {
        Args: { p_order_id: number; p_role: string }
        Returns: {
          cancel_reason: string | null
          contractor_company: string
          contractor_id: string
          contractor_phone: string | null
          delivery_address: string
          delivery_date: string | null
          delivery_fee: number
          driver_name: string | null
          driver_phone: string | null
          due_date: string | null
          eta: string | null
          fulfilment: string
          invoice_number: string | null
          milestone_id: number | null
          order_date: string
          order_id: number
          order_status: string
          payment_method: string
          payment_status: string
          po_number: string
          procurement_id: number | null
          project_id: number
          project_name: string
          quote_id: number | null
          supplier_company: string
          supplier_id: string
          supplier_phone: string | null
          supplier_ssm_number: string | null
          total_amount: number
          vehicle_no: string | null
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      log_order_status: {
        Args: { p_order_id: number; p_status: string }
        Returns: undefined
      }
      mark_conversation_read: {
        Args: { p_conversation_id: number }
        Returns: undefined
      }
      mark_notifications_read: {
        Args: { p_ids?: number[] }
        Returns: undefined
      }
      notify: {
        Args: {
          p_body: string
          p_link: string
          p_title: string
          p_type: string
          p_user: string
        }
        Returns: undefined
      }
      notify_link_request: {
        Args: {
          p_link: Omit<
            Database["public"]["Tables"]["supplier_links"]["Row"],
            Database["public"]["Tables"]["supplier_links"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      on_time_rate: { Args: { p_order_ids: number[] }; Returns: number }
      place_order: {
        Args: {
          p_delivery_address: string
          p_fulfilment?: string
          p_items: Json
          p_payment_method: string
          p_pickup_suppliers?: string[]
          p_po_number: string
          p_project_id: number
        }
        Returns: {
          order_ids: number[]
          procurement_id: number
        }[]
      }
      post_event: {
        Args: {
          p_body: string
          p_conversation: number
          p_kind: string
          p_order: number
          p_quote: number
        }
        Returns: undefined
      }
      public_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      quote_event: {
        Args: {
          p_body: string
          p_notify: string
          p_title: string
          p_type: string
          q: Omit<
            Database["public"]["Tables"]["quotes"]["Row"],
            Database["public"]["Tables"]["quotes"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      quote_is_expired: {
        Args: {
          q: Omit<
            Database["public"]["Tables"]["quotes"]["Row"],
            Database["public"]["Tables"]["quotes"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      quote_response_hours: {
        Args: { p_from: string; p_supplier: string; p_to: string }
        Returns: number
      }
      rate_order: {
        Args: { p_comment?: string; p_order_id: number; p_score: number }
        Returns: undefined
      }
      ready_for_pickup: {
        Args: { p_order_id: number; p_ready_date?: string }
        Returns: undefined
      }
      record_payment: { Args: { p_order_id: number }; Returns: undefined }
      remove_supplier_link: { Args: { p_link_id: number }; Returns: undefined }
      report_admin: { Args: { p_from?: string; p_to?: string }; Returns: Json }
      report_contractor: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      report_supplier: {
        Args: { p_from?: string; p_to?: string }
        Returns: Json
      }
      request_quote: {
        Args: {
          p_delivery_address: string
          p_items: Json
          p_needed_by: string
          p_note?: string
          p_payment_method: string
          p_project_id: number
          p_supplier_id: string
        }
        Returns: number
      }
      respond_quote: {
        Args: {
          p_delivery_fee: number
          p_items: Json
          p_lead_time_days: number
          p_note?: string
          p_quote_id: number
          p_valid_until: string
        }
        Returns: undefined
      }
      respond_supplier_link: {
        Args: { p_accept: boolean; p_link_id: number }
        Returns: undefined
      }
      review_materials: {
        Args: { p_items: Json; p_order_id: number }
        Returns: undefined
      }
      review_payment: {
        Args: { p_approve: boolean; p_order_id: number; p_reason?: string }
        Returns: undefined
      }
      review_ssm: {
        Args: { p_approve: boolean; p_reason?: string; p_supplier_id: string }
        Returns: undefined
      }
      save_dashboard_layout: { Args: { p_layout: Json }; Returns: undefined }
      send_message: {
        Args: {
          p_attachment_path?: string
          p_body: string
          p_conversation_id: number
          p_order_id?: number
        }
        Returns: number
      }
      set_milestone: {
        Args: {
          p_milestone_id: number
          p_order_ids?: number[]
          p_quote_id?: number
        }
        Returns: undefined
      }
      ship_order: {
        Args: {
          p_delivery_date: string
          p_driver_name: string
          p_driver_phone: string
          p_eta?: string
          p_order_id: number
          p_vehicle_no: string
        }
        Returns: undefined
      }
      start_conversation: { Args: { p_supplier_id: string }; Returns: number }
      start_processing: { Args: { p_order: number }; Returns: undefined }
      submit_payment_slip: {
        Args: { p_order_id: number; p_slip_path: string }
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
