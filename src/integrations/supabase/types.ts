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
      ad_daily_stats: {
        Row: {
          ad_id: string
          clicks: number
          day: string
          views: number
        }
        ComputedFields: never
        Insert: {
          ad_id: string
          clicks?: number
          day?: string
          views?: number
        }
        Update: {
          ad_id?: string
          clicks?: number
          day?: string
          views?: number
        }
        Relationships: [
          {
            foreignKeyName: "ad_daily_stats_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: false
            referencedRelation: "ads"
            referencedColumns: ["id"]
          },
        ]
      }
      ads: {
        Row: {
          advertiser_name: string
          advertiser_phone: string | null
          clicks: number
          created_at: string
          ends_at: string
          id: string
          image_url: string
          is_active: boolean
          link_url: string | null
          placements: string[]
          price_ksh: number
          starts_at: string
          title: string | null
          updated_at: string
          views: number
        }
        ComputedFields: never
        Insert: {
          advertiser_name: string
          advertiser_phone?: string | null
          clicks?: number
          created_at?: string
          ends_at?: string
          id?: string
          image_url: string
          is_active?: boolean
          link_url?: string | null
          placements?: string[]
          price_ksh?: number
          starts_at?: string
          title?: string | null
          updated_at?: string
          views?: number
        }
        Update: {
          advertiser_name?: string
          advertiser_phone?: string | null
          clicks?: number
          created_at?: string
          ends_at?: string
          id?: string
          image_url?: string
          is_active?: boolean
          link_url?: string | null
          placements?: string[]
          price_ksh?: number
          starts_at?: string
          title?: string | null
          updated_at?: string
          views?: number
        }
        Relationships: []
      }
      ai_memory: {
        Row: {
          device_hash: string
          facts: NonNullable<Json>
          id: string
          phone_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          device_hash: string
          facts?: NonNullable<Json>
          id?: string
          phone_hash: string
          updated_at?: string
        }
        Update: {
          device_hash?: string
          facts?: NonNullable<Json>
          id?: string
          phone_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      bundle_items: {
        Row: {
          bundle_id: string
          id: string
          product_id: string
          quantity: number
          size: string
        }
        ComputedFields: never
        Insert: {
          bundle_id: string
          id?: string
          product_id: string
          quantity?: number
          size?: string
        }
        Update: {
          bundle_id?: string
          id?: string
          product_id?: string
          quantity?: number
          size?: string
        }
        Relationships: [
          {
            foreignKeyName: "bundle_items_bundle_id_fkey"
            columns: ["bundle_id"]
            isOneToOne: false
            referencedRelation: "product_bundles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bundle_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_leads: {
        Row: {
          created_at: string
          email: string | null
          id: string
          interest: string | null
          is_handled: boolean
          lead_type: string
          name: string | null
          phone: string | null
          school: string | null
          session_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          interest?: string | null
          is_handled?: boolean
          lead_type?: string
          name?: string | null
          phone?: string | null
          school?: string | null
          session_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          interest?: string | null
          is_handled?: boolean
          lead_type?: string
          name?: string | null
          phone?: string | null
          school?: string | null
          session_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_leads_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_logs: {
        Row: {
          created_at: string
          error: string | null
          failed: boolean
          id: string
          phone_hash: string | null
          query_preview: string | null
          response_ms: number | null
          schools_queried: string[]
          session_id: string | null
          tools_used: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          failed?: boolean
          id?: string
          phone_hash?: string | null
          query_preview?: string | null
          response_ms?: number | null
          schools_queried?: string[]
          session_id?: string | null
          tools_used?: string[]
        }
        Update: {
          created_at?: string
          error?: string | null
          failed?: boolean
          id?: string
          phone_hash?: string | null
          query_preview?: string | null
          response_ms?: number | null
          schools_queried?: string[]
          session_id?: string | null
          tools_used?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "chat_logs_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          meta: NonNullable<Json>
          role: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          role: string
          session_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          meta?: NonNullable<Json>
          role?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_product_visual_attributes: {
        Row: {
          analyzed_at: string
          colors: string[]
          image_url: string
          patterns: string[]
          product_id: string
        }
        ComputedFields: never
        Insert: {
          analyzed_at?: string
          colors?: string[]
          image_url: string
          patterns?: string[]
          product_id: string
        }
        Update: {
          analyzed_at?: string
          colors?: string[]
          image_url?: string
          patterns?: string[]
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_product_visual_attributes_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: true
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_sessions: {
        Row: {
          created_at: string
          device_hash: string
          id: string
          language: string | null
          lead_captured: boolean
          message_count: number
          phone_hash: string | null
          resolved: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_hash: string
          id?: string
          language?: string | null
          lead_captured?: boolean
          message_count?: number
          phone_hash?: string | null
          resolved?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          device_hash?: string
          id?: string
          language?: string | null
          lead_captured?: boolean
          message_count?: number
          phone_hash?: string | null
          resolved?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      delivery_zones: {
        Row: {
          created_at: string
          delivery_fee: number
          estimated_days: number
          id: string
          is_active: boolean
          zone_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_fee?: number
          estimated_days?: number
          id?: string
          is_active?: boolean
          zone_name: string
        }
        Update: {
          created_at?: string
          delivery_fee?: number
          estimated_days?: number
          id?: string
          is_active?: boolean
          zone_name?: string
        }
        Relationships: []
      }
      discount_codes: {
        Row: {
          code: string
          created_at: string
          current_uses: number
          description: string | null
          discount_amount: number
          discount_percent: number
          expires_at: string | null
          id: string
          is_active: boolean
          max_uses: number | null
          min_order_amount: number
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          current_uses?: number
          description?: string | null
          discount_amount?: number
          discount_percent?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          min_order_amount?: number
          starts_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          current_uses?: number
          description?: string | null
          discount_amount?: number
          discount_percent?: number
          expires_at?: string | null
          id?: string
          is_active?: boolean
          max_uses?: number | null
          min_order_amount?: number
          starts_at?: string
        }
        Relationships: []
      }
      flash_sales: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          is_active: boolean
          original_price: number
          product_id: string
          sale_price: number
          starts_at: string
          stock_allocated: number
          stock_sold: number
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          is_active?: boolean
          original_price: number
          product_id: string
          sale_price: number
          starts_at?: string
          stock_allocated?: number
          stock_sold?: number
          title?: string | null
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          is_active?: boolean
          original_price?: number
          product_id?: string
          sale_price?: number
          starts_at?: string
          stock_allocated?: number
          stock_sold?: number
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "flash_sales_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_contacts: {
        Row: {
          created_at: string
          customer_email: string
          customer_name: string | null
          customer_phone: string | null
          id: string
          order_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_email: string
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          order_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_email?: string
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          order_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_contacts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          color: string | null
          created_at: string
          id: string
          logo_url: string | null
          order_id: string
          price_at_purchase: number
          printing_required: boolean
          product_id: string | null
          product_name: string
          quantity: number
          sample_image_url: string | null
          school_name: string | null
          shortfall_quantity: number
          size: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          order_id: string
          price_at_purchase: number
          printing_required?: boolean
          product_id?: string | null
          product_name: string
          quantity?: number
          sample_image_url?: string | null
          school_name?: string | null
          shortfall_quantity?: number
          size: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          logo_url?: string | null
          order_id?: string
          price_at_purchase?: number
          printing_required?: boolean
          product_id?: string | null
          product_name?: string
          quantity?: number
          sample_image_url?: string | null
          school_name?: string | null
          shortfall_quantity?: number
          size?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      order_payment_events: {
        Row: {
          amount: number
          created_at: string
          event_type: string
          id: string
          order_id: string
          payment_method: string
          payment_status: string
          recorded_by: string | null
          reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          event_type: string
          id?: string
          order_id: string
          payment_method: string
          payment_status: string
          recorded_by?: string | null
          reference?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          event_type?: string
          id?: string
          order_id?: string
          payment_method?: string
          payment_status?: string
          recorded_by?: string | null
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_tracking: {
        Row: {
          created_at: string
          id: string
          order_id: string
          tracking_code: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          tracking_code: string
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          tracking_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_tracking_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          customer_name: string
          customer_phone: string
          customer_school: string | null
          delivered_at: string | null
          delivery_location: string | null
          delivery_type: Database["public"]["Enums"]["delivery_type"]
          id: string
          is_new_school: boolean
          is_special_order: boolean
          linked_school_id: string | null
          notes: string | null
          payment_method: string | null
          payment_reference: string | null
          payment_status: string
          payment_updated_at: string | null
          payment_updated_by: string | null
          scheduled_delivery_date: string | null
          special_order_note: string | null
          status: Database["public"]["Enums"]["order_status"]
          stock_deducted: boolean
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name: string
          customer_phone: string
          customer_school?: string | null
          delivered_at?: string | null
          delivery_location?: string | null
          delivery_type?: Database["public"]["Enums"]["delivery_type"]
          id?: string
          is_new_school?: boolean
          is_special_order?: boolean
          linked_school_id?: string | null
          notes?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string
          payment_updated_at?: string | null
          payment_updated_by?: string | null
          scheduled_delivery_date?: string | null
          special_order_note?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          stock_deducted?: boolean
          total_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_name?: string
          customer_phone?: string
          customer_school?: string | null
          delivered_at?: string | null
          delivery_location?: string | null
          delivery_type?: Database["public"]["Enums"]["delivery_type"]
          id?: string
          is_new_school?: boolean
          is_special_order?: boolean
          linked_school_id?: string | null
          notes?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string
          payment_updated_at?: string | null
          payment_updated_by?: string | null
          scheduled_delivery_date?: string | null
          special_order_note?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          stock_deducted?: boolean
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_linked_school_id_fkey"
            columns: ["linked_school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_provider_settings: {
        Row: {
          ipn_id: string
          provider: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ipn_id: string
          provider: string
          updated_at?: string
        }
        Update: {
          ipn_id?: string
          provider?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_tasks: {
        Row: {
          callback_url: string
          created_at: string
          error_message: string | null
          id: string
          last_attempted_at: string | null
          max_retries: number
          next_attempt_at: string
          order_id: string
          pesapal_tracking_id: string | null
          redirect_url: string | null
          retry_count: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          callback_url: string
          created_at?: string
          error_message?: string | null
          id?: string
          last_attempted_at?: string | null
          max_retries?: number
          next_attempt_at?: string
          order_id: string
          pesapal_tracking_id?: string | null
          redirect_url?: string | null
          retry_count?: number
          status?: string
          updated_at?: string
        }
        Update: {
          callback_url?: string
          created_at?: string
          error_message?: string | null
          id?: string
          last_attempted_at?: string | null
          max_retries?: number
          next_attempt_at?: string
          order_id?: string
          pesapal_tracking_id?: string | null
          redirect_url?: string | null
          retry_count?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_tasks_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          created_at: string
          customer_name: string
          customer_phone: string | null
          id: string
          mpesa_code: string
          order_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          customer_name: string
          customer_phone?: string | null
          id?: string
          mpesa_code: string
          order_id: string
          verified_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          customer_name?: string
          customer_phone?: string | null
          id?: string
          mpesa_code?: string
          order_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_goals: {
        Row: {
          completed_at: string | null
          created_at: string
          deadline: string | null
          id: string
          notes: string | null
          status: string
          target_amount: number | null
          target_month: number | null
          target_year: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          deadline?: string | null
          id?: string
          notes?: string | null
          status?: string
          target_amount?: number | null
          target_month?: number | null
          target_year?: number
          title: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          deadline?: string | null
          id?: string
          notes?: string | null
          status?: string
          target_amount?: number | null
          target_month?: number | null
          target_year?: number
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      pricing_chart: {
        Row: {
          created_at: string
          id: string
          price: number
          size: string
          uniform_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          price: number
          size: string
          uniform_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          price?: number
          size?: string
          uniform_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      printing_record_items: {
        Row: {
          created_at: string
          garment_type: string
          id: string
          metres_used: number
          quantity: number
          record_id: string
          sticker_printing: boolean
          sticker_quantity: number
          sticker_unit_cost: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          garment_type: string
          id?: string
          metres_used?: number
          quantity: number
          record_id: string
          sticker_printing?: boolean
          sticker_quantity?: number
          sticker_unit_cost?: number
          unit_price: number
        }
        Update: {
          created_at?: string
          garment_type?: string
          id?: string
          metres_used?: number
          quantity?: number
          record_id?: string
          sticker_printing?: boolean
          sticker_quantity?: number
          sticker_unit_cost?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "printing_record_items_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "printing_records"
            referencedColumns: ["id"]
          },
        ]
      }
      printing_record_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          record_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          record_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          record_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "printing_record_payments_record_id_fkey"
            columns: ["record_id"]
            isOneToOne: false
            referencedRelation: "printing_records"
            referencedColumns: ["id"]
          },
        ]
      }
      printing_records: {
        Row: {
          activity_status: string
          created_at: string
          id: string
          notes: string | null
          record_date: string
          school_customer: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activity_status?: string
          created_at?: string
          id?: string
          notes?: string | null
          record_date: string
          school_customer?: string | null
          updated_at?: string
        }
        Update: {
          activity_status?: string
          created_at?: string
          id?: string
          notes?: string | null
          record_date?: string
          school_customer?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      printing_targets: {
        Row: {
          created_at: string
          ends_on: string
          id: string
          label: string | null
          metric: string
          period_type: string
          starts_on: string
          target_value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_on: string
          id?: string
          label?: string | null
          metric: string
          period_type: string
          starts_on: string
          target_value: number
        }
        Update: {
          created_at?: string
          ends_on?: string
          id?: string
          label?: string | null
          metric?: string
          period_type?: string
          starts_on?: string
          target_value?: number
        }
        Relationships: []
      }
      product_bundles: {
        Row: {
          bundle_price: number
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          original_price: number
        }
        ComputedFields: never
        Insert: {
          bundle_price: number
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          original_price: number
        }
        Update: {
          bundle_price?: number
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          original_price?: number
        }
        Relationships: []
      }
      product_reviews: {
        Row: {
          created_at: string
          id: string
          is_approved: boolean
          product_id: string
          rating: number
          review_text: string | null
          reviewer_email: string
          reviewer_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_approved?: boolean
          product_id: string
          rating: number
          review_text?: string | null
          reviewer_email: string
          reviewer_name: string
        }
        Update: {
          created_at?: string
          id?: string
          is_approved?: boolean
          product_id?: string
          rating?: number
          review_text?: string | null
          reviewer_email?: string
          reviewer_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_types: {
        Row: {
          created_at: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          colors: string[]
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          in_stock: boolean
          name: string
          school_id: string | null
          sizes: NonNullable<Json>
          stock_quantity: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          colors?: string[]
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          in_stock?: boolean
          name: string
          school_id?: string | null
          sizes?: NonNullable<Json>
          stock_quantity?: number
          type?: string
          updated_at?: string
        }
        Update: {
          colors?: string[]
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          in_stock?: boolean
          name?: string
          school_id?: string | null
          sizes?: NonNullable<Json>
          stock_quantity?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string | null
          id: string
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      quotation_items: {
        Row: {
          color: string | null
          created_at: string
          id: string
          line_total: number
          notes: string | null
          product_id: string | null
          product_name: string
          quantity: number
          quotation_id: string
          size: string | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          line_total: number
          notes?: string | null
          product_id?: string | null
          product_name: string
          quantity: number
          quotation_id: string
          size?: string | null
          unit_price: number
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          line_total?: number
          notes?: string | null
          product_id?: string | null
          product_name?: string
          quantity?: number
          quotation_id?: string
          size?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "quotation_items_quotation_id_fkey"
            columns: ["quotation_id"]
            isOneToOne: false
            referencedRelation: "quotations"
            referencedColumns: ["id"]
          },
        ]
      }
      quotations: {
        Row: {
          created_at: string
          customer_email: string | null
          customer_id: string | null
          customer_name: string
          customer_phone: string
          discount: number
          id: string
          notes: string | null
          pdf_path: string | null
          quote_number: string
          rfq_details: Json | null
          share_token: string
          staff_name: string | null
          staff_user_id: string
          status: string
          subtotal: number
          total: number
          updated_at: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_email?: string | null
          customer_id?: string | null
          customer_name: string
          customer_phone: string
          discount?: number
          id?: string
          notes?: string | null
          pdf_path?: string | null
          quote_number?: string
          rfq_details?: Json | null
          share_token?: string
          staff_name?: string | null
          staff_user_id: string
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          customer_email?: string | null
          customer_id?: string | null
          customer_name?: string
          customer_phone?: string
          discount?: number
          id?: string
          notes?: string | null
          pdf_path?: string | null
          quote_number?: string
          rfq_details?: Json | null
          share_token?: string
          staff_name?: string | null
          staff_user_id?: string
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotations_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      receipt_emails: {
        Row: {
          id: string
          order_id: string
          payment_code: string
          recipient_email: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          order_id: string
          payment_code: string
          recipient_email: string
          sent_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          payment_code?: string
          recipient_email?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "receipt_emails_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      records_goals_email_logs: {
        Row: {
          id: string
          period_end: string | null
          period_start: string | null
          recipient_email: string
          sent_at: string
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: string
          period_end?: string | null
          period_start?: string | null
          recipient_email: string
          sent_at?: string
          summary?: NonNullable<Json>
        }
        Update: {
          id?: string
          period_end?: string | null
          period_start?: string | null
          recipient_email?: string
          sent_at?: string
          summary?: NonNullable<Json>
        }
        Relationships: []
      }
      records_goals_settings: {
        Row: {
          available_for_goals: number
          id: number
          reminder_email: string | null
          reminder_frequency: string
          reminders_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available_for_goals?: number
          id?: number
          reminder_email?: string | null
          reminder_frequency?: string
          reminders_enabled?: boolean
          updated_at?: string
        }
        Update: {
          available_for_goals?: number
          id?: number
          reminder_email?: string | null
          reminder_frequency?: string
          reminders_enabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      school_products: {
        Row: {
          created_at: string
          product_id: string
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          product_id: string
          school_id: string
        }
        Update: {
          created_at?: string
          product_id?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_products_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_products_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_uniform_requirements: {
        Row: {
          colour: string
          created_at: string
          id: string
          school_id: string
          specification: string | null
          uniform_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          colour: string
          created_at?: string
          id?: string
          school_id: string
          specification?: string | null
          uniform_type: string
          updated_at?: string
        }
        Update: {
          colour?: string
          created_at?: string
          id?: string
          school_id?: string
          specification?: string | null
          uniform_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_uniform_requirements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          created_at: string
          id: string
          logo_url: string | null
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          logo_url?: string | null
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      server_logs: {
        Row: {
          created_at: string
          endpoint: string | null
          event_type: string
          id: string
          ip_address: string | null
          message: string
          meta: NonNullable<Json>
          method: string | null
          occurred_at: string
          response_time_ms: number | null
          severity: string
          source: string
          status_code: number | null
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          endpoint?: string | null
          event_type: string
          id?: string
          ip_address?: string | null
          message: string
          meta?: NonNullable<Json>
          method?: string | null
          occurred_at?: string
          response_time_ms?: number | null
          severity?: string
          source?: string
          status_code?: number | null
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          endpoint?: string | null
          event_type?: string
          id?: string
          ip_address?: string | null
          message?: string
          meta?: NonNullable<Json>
          method?: string | null
          occurred_at?: string
          response_time_ms?: number | null
          severity?: string
          source?: string
          status_code?: number | null
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      staff_users: {
        Row: {
          created_at: string
          email: string
          full_name: string
          is_active: boolean
          phone: string
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name: string
          is_active?: boolean
          phone: string
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          is_active?: boolean
          phone?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      stock_subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
          notified: boolean
          product_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          notified?: boolean
          product_id: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          notified?: boolean
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_subscribers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      store_announcements: {
        Row: {
          announcement_type: string
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          is_active: boolean
          message: string
          starts_at: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          announcement_type?: string
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          is_active?: boolean
          message: string
          starts_at?: string
          title: string
          updated_at?: string
        }
        Update: {
          announcement_type?: string
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: string
          is_active?: boolean
          message?: string
          starts_at?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_content: {
        Row: {
          created_at: string
          id: string
          owner_photo_url: string | null
          price_chart_url: string | null
          shop_description: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          owner_photo_url?: string | null
          price_chart_url?: string | null
          shop_description?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_photo_url?: string | null
          price_chart_url?: string | null
          shop_description?: string
          updated_at?: string
        }
        Relationships: []
      }
      system_errors: {
        Row: {
          auto_resolved: boolean
          context: Json | null
          created_at: string
          error_message: string
          error_type: string
          id: string
          resolution_note: string | null
          resolved: boolean
          resolved_at: string | null
          severity: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_resolved?: boolean
          context?: Json | null
          created_at?: string
          error_message: string
          error_type: string
          id?: string
          resolution_note?: string | null
          resolved?: boolean
          resolved_at?: string | null
          severity?: string
          updated_at?: string
        }
        Update: {
          auto_resolved?: boolean
          context?: Json | null
          created_at?: string
          error_message?: string
          error_type?: string
          id?: string
          resolution_note?: string | null
          resolved?: boolean
          resolved_at?: string | null
          severity?: string
          updated_at?: string
        }
        Relationships: []
      }
      visitor_events: {
        Row: {
          created_at: string
          device_type: string | null
          event_type: string
          id: number
          metadata: NonNullable<Json>
          page: string | null
          product_id: string | null
          referrer: string | null
          school: string | null
          session_id: string
          visitor_id: string
          x_pct: number | null
          y_pct: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_type?: string | null
          event_type: string
          id?: never
          metadata?: NonNullable<Json>
          page?: string | null
          product_id?: string | null
          referrer?: string | null
          school?: string | null
          session_id: string
          visitor_id: string
          x_pct?: number | null
          y_pct?: number | null
        }
        Update: {
          created_at?: string
          device_type?: string | null
          event_type?: string
          id?: never
          metadata?: NonNullable<Json>
          page?: string | null
          product_id?: string | null
          referrer?: string | null
          school?: string | null
          session_id?: string
          visitor_id?: string
          x_pct?: number | null
          y_pct?: number | null
        }
        Relationships: []
      }
      warmup_logs: {
        Row: {
          completed_at: string | null
          duration_ms: number | null
          faults: NonNullable<Json>
          id: string
          stages: NonNullable<Json>
          started_at: string
          status: string
          summary: string | null
          trigger_type: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          duration_ms?: number | null
          faults?: NonNullable<Json>
          id?: string
          stages?: NonNullable<Json>
          started_at?: string
          status?: string
          summary?: string | null
          trigger_type?: string
        }
        Update: {
          completed_at?: string | null
          duration_ms?: number | null
          faults?: NonNullable<Json>
          id?: string
          stages?: NonNullable<Json>
          started_at?: string
          status?: string
          summary?: string | null
          trigger_type?: string
        }
        Relationships: []
      }
    }
    Views: {
      product_rating_summary: {
        Row: {
          avg_rating: number | null
          product_id: string | null
          review_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      public_product_reviews: {
        Row: {
          created_at: string | null
          id: string | null
          is_approved: boolean | null
          product_id: string | null
          rating: number | null
          review_text: string | null
          reviewer_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string | null
          is_approved?: boolean | null
          product_id?: string | null
          rating?: number | null
          review_text?: string | null
          reviewer_name?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          is_approved?: boolean | null
          product_id?: string | null
          rating?: number | null
          review_text?: string | null
          reviewer_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      adjust_product_stock: {
        Args: { _delta: number; _product_id: string }
        Returns: number
      }
      admin_delete_schools: { Args: { _school_ids: string[] }; Returns: number }
      admin_mark_order_paid: {
        Args: { _order_id: string; _reference?: string }
        Returns: Json
      }
      check_stock_availability: { Args: { _items: Json }; Returns: Json }
      claim_order_stock: { Args: { _order_id: string }; Returns: Json }
      claim_payment_tasks: {
        Args: { _limit?: number }
        Returns: {
          callback_url: string
          created_at: string
          error_message: string | null
          id: string
          last_attempted_at: string | null
          max_retries: number
          next_attempt_at: string
          order_id: string
          pesapal_tracking_id: string | null
          redirect_url: string | null
          retry_count: number
          status: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "payment_tasks"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      create_order_with_payment_task: {
        Args: {
          _callback_url: string
          _email: string
          _items: Json
          _order: Json
        }
        Returns: Json
      }
      create_public_order_with_items: {
        Args: { _email: string; _items: Json; _order: Json }
        Returns: Json
      }
      deduct_order_stock: { Args: { _order_id: string }; Returns: boolean }
      enqueue_payment_task: {
        Args: { _callback_url: string; _order_id: string }
        Returns: Json
      }
      get_active_flash_sales: {
        Args: Record<PropertyKey, never>
        Returns: {
          ends_at: string
          flash_sale_id: string
          original_price: number
          product_id: string
          remaining: number
          sale_price: number
          starts_at: string
          stock_allocated: number
          stock_sold: number
          title: string
        }[]
      }
      get_live_ads: {
        Args: { _placement: string }
        Returns: {
          advertiser_name: string
          id: string
          image_url: string
          link_url: string
          title: string
        }[]
      }
      get_order_contact_email: { Args: { _order_id: string }; Returns: string }
      get_order_history_by_phone: {
        Args: { _phone: string }
        Returns: {
          created_at: string
          delivery_type: Database["public"]["Enums"]["delivery_type"]
          item_count: number
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
          total_amount: number
          tracking_code: string
        }[]
      }
      get_order_tracking_public: {
        Args: { _tracking_code: string }
        Returns: {
          created_at: string
          delivery_type: Database["public"]["Enums"]["delivery_type"]
          item_count: number
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
          total_amount: number
          tracking_code: string
        }[]
      }
      get_payment_task_status: { Args: { _order_id: string }; Returns: Json }
      get_quotation_public: { Args: { _share_token: string }; Returns: Json }
      has_complete_size_inventory:
        | { Args: { _sizes: Json; _type: string }; Returns: boolean }
        | {
            Args: {
              _sizes: Json
              _type: Database["public"]["Enums"]["uniform_type"]
            }
            Returns: boolean
          }
      has_staff_role: {
        Args: { _role: string; _uid: string }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      log_server_event: {
        Args: {
          _endpoint?: string
          _event_type: string
          _message: string
          _meta?: Json
          _method?: string
          _response_time_ms?: number
          _severity?: string
          _status_code?: number
        }
        Returns: string
      }
      mark_chat_special_order_converted: {
        Args: { _order_id: string; _session_id: string }
        Returns: boolean
      }
      record_ad_event: {
        Args: { _ad_id: string; _kind: string }
        Returns: undefined
      }
      record_visitor_events: { Args: { _events: Json }; Returns: Json }
      set_order_payment_method: {
        Args: { _order_id: string; _payment_method: string }
        Returns: Json
      }
      set_product_stock: {
        Args: { _product_id: string; _quantity: number }
        Returns: number
      }
      sync_goals_reminder_vault: {
        Args: {
          p_anon_key: string
          p_goals_cron_secret: string
          p_project_url: string
        }
        Returns: boolean
      }
      upsert_order_contact_email: {
        Args: {
          _customer_email: string
          _customer_name?: string
          _customer_phone?: string
          _order_id: string
        }
        Returns: boolean
      }
      record_visitor_presence: { Args: { _device_type: string; _page: string; _session_id: string; _visitor_id: string }; Returns: boolean }
      visitor_live_presence: { Args: Record<PropertyKey, never>; Returns: Json }
      visitor_call_clicks: {
        Args: { _from: string; _to: string }
        Returns: number
      }
      visitor_clickmap: {
        Args: { _from: string; _page: string; _to: string }
        Returns: {
          clicks: number
          x_bucket: number
          y_bucket: number
        }[]
      }
      visitor_feed: {
        Args: { _limit: number; _since: string }
        Returns: {
          created_at: string
          device_type: string
          event_type: string
          metadata: Json
          page: string
          school: string
          visitor_id: string
        }[]
      }
      visitor_list: {
        Args: { _from: string; _limit: number; _to: string }
        Returns: {
          device_type: string
          events: number
          first_seen: string
          last_seen: string
          sessions: number
          visitor_id: string
        }[]
      }
      visitor_pages: {
        Args: { _from: string; _to: string }
        Returns: {
          clicks: number
          page: string
        }[]
      }
      visitor_summary: { Args: { _from: string; _to: string }; Returns: Json }
      visitor_timeline: {
        Args: { _from: string; _to: string; _visitor_id: string }
        Returns: {
          created_at: string
          event_type: string
          metadata: Json
          page: string
          product_id: string
          school: string
          x_pct: number
          y_pct: number
        }[]
      }
    }
    Enums: {
      delivery_type: "pickup" | "delivery"
      order_status:
        | "pending"
        | "ready"
        | "completed"
        | "awaiting_payment"
        | "confirmed"
        | "processing"
        | "out_for_delivery"
        | "delivered"
        | "new_school_setup"
        | "pending_payment"
        | "payment_initiated"
        | "declined"
      uniform_type:
        | "tshirt"
        | "tracksuit"
        | "socks"
        | "shorts"
        | "skirt"
        | "sweater"
        | "other"
        | "tie"
        | "dress"
        | "fleece_jacket"
        | "trousers"
        | "shirts"
        | "shirts_york"
        | "shirts_normal_plain"
        | "t_shirts_kids"
        | "t_shirts_adults"
        | "polo_shirts"
        | "long_sleeve_shirts_plain"
        | "long_sleeve_shirts_stripes"
        | "shorts_summit"
        | "shorts_grey"
        | "trousers_primary_school_summit"
        | "trousers_primary_school_grey"
        | "trousers_high_school_summit"
        | "trousers_high_school_grey"
        | "blazers"
        | "lab_coats"
        | "scrubs"
      user_role: "admin" | "customer"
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
      delivery_type: ["pickup", "delivery"],
      order_status: [
        "pending",
        "ready",
        "completed",
        "awaiting_payment",
        "confirmed",
        "processing",
        "out_for_delivery",
        "delivered",
        "new_school_setup",
        "pending_payment",
        "payment_initiated",
        "declined",
      ],
      uniform_type: [
        "tshirt",
        "tracksuit",
        "socks",
        "shorts",
        "skirt",
        "sweater",
        "other",
        "tie",
        "dress",
        "fleece_jacket",
        "trousers",
        "shirts",
        "shirts_york",
        "shirts_normal_plain",
        "t_shirts_kids",
        "t_shirts_adults",
        "polo_shirts",
        "long_sleeve_shirts_plain",
        "long_sleeve_shirts_stripes",
        "shorts_summit",
        "shorts_grey",
        "trousers_primary_school_summit",
        "trousers_primary_school_grey",
        "trousers_high_school_summit",
        "trousers_high_school_grey",
        "blazers",
        "lab_coats",
        "scrubs",
      ],
      user_role: ["admin", "customer"],
    },
  },
} as const
