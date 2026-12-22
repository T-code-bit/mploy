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
      admin_broadcasts: {
        Row: {
          audience: string
          body: string
          created_at: string
          id: string
          recipient_count: number
          sender_id: string | null
          subject: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          body: string
          created_at?: string
          id?: string
          recipient_count?: number
          sender_id?: string | null
          subject: string
        }
        Update: {
          audience?: string
          body?: string
          created_at?: string
          id?: string
          recipient_count?: number
          sender_id?: string | null
          subject?: string
        }
        Relationships: []
      }
      applications: {
        Row: {
          applicant_email: string | null
          applicant_id: string
          availability: string | null
          county: string | null
          cover_letter: string | null
          created_at: string
          cv_url: string | null
          date_of_birth: string | null
          education_level: string | null
          employer_contact_info: string | null
          employer_feedback: string | null
          expected_salary: string | null
          gender: string | null
          id: string
          job_id: string
          linkedin_url: string | null
          phone: string | null
          recommendation_letter_url: string | null
          resume_url: string | null
          scanned_id_url: string | null
          status: string
          updated_at: string
          years_of_experience: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_email?: string | null
          applicant_id: string
          availability?: string | null
          county?: string | null
          cover_letter?: string | null
          created_at?: string
          cv_url?: string | null
          date_of_birth?: string | null
          education_level?: string | null
          employer_contact_info?: string | null
          employer_feedback?: string | null
          expected_salary?: string | null
          gender?: string | null
          id?: string
          job_id: string
          linkedin_url?: string | null
          phone?: string | null
          recommendation_letter_url?: string | null
          resume_url?: string | null
          scanned_id_url?: string | null
          status?: string
          updated_at?: string
          years_of_experience?: string | null
        }
        Update: {
          applicant_email?: string | null
          applicant_id?: string
          availability?: string | null
          county?: string | null
          cover_letter?: string | null
          created_at?: string
          cv_url?: string | null
          date_of_birth?: string | null
          education_level?: string | null
          employer_contact_info?: string | null
          employer_feedback?: string | null
          expected_salary?: string | null
          gender?: string | null
          id?: string
          job_id?: string
          linkedin_url?: string | null
          phone?: string | null
          recommendation_letter_url?: string | null
          resume_url?: string | null
          scanned_id_url?: string | null
          status?: string
          updated_at?: string
          years_of_experience?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          subject?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          subject?: string | null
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
      jobs: {
        Row: {
          category: string
          company: string
          created_at: string
          deadline: string | null
          description: string
          employer_id: string
          id: string
          is_active: boolean
          is_verified: boolean
          location: string
          requirements: string[] | null
          salary_range: string | null
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          company: string
          created_at?: string
          deadline?: string | null
          description?: string
          employer_id: string
          id?: string
          is_active?: boolean
          is_verified?: boolean
          location?: string
          requirements?: string[] | null
          salary_range?: string | null
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          category?: string
          company?: string
          created_at?: string
          deadline?: string | null
          description?: string
          employer_id?: string
          id?: string
          is_active?: boolean
          is_verified?: boolean
          location?: string
          requirements?: string[] | null
          salary_range?: string | null
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      kid_learning_progress: {
        Row: {
          attempts_count: number
          best_score: number
          checkpoint: NonNullable<Json>
          id: string
          kid_id: string
          last_position: number
          module_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts_count?: number
          best_score?: number
          checkpoint?: NonNullable<Json>
          id?: string
          kid_id: string
          last_position?: number
          module_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          attempts_count?: number
          best_score?: number
          checkpoint?: NonNullable<Json>
          id?: string
          kid_id?: string
          last_position?: number
          module_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kid_learning_progress_kid_id_fkey"
            columns: ["kid_id"]
            isOneToOne: false
            referencedRelation: "kid_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kid_learning_progress_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "learning_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      kid_profiles: {
        Row: {
          age: number
          age_tier: string | null
          avatar_key: string
          created_at: string
          display_name: string
          id: string
          parent_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age: number
          age_tier?: never
          avatar_key?: string
          created_at?: string
          display_name: string
          id?: string
          parent_id: string
          updated_at?: string
        }
        Update: {
          age?: number
          age_tier?: never
          avatar_key?: string
          created_at?: string
          display_name?: string
          id?: string
          parent_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      kid_quiz_attempts: {
        Row: {
          duration_seconds: number
          id: string
          kid_id: string
          module_id: string
          review: NonNullable<Json>
          score_percent: number
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          duration_seconds?: number
          id?: string
          kid_id: string
          module_id: string
          review?: NonNullable<Json>
          score_percent: number
          submitted_at?: string
        }
        Update: {
          duration_seconds?: number
          id?: string
          kid_id?: string
          module_id?: string
          review?: NonNullable<Json>
          score_percent?: number
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kid_quiz_attempts_kid_id_fkey"
            columns: ["kid_id"]
            isOneToOne: false
            referencedRelation: "kid_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kid_quiz_attempts_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "learning_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      kids_parent_settings: {
        Row: {
          failed_attempts: number
          locked_until: string | null
          parent_id: string
          pin_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          failed_attempts?: number
          locked_until?: string | null
          parent_id: string
          pin_hash: string
          updated_at?: string
        }
        Update: {
          failed_attempts?: number
          locked_until?: string | null
          parent_id?: string
          pin_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      learning_modules: {
        Row: {
          age_tier: string
          created_at: string
          description: string
          id: string
          is_active: boolean
          lesson_content: string
          slug: string
          sort_order: number
          subject: string
          time_limit_seconds: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          age_tier: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          lesson_content: string
          slug: string
          sort_order: number
          subject: string
          time_limit_seconds?: number | null
          title: string
        }
        Update: {
          age_tier?: string
          created_at?: string
          description?: string
          id?: string
          is_active?: boolean
          lesson_content?: string
          slug?: string
          sort_order?: number
          subject?: string
          time_limit_seconds?: number | null
          title?: string
        }
        Relationships: []
      }
      learning_quiz_items: {
        Row: {
          correct_option: string
          explanation: string
          id: string
          module_id: string
          options: NonNullable<Json>
          prompt: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          correct_option: string
          explanation: string
          id?: string
          module_id: string
          options: NonNullable<Json>
          prompt: string
          sort_order: number
        }
        Update: {
          correct_option?: string
          explanation?: string
          id?: string
          module_id?: string
          options?: NonNullable<Json>
          prompt?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "learning_quiz_items_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "learning_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_products: {
        Row: {
          age_tier: string
          author: string
          cover_url: string | null
          created_at: string
          description: string
          format: string
          id: string
          is_active: boolean
          is_approved: boolean
          is_kids_safe: boolean
          price_kes: number
          requested_kids_safe: boolean
          seller_id: string
          stock: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age_tier: string
          author?: string
          cover_url?: string | null
          created_at?: string
          description?: string
          format?: string
          id?: string
          is_active?: boolean
          is_approved?: boolean
          is_kids_safe?: boolean
          price_kes: number
          requested_kids_safe?: boolean
          seller_id: string
          stock?: number
          title: string
          updated_at?: string
        }
        Update: {
          age_tier?: string
          author?: string
          cover_url?: string | null
          created_at?: string
          description?: string
          format?: string
          id?: string
          is_active?: boolean
          is_approved?: boolean
          is_kids_safe?: boolean
          price_kes?: number
          requested_kids_safe?: boolean
          seller_id?: string
          stock?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_products_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
        }
        Relationships: []
      }
      paystack_subscribers: {
        Row: {
          created_at: string
          current_period_end: string | null
          customer_code: string | null
          email: string
          email_token: string | null
          id: string
          plan_code: string | null
          status: string
          subscription_code: string | null
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_period_end?: string | null
          customer_code?: string | null
          email: string
          email_token?: string | null
          id?: string
          plan_code?: string | null
          status?: string
          subscription_code?: string | null
          tier?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_period_end?: string | null
          customer_code?: string | null
          email?: string
          email_token?: string | null
          id?: string
          plan_code?: string | null
          status?: string
          subscription_code?: string | null
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          about: string | null
          address: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          full_name: string
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["app_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          address?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          about?: string | null
          address?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          created_at: string
          highlight: string | null
          id: string
          is_approved: boolean
          location: string | null
          name: string
          photo_url: string | null
          rating: number
          role: string | null
          text: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          highlight?: string | null
          id?: string
          is_approved?: boolean
          location?: string | null
          name: string
          photo_url?: string | null
          rating?: number
          role?: string | null
          text: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          highlight?: string | null
          id?: string
          is_approved?: boolean
          location?: string | null
          name?: string
          photo_url?: string | null
          rating?: number
          role?: string | null
          text?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      seller_accounts: {
        Row: {
          bio: string
          city: string
          created_at: string
          delivery_coverage: string
          fee_disclosure_accepted_at: string
          future_fee_usd: number
          id: string
          is_active: boolean
          launch_plan: string
          public_phone: string
          status: string
          store_name: string
          updated_at: string
          user_id: string
          whatsapp_order_enabled: boolean
          whatsapp_order_number: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string
          city?: string
          created_at?: string
          delivery_coverage?: string
          fee_disclosure_accepted_at: string
          future_fee_usd?: number
          id?: string
          is_active?: boolean
          launch_plan?: string
          public_phone: string
          status?: string
          whatsapp_order_enabled?: boolean
          whatsapp_order_number?: string | null
          store_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bio?: string
          city?: string
          created_at?: string
          delivery_coverage?: string
          fee_disclosure_accepted_at?: string
          future_fee_usd?: number
          id?: string
          is_active?: boolean
          launch_plan?: string
          public_phone?: string
          status?: string
          store_name?: string
          updated_at?: string
          user_id?: string
          whatsapp_order_enabled?: boolean
          whatsapp_order_number?: string | null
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
    }
    Views: {
      marketplace_catalog: {
        Row: {
          age_tier: string | null
          author: string | null
          cover_url: string | null
          description: string | null
          format: string | null
          id: string | null
          is_kids_safe: boolean | null
          price_kes: number | null
          seller_bio: string | null
          seller_city: string | null
          seller_id: string | null
          seller_delivery_coverage: string | null
          seller_whatsapp_number: string | null
          stock: number | null
          store_name: string | null
          title: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "marketplace_products_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      create_kid_profile: {
        Args: { p_age: number; p_avatar_key?: string; p_display_name: string }
        Returns: Json
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      get_kid_quiz: {
        Args: { p_kid_id: string; p_module_id: string }
        Returns: Json
      }
      has_kids_parent_pin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      register_seller: {
        Args: {
          p_accept_future_fee: boolean
          p_bio: string
          p_city: string
          p_delivery_coverage: string
          p_public_phone: string
          p_store_name: string
        }
        Returns: Json
      }
      save_kid_learning_checkpoint: {
        Args: {
          p_checkpoint: Json
          p_kid_id: string
          p_last_position: number
          p_module_id: string
        }
        Returns: boolean
      }
      set_kids_parent_pin: { Args: { p_pin: string }; Returns: boolean }
      submit_kid_quiz: {
        Args: {
          p_answers: Json
          p_duration_seconds?: number
          p_kid_id: string
          p_module_id: string
        }
        Returns: Json
      }
      verify_kids_parent_pin: { Args: { p_pin: string }; Returns: boolean }
    }
    Enums: {
      app_role: "job_seeker" | "employer" | "admin"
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
      app_role: ["job_seeker", "employer", "admin"],
    },
  },
} as const
