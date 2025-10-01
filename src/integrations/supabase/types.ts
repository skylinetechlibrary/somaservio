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
          {
            foreignKeyName: "downloads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          contact: string | null
          created_at: string | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          job_description: string | null
          job_title: string
          location: string | null
          salary_scale: string | null
          user_id: string
        }
        Insert: {
          contact?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          job_description?: string | null
          job_title: string
          location?: string | null
          salary_scale?: string | null
          user_id: string
        }
        Update: {
          contact?: string | null
          created_at?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          job_description?: string | null
          job_title?: string
          location?: string | null
          salary_scale?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      resources: {
        Row: {
          class_level: Database["public"]["Enums"]["class_level"]
          created_at: string
          download_count: number | null
          education_level: string | null
          file_path: string
          file_size: number | null
          file_type: string | null
          id: string
          resource_type: Database["public"]["Enums"]["resource_type"]
          source_name: string | null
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
          download_count?: number | null
          education_level?: string | null
          file_path: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          resource_type: Database["public"]["Enums"]["resource_type"]
          source_name?: string | null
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
          download_count?: number | null
          education_level?: string | null
          file_path?: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          resource_type?: Database["public"]["Enums"]["resource_type"]
          source_name?: string | null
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
            foreignKeyName: "resources_uploaded_by_user_id_fkey"
            columns: ["uploaded_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          email: string
          first_name: string | null
          id: string
          last_name: string | null
          password_hash: string
          qualification: string | null
          school_or_workplace: string | null
          subject: string | null
          teaching_experience: string | null
          title_at_work: string | null
          updated_at: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          email: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          password_hash: string
          qualification?: string | null
          school_or_workplace?: string | null
          subject?: string | null
          teaching_experience?: string | null
          title_at_work?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          email?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          password_hash?: string
          qualification?: string | null
          school_or_workplace?: string | null
          subject?: string | null
          teaching_experience?: string | null
          title_at_work?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      videos: {
        Row: {
          class: string | null
          contact: string | null
          created_at: string | null
          description: string | null
          downloads_count: number | null
          id: string
          level: string | null
          subject: string | null
          subtopic: string | null
          title: string
          topic: string | null
          user_id: string
          video_url: string
          views_count: number | null
        }
        Insert: {
          class?: string | null
          contact?: string | null
          created_at?: string | null
          description?: string | null
          downloads_count?: number | null
          id?: string
          level?: string | null
          subject?: string | null
          subtopic?: string | null
          title: string
          topic?: string | null
          user_id: string
          video_url: string
          views_count?: number | null
        }
        Update: {
          class?: string | null
          contact?: string | null
          created_at?: string | null
          description?: string | null
          downloads_count?: number | null
          id?: string
          level?: string | null
          subject?: string | null
          subtopic?: string | null
          title?: string
          topic?: string | null
          user_id?: string
          video_url?: string
          views_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "videos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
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
