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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      downloads: {
        Row: {
          downloaded_at: string | null
          id: string
          resource_id: string | null
          user_id: string | null
        }
        Insert: {
          downloaded_at?: string | null
          id?: string
          resource_id?: string | null
          user_id?: string | null
        }
        Update: {
          downloaded_at?: string | null
          id?: string
          resource_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "downloads_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_boards: {
        Row: {
          board_name: string
          contact_email: string
          contact_phone: string | null
          created_at: string | null
          description: string | null
          id: string
          is_verified: boolean | null
          logo_url: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          board_name: string
          contact_email: string
          contact_phone?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_verified?: boolean | null
          logo_url?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          board_name?: string
          contact_email?: string
          contact_phone?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_verified?: boolean | null
          logo_url?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      exam_order_items: {
        Row: {
          class: string
          created_at: string | null
          exam_id: string
          id: string
          level: string
          order_id: string
          quantity: number
          subject: string
          subtotal: number
          unit_price: number
        }
        Insert: {
          class: string
          created_at?: string | null
          exam_id: string
          id?: string
          level: string
          order_id: string
          quantity?: number
          subject: string
          subtotal: number
          unit_price: number
        }
        Update: {
          class?: string
          created_at?: string | null
          exam_id?: string
          id?: string
          level?: string
          order_id?: string
          quantity?: number
          subject?: string
          subtotal?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "exam_order_items_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "exam_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_orders: {
        Row: {
          created_at: string | null
          delivery_address: string | null
          exam_board_id: string
          exam_id: string
          id: string
          order_status: string | null
          order_type: Database["public"]["Enums"]["exam_type"]
          phone_number: string | null
          price: number
          processed_at: string | null
          quantity: number | null
          status: Database["public"]["Enums"]["order_status"] | null
          total_amount: number | null
          updated_at: string | null
          user_email: string
          user_id: string
          user_name: string
        }
        Insert: {
          created_at?: string | null
          delivery_address?: string | null
          exam_board_id: string
          exam_id: string
          id?: string
          order_status?: string | null
          order_type: Database["public"]["Enums"]["exam_type"]
          phone_number?: string | null
          price: number
          processed_at?: string | null
          quantity?: number | null
          status?: Database["public"]["Enums"]["order_status"] | null
          total_amount?: number | null
          updated_at?: string | null
          user_email: string
          user_id: string
          user_name: string
        }
        Update: {
          created_at?: string | null
          delivery_address?: string | null
          exam_board_id?: string
          exam_id?: string
          id?: string
          order_status?: string | null
          order_type?: Database["public"]["Enums"]["exam_type"]
          phone_number?: string | null
          price?: number
          processed_at?: string | null
          quantity?: number | null
          status?: Database["public"]["Enums"]["order_status"] | null
          total_amount?: number | null
          updated_at?: string | null
          user_email?: string
          user_id?: string
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_orders_exam_board_id_fkey"
            columns: ["exam_board_id"]
            isOneToOne: false
            referencedRelation: "exam_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_orders_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_prices: {
        Row: {
          class: string
          created_at: string | null
          exam_board_id: string
          id: string
          level: string
          price: number
          subject: string
          updated_at: string | null
        }
        Insert: {
          class: string
          created_at?: string | null
          exam_board_id: string
          id?: string
          level: string
          price: number
          subject: string
          updated_at?: string | null
        }
        Update: {
          class?: string
          created_at?: string | null
          exam_board_id?: string
          id?: string
          level?: string
          price?: number
          subject?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      exams: {
        Row: {
          class: string
          created_at: string | null
          description: string | null
          exam_board_id: string
          exam_type: Database["public"]["Enums"]["exam_type"]
          file_path: string | null
          file_size: number | null
          id: string
          is_active: boolean | null
          level: string
          order_count: number | null
          price: number
          subject: string
          thumbnail_path: string | null
          title: string
          updated_at: string | null
          view_count: number | null
        }
        Insert: {
          class: string
          created_at?: string | null
          description?: string | null
          exam_board_id: string
          exam_type: Database["public"]["Enums"]["exam_type"]
          file_path?: string | null
          file_size?: number | null
          id?: string
          is_active?: boolean | null
          level: string
          order_count?: number | null
          price?: number
          subject: string
          thumbnail_path?: string | null
          title: string
          updated_at?: string | null
          view_count?: number | null
        }
        Update: {
          class?: string
          created_at?: string | null
          description?: string | null
          exam_board_id?: string
          exam_type?: Database["public"]["Enums"]["exam_type"]
          file_path?: string | null
          file_size?: number | null
          id?: string
          is_active?: boolean | null
          level?: string
          order_count?: number | null
          price?: number
          subject?: string
          thumbnail_path?: string | null
          title?: string
          updated_at?: string | null
          view_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exams_exam_board_id_fkey"
            columns: ["exam_board_id"]
            isOneToOne: false
            referencedRelation: "exam_boards"
            referencedColumns: ["id"]
          },
        ]
      }
      followers: {
        Row: {
          created_at: string | null
          follower_id: string
          following_id: string
          id: string
        }
        Insert: {
          created_at?: string | null
          follower_id: string
          following_id: string
          id?: string
        }
        Update: {
          created_at?: string | null
          follower_id?: string
          following_id?: string
          id?: string
        }
        Relationships: []
      }
      jobs: {
        Row: {
          contact: string | null
          created_at: string | null
          id: string
          job_description: string
          job_title: string
          location: string | null
          salary_scale: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          contact?: string | null
          created_at?: string | null
          id?: string
          job_description: string
          job_title: string
          location?: string | null
          salary_scale?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          contact?: string | null
          created_at?: string | null
          id?: string
          job_description?: string
          job_title?: string
          location?: string | null
          salary_scale?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      messages: {
        Row: {
          content: string
          created_at: string | null
          id: string
          is_read: boolean | null
          receiver_id: string
          sender_id: string
        }
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          receiver_id: string
          sender_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          receiver_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string | null
          id: string
          is_read: boolean | null
          message: string
          related_id: string | null
          related_type: string | null
          type: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message: string
          related_id?: string | null
          related_type?: string | null
          type: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          is_read?: boolean | null
          message?: string
          related_id?: string | null
          related_type?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          email: string | null
          facebook: string | null
          first_name: string
          id: string
          instagram: string | null
          is_verified: boolean | null
          last_name: string
          linkedin: string | null
          qualification: string | null
          school_or_workplace: string | null
          subject: string | null
          teaching_experience: string | null
          theme_preference: string | null
          tiktok: string | null
          title_at_workplace: string | null
          twitter: string | null
          updated_at: string | null
          whatsapp: string | null
          youtube: string | null
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          email?: string | null
          facebook?: string | null
          first_name: string
          id: string
          instagram?: string | null
          is_verified?: boolean | null
          last_name: string
          linkedin?: string | null
          qualification?: string | null
          school_or_workplace?: string | null
          subject?: string | null
          teaching_experience?: string | null
          theme_preference?: string | null
          tiktok?: string | null
          title_at_workplace?: string | null
          twitter?: string | null
          updated_at?: string | null
          whatsapp?: string | null
          youtube?: string | null
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          email?: string | null
          facebook?: string | null
          first_name?: string
          id?: string
          instagram?: string | null
          is_verified?: boolean | null
          last_name?: string
          linkedin?: string | null
          qualification?: string | null
          school_or_workplace?: string | null
          subject?: string | null
          teaching_experience?: string | null
          theme_preference?: string | null
          tiktok?: string | null
          title_at_workplace?: string | null
          twitter?: string | null
          updated_at?: string | null
          whatsapp?: string | null
          youtube?: string | null
        }
        Relationships: []
      }
      resources: {
        Row: {
          class_level: Database["public"]["Enums"]["class_level"]
          created_at: string
          description: string | null
          download_count: number | null
          download_limit: number | null
          education_level: string | null
          exam_board_id: string | null
          file_path: string
          file_size: number | null
          file_type: string | null
          id: string
          rejection_reason: string | null
          resource_type: Database["public"]["Enums"]["resource_type"]
          reviewed_at: string | null
          reviewed_by: string | null
          source_name: string | null
          status: string | null
          subject: string | null
          term: string | null
          thumbnail_path: string | null
          title: string
          updated_at: string
          uploaded_by_user_id: string | null
          uploader_id: string | null
        }
        Insert: {
          class_level: Database["public"]["Enums"]["class_level"]
          created_at?: string
          description?: string | null
          download_count?: number | null
          download_limit?: number | null
          education_level?: string | null
          exam_board_id?: string | null
          file_path: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          rejection_reason?: string | null
          resource_type: Database["public"]["Enums"]["resource_type"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_name?: string | null
          status?: string | null
          subject?: string | null
          term?: string | null
          thumbnail_path?: string | null
          title: string
          updated_at?: string
          uploaded_by_user_id?: string | null
          uploader_id?: string | null
        }
        Update: {
          class_level?: Database["public"]["Enums"]["class_level"]
          created_at?: string
          description?: string | null
          download_count?: number | null
          download_limit?: number | null
          education_level?: string | null
          exam_board_id?: string | null
          file_path?: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          rejection_reason?: string | null
          resource_type?: Database["public"]["Enums"]["resource_type"]
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_name?: string | null
          status?: string | null
          subject?: string | null
          term?: string | null
          thumbnail_path?: string | null
          title?: string
          updated_at?: string
          uploaded_by_user_id?: string | null
          uploader_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resources_exam_board_id_fkey"
            columns: ["exam_board_id"]
            isOneToOne: false
            referencedRelation: "exam_boards"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_resources: {
        Row: {
          created_at: string | null
          id: string
          resource_id: string
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          resource_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_resources_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      video_likes: {
        Row: {
          created_at: string | null
          id: string
          user_id: string
          video_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_likes_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_views: {
        Row: {
          id: string
          user_id: string | null
          video_id: string | null
          viewed_at: string | null
        }
        Insert: {
          id?: string
          user_id?: string | null
          video_id?: string | null
          viewed_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string | null
          video_id?: string | null
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_views_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          category: string | null
          class: string | null
          contact: string | null
          created_at: string | null
          description: string | null
          downloads_count: number | null
          id: string
          level: string | null
          likes_count: number | null
          subcategory: string | null
          subject: string | null
          subtopic: string | null
          thumbnail_url: string | null
          title: string
          topic: string | null
          user_id: string | null
          video_url: string
          views_count: number | null
        }
        Insert: {
          category?: string | null
          class?: string | null
          contact?: string | null
          created_at?: string | null
          description?: string | null
          downloads_count?: number | null
          id?: string
          level?: string | null
          likes_count?: number | null
          subcategory?: string | null
          subject?: string | null
          subtopic?: string | null
          thumbnail_url?: string | null
          title: string
          topic?: string | null
          user_id?: string | null
          video_url: string
          views_count?: number | null
        }
        Update: {
          category?: string | null
          class?: string | null
          contact?: string | null
          created_at?: string | null
          description?: string | null
          downloads_count?: number | null
          id?: string
          level?: string | null
          likes_count?: number | null
          subcategory?: string | null
          subject?: string | null
          subtopic?: string | null
          thumbnail_url?: string | null
          title?: string
          topic?: string | null
          user_id?: string | null
          video_url?: string
          views_count?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      can_download_resource: {
        Args: { _resource_id: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "user" | "exam_board" | "admin"
      class_level:
        | "baby_class"
        | "middle_class"
        | "top_class"
        | "primary_one"
        | "primary_two"
        | "primary_three"
        | "primary_four"
        | "primary_five"
        | "primary_six"
        | "primary_seven"
        | "senior_one"
        | "senior_two"
        | "senior_three"
        | "senior_four"
        | "senior_five"
        | "senior_six"
      exam_type: "softcopy" | "hardcopy"
      order_status: "pending" | "processing" | "completed" | "cancelled"
      resource_type:
        | "lesson_notes"
        | "schemes_of_work"
        | "past_papers"
        | "work_books"
        | "curriculum"
        | "uneb_reports"
        | "uneb_timetables"
        | "reading_books"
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
    Enums: {
      app_role: ["user", "exam_board", "admin"],
      class_level: [
        "baby_class",
        "middle_class",
        "top_class",
        "primary_one",
        "primary_two",
        "primary_three",
        "primary_four",
        "primary_five",
        "primary_six",
        "primary_seven",
        "senior_one",
        "senior_two",
        "senior_three",
        "senior_four",
        "senior_five",
        "senior_six",
      ],
      exam_type: ["softcopy", "hardcopy"],
      order_status: ["pending", "processing", "completed", "cancelled"],
      resource_type: [
        "lesson_notes",
        "schemes_of_work",
        "past_papers",
        "work_books",
        "curriculum",
        "uneb_reports",
        "uneb_timetables",
        "reading_books",
      ],
    },
  },
} as const
