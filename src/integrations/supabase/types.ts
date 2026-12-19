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
      ai_tutor_messages: {
        Row: {
          content: string
          created_at: string
          has_image: boolean | null
          id: string
          image_url: string | null
          is_bookmarked: boolean | null
          role: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          has_image?: boolean | null
          id?: string
          image_url?: string | null
          is_bookmarked?: boolean | null
          role: string
          session_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          has_image?: boolean | null
          id?: string
          image_url?: string | null
          is_bookmarked?: boolean | null
          role?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_tutor_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "ai_tutor_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_tutor_sessions: {
        Row: {
          class_level: string | null
          created_at: string
          id: string
          level: string | null
          mode: string | null
          subject: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          class_level?: string | null
          created_at?: string
          id?: string
          level?: string | null
          mode?: string | null
          subject?: string | null
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          class_level?: string | null
          created_at?: string
          id?: string
          level?: string | null
          mode?: string | null
          subject?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      anthem_comments: {
        Row: {
          anthem_id: string
          body: string
          created_at: string
          id: string
          is_hidden: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anthem_id: string
          body: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          user_id: string
        }
        Update: {
          anthem_id?: string
          body?: string
          created_at?: string
          id?: string
          is_hidden?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anthem_comments_anthem_id_fkey"
            columns: ["anthem_id"]
            isOneToOne: false
            referencedRelation: "anthems"
            referencedColumns: ["id"]
          },
        ]
      }
      anthem_likes: {
        Row: {
          anthem_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anthem_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          anthem_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anthem_likes_anthem_id_fkey"
            columns: ["anthem_id"]
            isOneToOne: false
            referencedRelation: "anthems"
            referencedColumns: ["id"]
          },
        ]
      }
      anthem_saves: {
        Row: {
          anthem_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          anthem_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          anthem_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anthem_saves_anthem_id_fkey"
            columns: ["anthem_id"]
            isOneToOne: false
            referencedRelation: "anthems"
            referencedColumns: ["id"]
          },
        ]
      }
      anthems: {
        Row: {
          audio_url: string
          category: string
          cover_url: string | null
          created_at: string
          downloads_count: number
          duration_seconds: number | null
          id: string
          is_published: boolean
          language: string | null
          likes_count: number
          lyrics: string | null
          meaning: string | null
          region: string | null
          saves_count: number
          shares_count: number
          slug: string | null
          title: string
          translation: string | null
          tribe_or_kingdom: string | null
          updated_at: string
          uploader_id: string | null
          video_url: string | null
          views: number
        }
        ComputedFields: never
        Insert: {
          audio_url: string
          category?: string
          cover_url?: string | null
          created_at?: string
          downloads_count?: number
          duration_seconds?: number | null
          id?: string
          is_published?: boolean
          language?: string | null
          likes_count?: number
          lyrics?: string | null
          meaning?: string | null
          region?: string | null
          saves_count?: number
          shares_count?: number
          slug?: string | null
          title: string
          translation?: string | null
          tribe_or_kingdom?: string | null
          updated_at?: string
          uploader_id?: string | null
          video_url?: string | null
          views?: number
        }
        Update: {
          audio_url?: string
          category?: string
          cover_url?: string | null
          created_at?: string
          downloads_count?: number
          duration_seconds?: number | null
          id?: string
          is_published?: boolean
          language?: string | null
          likes_count?: number
          lyrics?: string | null
          meaning?: string | null
          region?: string | null
          saves_count?: number
          shares_count?: number
          slug?: string | null
          title?: string
          translation?: string | null
          tribe_or_kingdom?: string | null
          updated_at?: string
          uploader_id?: string | null
          video_url?: string | null
          views?: number
        }
        Relationships: []
      }
      blocked_users: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string | null
          id?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string | null
          id?: string
        }
        Relationships: []
      }
      content_engagement_stats: {
        Row: {
          avg_watch_seconds: number
          comments: number
          completion_rate: number
          completions: number
          content_id: string
          content_type: string
          likes: number
          negative_feedback: number
          quick_skips: number
          replays: number
          saves: number
          shares: number
          unique_viewers: number
          updated_at: string
          views: number
        }
        ComputedFields: never
        Insert: {
          avg_watch_seconds?: number
          comments?: number
          completion_rate?: number
          completions?: number
          content_id: string
          content_type: string
          likes?: number
          negative_feedback?: number
          quick_skips?: number
          replays?: number
          saves?: number
          shares?: number
          unique_viewers?: number
          updated_at?: string
          views?: number
        }
        Update: {
          avg_watch_seconds?: number
          comments?: number
          completion_rate?: number
          completions?: number
          content_id?: string
          content_type?: string
          likes?: number
          negative_feedback?: number
          quick_skips?: number
          replays?: number
          saves?: number
          shares?: number
          unique_viewers?: number
          updated_at?: string
          views?: number
        }
        Relationships: []
      }
      content_events: {
        Row: {
          browser: string | null
          city: string | null
          content_id: string
          content_type: string
          country: string | null
          created_at: string
          device: string | null
          event_type: string
          id: string
          os: string | null
          owner_id: string | null
          path: string | null
          position: number | null
          referrer: string | null
          region: string | null
          seconds: number | null
          session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          city?: string | null
          content_id: string
          content_type: string
          country?: string | null
          created_at?: string
          device?: string | null
          event_type: string
          id?: string
          os?: string | null
          owner_id?: string | null
          path?: string | null
          position?: number | null
          referrer?: string | null
          region?: string | null
          seconds?: number | null
          session_id?: string | null
          user_id?: string | null
        }
        Update: {
          browser?: string | null
          city?: string | null
          content_id?: string
          content_type?: string
          country?: string | null
          created_at?: string
          device?: string | null
          event_type?: string
          id?: string
          os?: string | null
          owner_id?: string | null
          path?: string | null
          position?: number | null
          referrer?: string | null
          region?: string | null
          seconds?: number | null
          session_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      content_feedback: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          creator_id: string | null
          feedback: string
          id: string
          reason: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          creator_id?: string | null
          feedback: string
          id?: string
          reason?: string | null
          updated_at?: string
          user_id?: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          creator_id?: string | null
          feedback?: string
          id?: string
          reason?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      conversation_participants: {
        Row: {
          conversation_id: string
          id: string
          is_admin: boolean | null
          is_muted: boolean | null
          joined_at: string | null
          last_read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          id?: string
          is_admin?: boolean | null
          is_muted?: boolean | null
          joined_at?: string | null
          last_read_at?: string | null
          user_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          is_admin?: boolean | null
          is_muted?: boolean | null
          joined_at?: string | null
          last_read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_participants_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          avatar_url: string | null
          created_at: string | null
          created_by: string | null
          dm_pair_key: string | null
          id: string
          is_group: boolean | null
          name: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string | null
          created_by?: string | null
          dm_pair_key?: string | null
          id?: string
          is_group?: boolean | null
          name?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string | null
          created_by?: string | null
          dm_pair_key?: string | null
          id?: string
          is_group?: boolean | null
          name?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      copyright_claims: {
        Row: {
          admin_notes: string | null
          content_id: string
          content_type: string
          created_at: string
          description: string
          id: string
          original_url: string | null
          reporter_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          content_id: string
          content_type: string
          created_at?: string
          description: string
          id?: string
          original_url?: string | null
          reporter_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          content_id?: string
          content_type?: string
          created_at?: string
          description?: string
          id?: string
          original_url?: string | null
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      countries: {
        Row: {
          code: string
          created_at: string
          dial_code: string | null
          display_order: number
          flag_emoji: string | null
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          dial_code?: string | null
          display_order?: number
          flag_emoji?: string | null
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          dial_code?: string | null
          display_order?: number
          flag_emoji?: string | null
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      country_education_levels: {
        Row: {
          country_id: string
          created_at: string
          display_order: number
          education_level: string
          id: string
          is_active: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_id: string
          created_at?: string
          display_order?: number
          education_level: string
          id?: string
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          country_id?: string
          created_at?: string
          display_order?: number
          education_level?: string
          id?: string
          is_active?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "country_education_levels_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "country_education_levels_education_level_fkey"
            columns: ["education_level"]
            isOneToOne: false
            referencedRelation: "education_levels"
            referencedColumns: ["id"]
          },
        ]
      }
      course_certificates: {
        Row: {
          certificate_code: string
          country_name: string | null
          course_id: string
          course_title: string | null
          created_at: string
          curriculum_name: string | null
          id: string
          instructor_name: string | null
          issued_at: string
          learner_id: string
          learner_name: string | null
        }
        ComputedFields: never
        Insert: {
          certificate_code: string
          country_name?: string | null
          course_id: string
          course_title?: string | null
          created_at?: string
          curriculum_name?: string | null
          id?: string
          instructor_name?: string | null
          issued_at?: string
          learner_id: string
          learner_name?: string | null
        }
        Update: {
          certificate_code?: string
          country_name?: string | null
          course_id?: string
          course_title?: string | null
          created_at?: string
          curriculum_name?: string | null
          id?: string
          instructor_name?: string | null
          issued_at?: string
          learner_id?: string
          learner_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_certificates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_enrollments: {
        Row: {
          completed_at: string | null
          course_id: string
          enrolled_at: string
          id: string
          last_lesson_id: string | null
          learner_id: string
          order_id: string | null
          progress_percent: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_id: string
          enrolled_at?: string
          id?: string
          last_lesson_id?: string | null
          learner_id: string
          order_id?: string | null
          progress_percent?: number
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          enrolled_at?: string
          id?: string
          last_lesson_id?: string | null
          learner_id?: string
          order_id?: string | null
          progress_percent?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_enrollments_last_lesson_id_fkey"
            columns: ["last_lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_enrollments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "course_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      course_lessons: {
        Row: {
          content_text: string | null
          course_id: string
          created_at: string
          duration_seconds: number | null
          file_path: string | null
          file_type: string | null
          id: string
          is_preview: boolean
          is_required: boolean
          lesson_type: string
          live_session_id: string | null
          module_id: string | null
          position: number
          title: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          content_text?: string | null
          course_id: string
          created_at?: string
          duration_seconds?: number | null
          file_path?: string | null
          file_type?: string | null
          id?: string
          is_preview?: boolean
          is_required?: boolean
          lesson_type?: string
          live_session_id?: string | null
          module_id?: string | null
          position?: number
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          content_text?: string | null
          course_id?: string
          created_at?: string
          duration_seconds?: number | null
          file_path?: string | null
          file_type?: string | null
          id?: string
          is_preview?: boolean
          is_required?: boolean
          lesson_type?: string
          live_session_id?: string | null
          module_id?: string | null
          position?: number
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_lessons_live_session_id_fkey"
            columns: ["live_session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      course_modules: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          id: string
          position: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          position?: number
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          position?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_orders: {
        Row: {
          amount: number
          course_id: string
          created_at: string
          currency: string
          id: string
          learner_id: string
          reference: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          course_id: string
          created_at?: string
          currency?: string
          id?: string
          learner_id: string
          reference?: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          course_id?: string
          created_at?: string
          currency?: string
          id?: string
          learner_id?: string
          reference?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_orders_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_payments: {
        Row: {
          amount: number
          course_id: string
          created_at: string
          currency: string
          id: string
          is_demo: boolean
          learner_id: string
          order_id: string
          provider: string
          status: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          course_id: string
          created_at?: string
          currency?: string
          id?: string
          is_demo?: boolean
          learner_id: string
          order_id: string
          provider?: string
          status?: string
          verified_at?: string
        }
        Update: {
          amount?: number
          course_id?: string
          created_at?: string
          currency?: string
          id?: string
          is_demo?: boolean
          learner_id?: string
          order_id?: string
          provider?: string
          status?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_payments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "course_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      course_progress: {
        Row: {
          completed: boolean
          completed_at: string | null
          course_id: string
          created_at: string
          id: string
          learner_id: string
          lesson_id: string
          updated_at: string
          watched_seconds: number
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          course_id: string
          created_at?: string
          id?: string
          learner_id: string
          lesson_id: string
          updated_at?: string
          watched_seconds?: number
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          course_id?: string
          created_at?: string
          id?: string
          learner_id?: string
          lesson_id?: string
          updated_at?: string
          watched_seconds?: number
        }
        Relationships: [
          {
            foreignKeyName: "course_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      course_questions: {
        Row: {
          correct_answer: string | null
          created_at: string
          id: string
          options: NonNullable<Json>
          points: number
          position: number
          question: string
          question_type: string
          quiz_id: string
        }
        ComputedFields: never
        Insert: {
          correct_answer?: string | null
          created_at?: string
          id?: string
          options?: NonNullable<Json>
          points?: number
          position?: number
          question: string
          question_type?: string
          quiz_id: string
        }
        Update: {
          correct_answer?: string | null
          created_at?: string
          id?: string
          options?: NonNullable<Json>
          points?: number
          position?: number
          question?: string
          question_type?: string
          quiz_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "course_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      course_quizzes: {
        Row: {
          course_id: string
          created_at: string
          id: string
          instructions: string | null
          is_final: boolean
          lesson_id: string | null
          pass_score: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          instructions?: string | null
          is_final?: boolean
          lesson_id?: string | null
          pass_score?: number
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          instructions?: string | null
          is_final?: boolean
          lesson_id?: string | null
          pass_score?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_quizzes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      course_reviews: {
        Row: {
          course_id: string
          created_at: string
          id: string
          learner_id: string
          rating: number
          review: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          learner_id: string
          rating: number
          review?: string | null
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          learner_id?: string
          rating?: number
          review?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_reviews_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_submissions: {
        Row: {
          answers: NonNullable<Json>
          course_id: string
          created_at: string
          feedback: string | null
          file_path: string | null
          graded_at: string | null
          graded_by: string | null
          id: string
          learner_id: string
          lesson_id: string | null
          max_score: number | null
          passed: boolean | null
          quiz_id: string | null
          score: number | null
          status: string
          submission_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          course_id: string
          created_at?: string
          feedback?: string | null
          file_path?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          learner_id: string
          lesson_id?: string | null
          max_score?: number | null
          passed?: boolean | null
          quiz_id?: string | null
          score?: number | null
          status?: string
          submission_type?: string
          updated_at?: string
        }
        Update: {
          answers?: NonNullable<Json>
          course_id?: string
          created_at?: string
          feedback?: string | null
          file_path?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          learner_id?: string
          lesson_id?: string | null
          max_score?: number | null
          passed?: boolean | null
          quiz_id?: string | null
          score?: number | null
          status?: string
          submission_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_submissions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_submissions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_submissions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "course_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          completion_threshold: number
          country_id: string | null
          course_type: string
          cover_url: string | null
          created_at: string
          currency: string
          curriculum_class_id: string | null
          curriculum_id: string | null
          curriculum_subject_id: string | null
          description: string | null
          difficulty: string | null
          education_level: string | null
          enrollment_count: number
          id: string
          industry: string | null
          language: string | null
          outcome: string | null
          owner_id: string
          price: number
          promo_video_url: string | null
          published_at: string | null
          rating_avg: number
          rating_count: number
          school_id: string | null
          skill: string | null
          status: string
          subtitle: string | null
          target_audience: string | null
          title: string
          updated_at: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          completion_threshold?: number
          country_id?: string | null
          course_type?: string
          cover_url?: string | null
          created_at?: string
          currency?: string
          curriculum_class_id?: string | null
          curriculum_id?: string | null
          curriculum_subject_id?: string | null
          description?: string | null
          difficulty?: string | null
          education_level?: string | null
          enrollment_count?: number
          id?: string
          industry?: string | null
          language?: string | null
          outcome?: string | null
          owner_id: string
          price?: number
          promo_video_url?: string | null
          published_at?: string | null
          rating_avg?: number
          rating_count?: number
          school_id?: string | null
          skill?: string | null
          status?: string
          subtitle?: string | null
          target_audience?: string | null
          title: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          completion_threshold?: number
          country_id?: string | null
          course_type?: string
          cover_url?: string | null
          created_at?: string
          currency?: string
          curriculum_class_id?: string | null
          curriculum_id?: string | null
          curriculum_subject_id?: string | null
          description?: string | null
          difficulty?: string | null
          education_level?: string | null
          enrollment_count?: number
          id?: string
          industry?: string | null
          language?: string | null
          outcome?: string | null
          owner_id?: string
          price?: number
          promo_video_url?: string | null
          published_at?: string | null
          rating_avg?: number
          rating_count?: number
          school_id?: string | null
          skill?: string | null
          status?: string
          subtitle?: string | null
          target_audience?: string | null
          title?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "courses_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_curriculum_class_id_fkey"
            columns: ["curriculum_class_id"]
            isOneToOne: false
            referencedRelation: "curriculum_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_curriculum_subject_id_fkey"
            columns: ["curriculum_subject_id"]
            isOneToOne: false
            referencedRelation: "curriculum_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_education_level_fkey"
            columns: ["education_level"]
            isOneToOne: false
            referencedRelation: "education_levels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_owner_id_profiles_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "courses_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      creator_comment_restrictions: {
        Row: {
          created_at: string
          creator_id: string
          id: string
          normalized_word: string
          updated_at: string
          word: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_id: string
          id?: string
          normalized_word: string
          updated_at?: string
          word: string
        }
        Update: {
          created_at?: string
          creator_id?: string
          id?: string
          normalized_word?: string
          updated_at?: string
          word?: string
        }
        Relationships: []
      }
      curricula: {
        Row: {
          code: string
          country_id: string
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          country_id: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          country_id?: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curricula_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_classes: {
        Row: {
          code: string
          created_at: string
          curriculum_id: string
          display_order: number
          education_level: string
          id: string
          is_active: boolean
          legacy_class_level: string | null
          name: string
          short_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          curriculum_id: string
          display_order?: number
          education_level: string
          id?: string
          is_active?: boolean
          legacy_class_level?: string | null
          name: string
          short_name?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          curriculum_id?: string
          display_order?: number
          education_level?: string
          id?: string
          is_active?: boolean
          legacy_class_level?: string | null
          name?: string
          short_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_classes_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_classes_education_level_fkey"
            columns: ["education_level"]
            isOneToOne: false
            referencedRelation: "education_levels"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_defaults: {
        Row: {
          country_id: string
          created_at: string
          curriculum_id: string
          education_level: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          country_id: string
          created_at?: string
          curriculum_id: string
          education_level: string
          id?: string
          updated_at?: string
        }
        Update: {
          country_id?: string
          created_at?: string
          curriculum_id?: string
          education_level?: string
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_defaults_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_defaults_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_defaults_education_level_fkey"
            columns: ["education_level"]
            isOneToOne: false
            referencedRelation: "education_levels"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_education_levels: {
        Row: {
          created_at: string
          curriculum_id: string
          education_level: string
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          curriculum_id: string
          education_level: string
          id?: string
        }
        Update: {
          created_at?: string
          curriculum_id?: string
          education_level?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_education_levels_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_education_levels_education_level_fkey"
            columns: ["education_level"]
            isOneToOne: false
            referencedRelation: "education_levels"
            referencedColumns: ["id"]
          },
        ]
      }
      curriculum_subjects: {
        Row: {
          code: string | null
          created_at: string
          curriculum_class_id: string
          curriculum_id: string
          display_order: number
          id: string
          is_active: boolean
          name: string
          syllabus_subject_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          curriculum_class_id: string
          curriculum_id: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          syllabus_subject_id?: string | null
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          curriculum_class_id?: string
          curriculum_id?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          syllabus_subject_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "curriculum_subjects_curriculum_class_id_fkey"
            columns: ["curriculum_class_id"]
            isOneToOne: false
            referencedRelation: "curriculum_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_subjects_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "curriculum_subjects_syllabus_subject_id_fkey"
            columns: ["syllabus_subject_id"]
            isOneToOne: false
            referencedRelation: "syllabus_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      device_push_tokens: {
        Row: {
          created_at: string
          id: string
          last_seen_at: string
          platform: string
          token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      downloads: {
        Row: {
          downloaded_at: string | null
          id: string
          resource_id: string | null
          user_id: string | null
        }
        ComputedFields: never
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
      education_levels: {
        Row: {
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id: string
          is_active?: boolean
          name: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      email_verifications: {
        Row: {
          attempt_count: number
          code_hash: string
          created_at: string
          email: string
          expires_at: string
          id: string
          last_sent_at: string
          updated_at: string
          used_at: string | null
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          code_hash: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          last_sent_at?: string
          updated_at?: string
          used_at?: string | null
          user_id: string
          verified_at?: string | null
        }
        Update: {
          attempt_count?: number
          code_hash?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          last_sent_at?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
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
        ComputedFields: never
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
        ComputedFields: never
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
          completed_at: string | null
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
          processing_message: string | null
          quantity: number | null
          status: Database["public"]["Enums"]["order_status"] | null
          total_amount: number | null
          updated_at: string | null
          user_email: string
          user_id: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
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
          processing_message?: string | null
          quantity?: number | null
          status?: Database["public"]["Enums"]["order_status"] | null
          total_amount?: number | null
          updated_at?: string | null
          user_email: string
          user_id: string
          user_name: string
        }
        Update: {
          completed_at?: string | null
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
          processing_message?: string | null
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
            foreignKeyName: "exam_orders_exam_board_id_fkey"
            columns: ["exam_board_id"]
            isOneToOne: false
            referencedRelation: "exam_boards_public"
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
        ComputedFields: never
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
        ComputedFields: never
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
          {
            foreignKeyName: "exams_exam_board_id_fkey"
            columns: ["exam_board_id"]
            isOneToOne: false
            referencedRelation: "exam_boards_public"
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
        ComputedFields: never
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
      job_application_views: {
        Row: {
          application_id: string
          first_viewed_at: string
          id: string
          last_viewed_at: string
          viewer_id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          first_viewed_at?: string
          id?: string
          last_viewed_at?: string
          viewer_id: string
        }
        Update: {
          application_id?: string
          first_viewed_at?: string
          id?: string
          last_viewed_at?: string
          viewer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_application_views_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "job_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      job_applications: {
        Row: {
          applied_at: string | null
          cover_letter: string | null
          cover_letter_url: string | null
          cv_url: string | null
          email: string | null
          employer_reply: string | null
          expected_salary: string | null
          full_name: string | null
          id: string
          job_id: string
          location: string | null
          phone: string | null
          recruiter_notes: string | null
          skills: string | null
          status: string | null
          updated_at: string | null
          user_id: string
          years_experience: string | null
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          cover_letter?: string | null
          cover_letter_url?: string | null
          cv_url?: string | null
          email?: string | null
          employer_reply?: string | null
          expected_salary?: string | null
          full_name?: string | null
          id?: string
          job_id: string
          location?: string | null
          phone?: string | null
          recruiter_notes?: string | null
          skills?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
          years_experience?: string | null
        }
        Update: {
          applied_at?: string | null
          cover_letter?: string | null
          cover_letter_url?: string | null
          cv_url?: string | null
          email?: string | null
          employer_reply?: string | null
          expected_salary?: string | null
          full_name?: string | null
          id?: string
          job_id?: string
          location?: string | null
          phone?: string | null
          recruiter_notes?: string | null
          skills?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
          years_experience?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "job_applications_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      job_categories: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      job_seeker_profiles: {
        Row: {
          bio: string | null
          certificates_urls: string[] | null
          created_at: string | null
          cv_url: string | null
          education_level: string | null
          experience_years: number | null
          id: string
          is_visible: boolean | null
          job_title: string | null
          phone: string | null
          preferred_job_type: string[] | null
          preferred_levels: string[] | null
          preferred_location: string[] | null
          salary_expectation_max: number | null
          salary_expectation_min: number | null
          skills: string[] | null
          teaching_subjects: string[] | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          certificates_urls?: string[] | null
          created_at?: string | null
          cv_url?: string | null
          education_level?: string | null
          experience_years?: number | null
          id?: string
          is_visible?: boolean | null
          job_title?: string | null
          phone?: string | null
          preferred_job_type?: string[] | null
          preferred_levels?: string[] | null
          preferred_location?: string[] | null
          salary_expectation_max?: number | null
          salary_expectation_min?: number | null
          skills?: string[] | null
          teaching_subjects?: string[] | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          bio?: string | null
          certificates_urls?: string[] | null
          created_at?: string | null
          cv_url?: string | null
          education_level?: string | null
          experience_years?: number | null
          id?: string
          is_visible?: boolean | null
          job_title?: string | null
          phone?: string | null
          preferred_job_type?: string[] | null
          preferred_levels?: string[] | null
          preferred_location?: string[] | null
          salary_expectation_max?: number | null
          salary_expectation_min?: number | null
          skills?: string[] | null
          teaching_subjects?: string[] | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      job_subcategories: {
        Row: {
          category_id: string
          created_at: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string | null
          id?: string
          name: string
        }
        Update: {
          category_id?: string
          created_at?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "job_subcategories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "job_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      jobs: {
        Row: {
          application_deadline: string | null
          category_id: string | null
          class_level: string | null
          contact: string | null
          contact_instructions: string | null
          created_at: string | null
          emails: string[] | null
          id: string
          job_description: string
          job_title: string
          job_type: Database["public"]["Enums"]["job_type"] | null
          location: string | null
          phone_numbers: string[] | null
          requirements: string | null
          responsibilities: string | null
          salary_max: number | null
          salary_min: number | null
          salary_scale: string | null
          subcategory_id: string | null
          subject: string | null
          thumbnail_url: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          application_deadline?: string | null
          category_id?: string | null
          class_level?: string | null
          contact?: string | null
          contact_instructions?: string | null
          created_at?: string | null
          emails?: string[] | null
          id?: string
          job_description: string
          job_title: string
          job_type?: Database["public"]["Enums"]["job_type"] | null
          location?: string | null
          phone_numbers?: string[] | null
          requirements?: string | null
          responsibilities?: string | null
          salary_max?: number | null
          salary_min?: number | null
          salary_scale?: string | null
          subcategory_id?: string | null
          subject?: string | null
          thumbnail_url?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          application_deadline?: string | null
          category_id?: string | null
          class_level?: string | null
          contact?: string | null
          contact_instructions?: string | null
          created_at?: string | null
          emails?: string[] | null
          id?: string
          job_description?: string
          job_title?: string
          job_type?: Database["public"]["Enums"]["job_type"] | null
          location?: string | null
          phone_numbers?: string[] | null
          requirements?: string | null
          responsibilities?: string | null
          salary_max?: number | null
          salary_min?: number | null
          salary_scale?: string | null
          subcategory_id?: string | null
          subject?: string | null
          thumbnail_url?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jobs_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "job_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jobs_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "job_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_preferences: {
        Row: {
          additional_class_ids: string[]
          additional_subjects: string[]
          created_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          additional_class_ids?: string[]
          additional_subjects?: string[]
          created_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          additional_class_ids?: string[]
          additional_subjects?: string[]
          created_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      live_attendance: {
        Row: {
          created_at: string | null
          id: string
          joined_at: string | null
          left_at: string | null
          session_id: string
          total_minutes: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          joined_at?: string | null
          left_at?: string | null
          session_id: string
          total_minutes?: number | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          joined_at?: string | null
          left_at?: string | null
          session_id?: string
          total_minutes?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_attendance_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_blocked_users: {
        Row: {
          blocked_by: string | null
          blocked_feature: string
          created_at: string | null
          id: string
          reason: string | null
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          blocked_by?: string | null
          blocked_feature: string
          created_at?: string | null
          id?: string
          reason?: string | null
          session_id: string
          user_id: string
        }
        Update: {
          blocked_by?: string | null
          blocked_feature?: string
          created_at?: string | null
          id?: string
          reason?: string | null
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_blocked_users_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_hands: {
        Row: {
          answered_at: string | null
          created_at: string | null
          id: string
          raised_at: string | null
          session_id: string
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          created_at?: string | null
          id?: string
          raised_at?: string | null
          session_id: string
          status?: string | null
          user_id: string
        }
        Update: {
          answered_at?: string | null
          created_at?: string | null
          id?: string
          raised_at?: string | null
          session_id?: string
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_hands_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_poll_responses: {
        Row: {
          created_at: string | null
          id: string
          poll_id: string
          response: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          poll_id: string
          response: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          poll_id?: string
          response?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_poll_responses_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "live_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      live_polls: {
        Row: {
          created_at: string | null
          ended_at: string | null
          id: string
          is_active: boolean | null
          options: Json | null
          poll_type: string | null
          question: string
          session_id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          ended_at?: string | null
          id?: string
          is_active?: boolean | null
          options?: Json | null
          poll_type?: string | null
          question: string
          session_id: string
          teacher_id: string
        }
        Update: {
          created_at?: string | null
          ended_at?: string | null
          id?: string
          is_active?: boolean | null
          options?: Json | null
          poll_type?: string | null
          question?: string
          session_id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_polls_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_questions: {
        Row: {
          answered_at: string | null
          created_at: string | null
          id: string
          is_pinned: boolean | null
          question: string
          session_id: string
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string | null
          created_at?: string | null
          id?: string
          is_pinned?: boolean | null
          question: string
          session_id: string
          status?: string | null
          user_id: string
        }
        Update: {
          answered_at?: string | null
          created_at?: string | null
          id?: string
          is_pinned?: boolean | null
          question?: string
          session_id?: string
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_questions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_reactions: {
        Row: {
          created_at: string | null
          id: string
          reaction: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          reaction: string
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          reaction?: string
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_reactions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "live_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      live_sessions: {
        Row: {
          class_id: string | null
          class_level: string
          created_at: string | null
          ended_at: string | null
          id: string
          is_active: boolean | null
          restricted_to_school: boolean | null
          room_name: string
          school_id: string | null
          started_at: string | null
          streaming_platform: string | null
          subject: string
          teacher_id: string
          title: string
          viewer_count: number | null
          youtube_video_id: string | null
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          class_level: string
          created_at?: string | null
          ended_at?: string | null
          id?: string
          is_active?: boolean | null
          restricted_to_school?: boolean | null
          room_name: string
          school_id?: string | null
          started_at?: string | null
          streaming_platform?: string | null
          subject: string
          teacher_id: string
          title: string
          viewer_count?: number | null
          youtube_video_id?: string | null
        }
        Update: {
          class_id?: string | null
          class_level?: string
          created_at?: string | null
          ended_at?: string | null
          id?: string
          is_active?: boolean | null
          restricted_to_school?: boolean | null
          room_name?: string
          school_id?: string | null
          started_at?: string | null
          streaming_platform?: string | null
          subject?: string
          teacher_id?: string
          title?: string
          viewer_count?: number | null
          youtube_video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "live_sessions_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "school_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_sessions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_sessions_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media_processing_jobs: {
        Row: {
          completed_at: string | null
          completed_outputs: NonNullable<Json>
          created_at: string
          error_code: string | null
          error_message: string | null
          failed_at: string | null
          id: string
          max_retries: number
          media_id: string
          processing_duration_ms: number | null
          progress: number
          queued_at: string | null
          requested_outputs: NonNullable<Json>
          resource_type: string
          retry_count: number
          school_id: string | null
          source_audio_codec: string | null
          source_bitrate: number | null
          source_bucket: string
          source_duration: number | null
          source_file_size: number | null
          source_fps: number | null
          source_height: number | null
          source_mime_type: string | null
          source_object_key: string
          source_video_codec: string | null
          source_width: number | null
          stage: string
          started_at: string | null
          status: string
          updated_at: string
          user_id: string | null
          worker_job_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_outputs?: NonNullable<Json>
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          failed_at?: string | null
          id?: string
          max_retries?: number
          media_id: string
          processing_duration_ms?: number | null
          progress?: number
          queued_at?: string | null
          requested_outputs?: NonNullable<Json>
          resource_type: string
          retry_count?: number
          school_id?: string | null
          source_audio_codec?: string | null
          source_bitrate?: number | null
          source_bucket: string
          source_duration?: number | null
          source_file_size?: number | null
          source_fps?: number | null
          source_height?: number | null
          source_mime_type?: string | null
          source_object_key: string
          source_video_codec?: string | null
          source_width?: number | null
          stage?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          worker_job_id?: string | null
        }
        Update: {
          completed_at?: string | null
          completed_outputs?: NonNullable<Json>
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          failed_at?: string | null
          id?: string
          max_retries?: number
          media_id?: string
          processing_duration_ms?: number | null
          progress?: number
          queued_at?: string | null
          requested_outputs?: NonNullable<Json>
          resource_type?: string
          retry_count?: number
          school_id?: string | null
          source_audio_codec?: string | null
          source_bitrate?: number | null
          source_bucket?: string
          source_duration?: number | null
          source_file_size?: number | null
          source_fps?: number | null
          source_height?: number | null
          source_mime_type?: string | null
          source_object_key?: string
          source_video_codec?: string | null
          source_width?: number | null
          stage?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          worker_job_id?: string | null
        }
        Relationships: []
      }
      message_reactions: {
        Row: {
          created_at: string | null
          id: string
          message_id: string
          reaction: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          message_id: string
          reaction: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          message_id?: string
          reaction?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_reactions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      message_read_receipts: {
        Row: {
          id: string
          message_id: string
          read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          message_id: string
          read_at?: string | null
          user_id: string
        }
        Update: {
          id?: string
          message_id?: string
          read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_read_receipts_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          content: string
          conversation_id: string | null
          created_at: string | null
          deleted_by: string[] | null
          deleted_for_everyone: boolean | null
          delivered_at: string | null
          edited_at: string | null
          encrypted_content: string | null
          file_name: string | null
          file_size: number | null
          forwarded: boolean
          id: string
          is_encrypted: boolean | null
          is_read: boolean | null
          media_url: string | null
          message_type: string | null
          receiver_id: string
          reply_to_id: string | null
          sender_id: string
          voice_duration: number | null
        }
        ComputedFields: never
        Insert: {
          content: string
          conversation_id?: string | null
          created_at?: string | null
          deleted_by?: string[] | null
          deleted_for_everyone?: boolean | null
          delivered_at?: string | null
          edited_at?: string | null
          encrypted_content?: string | null
          file_name?: string | null
          file_size?: number | null
          forwarded?: boolean
          id?: string
          is_encrypted?: boolean | null
          is_read?: boolean | null
          media_url?: string | null
          message_type?: string | null
          receiver_id: string
          reply_to_id?: string | null
          sender_id: string
          voice_duration?: number | null
        }
        Update: {
          content?: string
          conversation_id?: string | null
          created_at?: string | null
          deleted_by?: string[] | null
          deleted_for_everyone?: boolean | null
          delivered_at?: string | null
          edited_at?: string | null
          encrypted_content?: string | null
          file_name?: string | null
          file_size?: number | null
          forwarded?: boolean
          id?: string
          is_encrypted?: boolean | null
          is_read?: boolean | null
          media_url?: string | null
          message_type?: string | null
          receiver_id?: string
          reply_to_id?: string | null
          sender_id?: string
          voice_duration?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
      organization_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by_user_id: string | null
          created_at: string
          email: string | null
          expires_at: string
          first_name: string | null
          id: string
          invited_by: string | null
          last_name: string | null
          metadata: NonNullable<Json>
          org_id: string
          org_type: string
          phone: string | null
          role: string
          status: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by_user_id?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string
          first_name?: string | null
          id?: string
          invited_by?: string | null
          last_name?: string | null
          metadata?: NonNullable<Json>
          org_id: string
          org_type?: string
          phone?: string | null
          role?: string
          status?: string
          token?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by_user_id?: string | null
          created_at?: string
          email?: string | null
          expires_at?: string
          first_name?: string | null
          id?: string
          invited_by?: string | null
          last_name?: string | null
          metadata?: NonNullable<Json>
          org_id?: string
          org_type?: string
          phone?: string | null
          role?: string
          status?: string
          token?: string
          updated_at?: string
        }
        Relationships: []
      }
      platform_capabilities: {
        Row: {
          capability: string
          created_at: string
          granted_by: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          capability: string
          created_at?: string
          granted_by?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          capability?: string
          created_at?: string
          granted_by?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      platform_communications: {
        Row: {
          created_at: string
          created_by: string | null
          education_level: string | null
          education_levels: string[] | null
          ends_at: string | null
          id: string
          is_active: boolean
          link_url: string | null
          message: string
          priority: Database["public"]["Enums"]["communication_priority"]
          starts_at: string | null
          type: Database["public"]["Enums"]["communication_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          education_level?: string | null
          education_levels?: string[] | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          link_url?: string | null
          message: string
          priority?: Database["public"]["Enums"]["communication_priority"]
          starts_at?: string | null
          type?: Database["public"]["Enums"]["communication_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          education_level?: string | null
          education_levels?: string[] | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          link_url?: string | null
          message?: string
          priority?: Database["public"]["Enums"]["communication_priority"]
          starts_at?: string | null
          type?: Database["public"]["Enums"]["communication_type"]
          updated_at?: string
        }
        Relationships: []
      }
      platform_features: {
        Row: {
          created_at: string
          depends_on: string[]
          description: string | null
          enabled: boolean
          key: string
          label: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          depends_on?: string[]
          description?: string | null
          enabled?: boolean
          key: string
          label?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          created_at?: string
          depends_on?: string[]
          description?: string | null
          enabled?: boolean
          key?: string
          label?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_type: string | null
          avatar_url: string | null
          banner_url: string | null
          bio: string | null
          country_id: string | null
          created_at: string | null
          curriculum_id: string | null
          education_level: string | null
          email: string | null
          facebook: string | null
          first_name: string
          id: string
          instagram: string | null
          is_suspended: boolean
          is_verified: boolean | null
          last_name: string
          linkedin: string | null
          phone: string | null
          qualification: string | null
          school_or_workplace: string | null
          social_links: Json | null
          subject: string | null
          suspended_at: string | null
          teaching_experience: string | null
          theme_preference: string | null
          tiktok: string | null
          title_at_workplace: string | null
          twitter: string | null
          updated_at: string | null
          whatsapp: string | null
          youtube: string | null
        }
        ComputedFields: never
        Insert: {
          account_type?: string | null
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          country_id?: string | null
          created_at?: string | null
          curriculum_id?: string | null
          education_level?: string | null
          email?: string | null
          facebook?: string | null
          first_name: string
          id: string
          instagram?: string | null
          is_suspended?: boolean
          is_verified?: boolean | null
          last_name: string
          linkedin?: string | null
          phone?: string | null
          qualification?: string | null
          school_or_workplace?: string | null
          social_links?: Json | null
          subject?: string | null
          suspended_at?: string | null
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
          account_type?: string | null
          avatar_url?: string | null
          banner_url?: string | null
          bio?: string | null
          country_id?: string | null
          created_at?: string | null
          curriculum_id?: string | null
          education_level?: string | null
          email?: string | null
          facebook?: string | null
          first_name?: string
          id?: string
          instagram?: string | null
          is_suspended?: boolean
          is_verified?: boolean | null
          last_name?: string
          linkedin?: string | null
          phone?: string | null
          qualification?: string | null
          school_or_workplace?: string | null
          social_links?: Json | null
          subject?: string | null
          suspended_at?: string | null
          teaching_experience?: string | null
          theme_preference?: string | null
          tiktok?: string | null
          title_at_workplace?: string | null
          twitter?: string | null
          updated_at?: string | null
          whatsapp?: string | null
          youtube?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_followers: {
        Row: {
          created_at: string | null
          id: string
          provider_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          provider_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          provider_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_followers_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_gallery: {
        Row: {
          created_at: string | null
          description: string | null
          event_name: string | null
          id: string
          media_type: string
          provider_id: string
          title: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          event_name?: string | null
          id?: string
          media_type?: string
          provider_id: string
          title?: string | null
          url: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          event_name?: string | null
          id?: string
          media_type?: string
          provider_id?: string
          title?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_gallery_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_quote_requests: {
        Row: {
          contact_email: string | null
          contact_phone: string | null
          created_at: string | null
          id: string
          message: string
          provider_id: string
          provider_response: string | null
          school_name: string | null
          service_id: string | null
          status: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string | null
          id?: string
          message: string
          provider_id: string
          provider_response?: string | null
          school_name?: string | null
          service_id?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string | null
          id?: string
          message?: string
          provider_id?: string
          provider_response?: string | null
          school_name?: string | null
          service_id?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_quote_requests_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_quote_requests_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "provider_services"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_ratings: {
        Row: {
          created_at: string | null
          id: string
          provider_id: string
          rating: number
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          provider_id: string
          rating: number
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          provider_id?: string
          rating?: number
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_ratings_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_reports: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          provider_id: string
          reason: string
          status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          provider_id: string
          reason: string
          status?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          provider_id?: string
          reason?: string
          status?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_reports_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_reviews: {
        Row: {
          content: string
          created_at: string | null
          id: string
          is_approved: boolean | null
          is_school_verified: boolean | null
          provider_id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          is_approved?: boolean | null
          is_school_verified?: boolean | null
          provider_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          is_approved?: boolean | null
          is_school_verified?: boolean | null
          provider_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "provider_reviews_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_schools_served: {
        Row: {
          created_at: string | null
          id: string
          is_verified: boolean | null
          provider_id: string
          school_name: string
          testimonial: string | null
          year_started: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_verified?: boolean | null
          provider_id: string
          school_name: string
          testimonial?: string | null
          year_started?: number | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_verified?: boolean | null
          provider_id?: string
          school_name?: string
          testimonial?: string | null
          year_started?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_schools_served_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      provider_services: {
        Row: {
          availability: string | null
          category_label: string | null
          created_at: string | null
          delivery_option: string | null
          description: string | null
          education_level: string | null
          education_levels: string[] | null
          id: string
          images: string[] | null
          is_active: boolean | null
          location_coverage: string | null
          name: string
          post_type: string | null
          price: number | null
          price_type: string | null
          pricing_label: string | null
          provider_id: string
          stock_quantity: number | null
          target_audience: string | null
          updated_at: string | null
          view_count: number | null
        }
        ComputedFields: never
        Insert: {
          availability?: string | null
          category_label?: string | null
          created_at?: string | null
          delivery_option?: string | null
          description?: string | null
          education_level?: string | null
          education_levels?: string[] | null
          id?: string
          images?: string[] | null
          is_active?: boolean | null
          location_coverage?: string | null
          name: string
          post_type?: string | null
          price?: number | null
          price_type?: string | null
          pricing_label?: string | null
          provider_id: string
          stock_quantity?: number | null
          target_audience?: string | null
          updated_at?: string | null
          view_count?: number | null
        }
        Update: {
          availability?: string | null
          category_label?: string | null
          created_at?: string | null
          delivery_option?: string | null
          description?: string | null
          education_level?: string | null
          education_levels?: string[] | null
          id?: string
          images?: string[] | null
          is_active?: boolean | null
          location_coverage?: string | null
          name?: string
          post_type?: string | null
          price?: number | null
          price_type?: string | null
          pricing_label?: string | null
          provider_id?: string
          stock_quantity?: number | null
          target_audience?: string | null
          updated_at?: string | null
          view_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "provider_services_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      r2_migration_log: {
        Row: {
          attempts: number
          completed_at: string | null
          content_type: string | null
          created_at: string
          error: string | null
          id: string
          r2_key: string
          size_bytes: number | null
          source_bucket: string
          source_path: string
          started_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          completed_at?: string | null
          content_type?: string | null
          created_at?: string
          error?: string | null
          id?: string
          r2_key: string
          size_bytes?: number | null
          source_bucket: string
          source_path: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          content_type?: string | null
          created_at?: string
          error?: string | null
          id?: string
          r2_key?: string
          size_bytes?: number | null
          source_bucket?: string
          source_path?: string
          started_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      r2_object_owners: {
        Row: {
          bucket: string
          created_at: string
          object_path: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          created_at?: string
          object_path: string
          owner_id: string
        }
        Update: {
          bucket?: string
          created_at?: string
          object_path?: string
          owner_id?: string
        }
        Relationships: []
      }
      recommendation_impressions: {
        Row: {
          content_id: string
          content_type: string
          created_at: string
          id: string
          score: number | null
          surface: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_id: string
          content_type: string
          created_at?: string
          id?: string
          score?: number | null
          surface: string
          user_id?: string
        }
        Update: {
          content_id?: string
          content_type?: string
          created_at?: string
          id?: string
          score?: number | null
          surface?: string
          user_id?: string
        }
        Relationships: []
      }
      resource_attachments: {
        Row: {
          attachment_type: string
          created_at: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          parent_resource_id: string
          sort_order: number
          title: string
          updated_at: string
          uploader_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_type?: string
          created_at?: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          parent_resource_id: string
          sort_order?: number
          title: string
          updated_at?: string
          uploader_id: string
        }
        Update: {
          attachment_type?: string
          created_at?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          parent_resource_id?: string
          sort_order?: number
          title?: string
          updated_at?: string
          uploader_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_attachments_parent_resource_id_fkey"
            columns: ["parent_resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_document_chunks: {
        Row: {
          chunk_index: number
          content: string
          created_at: string
          embedding: number[]
          id: string
          metadata: NonNullable<Json>
          page_end: number
          page_start: number
          resource_document_id: string
          resource_id: string
          word_count: number
        }
        ComputedFields: never
        Insert: {
          chunk_index: number
          content: string
          created_at?: string
          embedding: number[]
          id?: string
          metadata?: NonNullable<Json>
          page_end?: number
          page_start?: number
          resource_document_id: string
          resource_id: string
          word_count?: number
        }
        Update: {
          chunk_index?: number
          content?: string
          created_at?: string
          embedding?: number[]
          id?: string
          metadata?: NonNullable<Json>
          page_end?: number
          page_start?: number
          resource_document_id?: string
          resource_id?: string
          word_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "resource_document_chunks_resource_document_id_fkey"
            columns: ["resource_document_id"]
            isOneToOne: false
            referencedRelation: "resource_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_document_chunks_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_documents: {
        Row: {
          chunk_count: number
          content_hash: string
          created_at: string
          full_text: string | null
          id: string
          indexed_at: string | null
          last_processed_at: string | null
          metadata: NonNullable<Json>
          page_count: number
          parser_version: string
          processing_status: string
          resource_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chunk_count?: number
          content_hash: string
          created_at?: string
          full_text?: string | null
          id?: string
          indexed_at?: string | null
          last_processed_at?: string | null
          metadata?: NonNullable<Json>
          page_count?: number
          parser_version?: string
          processing_status?: string
          resource_id: string
          updated_at?: string
        }
        Update: {
          chunk_count?: number
          content_hash?: string
          created_at?: string
          full_text?: string | null
          id?: string
          indexed_at?: string | null
          last_processed_at?: string | null
          metadata?: NonNullable<Json>
          page_count?: number
          parser_version?: string
          processing_status?: string
          resource_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_documents_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: true
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_likes: {
        Row: {
          created_at: string
          id: string
          resource_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          resource_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          resource_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_likes_resource_id_fkey"
            columns: ["resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_relations: {
        Row: {
          created_at: string
          created_by: string
          from_resource_id: string
          id: string
          relation_type: string
          to_resource_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          from_resource_id: string
          id?: string
          relation_type?: string
          to_resource_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          from_resource_id?: string
          id?: string
          relation_type?: string
          to_resource_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "resource_relations_from_resource_id_fkey"
            columns: ["from_resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resource_relations_to_resource_id_fkey"
            columns: ["to_resource_id"]
            isOneToOne: false
            referencedRelation: "resources"
            referencedColumns: ["id"]
          },
        ]
      }
      resource_type_filters: {
        Row: {
          active: boolean
          applies_to_classes: string[] | null
          created_at: string
          display_order: number
          filter_key: string
          id: string
          option_id: string
          option_name: string
          resource_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          applies_to_classes?: string[] | null
          created_at?: string
          display_order?: number
          filter_key: string
          id?: string
          option_id: string
          option_name: string
          resource_type: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          applies_to_classes?: string[] | null
          created_at?: string
          display_order?: number
          filter_key?: string
          id?: string
          option_id?: string
          option_name?: string
          resource_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      resource_types: {
        Row: {
          active: boolean
          created_at: string
          display_order: number
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          display_order?: number
          id: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_order?: number
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      resources: {
        Row: {
          class_level: Database["public"]["Enums"]["class_level"] | null
          class_levels: string[]
          country_id: string | null
          created_at: string
          curriculum_class_id: string | null
          curriculum_id: string | null
          curriculum_subject_id: string | null
          description: string | null
          download_count: number | null
          download_limit: number | null
          education_level: string | null
          exam_board_id: string | null
          file_path: string
          file_size: number | null
          file_type: string | null
          id: string
          is_free: boolean
          is_public: boolean
          like_count: number | null
          owner_user_id: string | null
          ownership_type: string | null
          paper_category: string | null
          preview_count: number | null
          price: number
          public_library: boolean
          published_as: string
          published_school_id: string | null
          rejection_reason: string | null
          resource_type: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_class_ids: string[]
          share_count: number
          source_name: string | null
          source_ref_id: string | null
          source_type: string | null
          status: string | null
          streams: string[]
          subject: string | null
          subject_id: string | null
          subjects: string[]
          term: string | null
          theme: string | null
          theme_id: string | null
          thumbnail_path: string | null
          title: string
          topic: string | null
          topic_id: string | null
          updated_at: string
          uploaded_by_user_id: string | null
          uploader_id: string | null
        }
        ComputedFields: never
        Insert: {
          class_level?: Database["public"]["Enums"]["class_level"] | null
          class_levels?: string[]
          country_id?: string | null
          created_at?: string
          curriculum_class_id?: string | null
          curriculum_id?: string | null
          curriculum_subject_id?: string | null
          description?: string | null
          download_count?: number | null
          download_limit?: number | null
          education_level?: string | null
          exam_board_id?: string | null
          file_path: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          is_free?: boolean
          is_public?: boolean
          like_count?: number | null
          owner_user_id?: string | null
          ownership_type?: never
          paper_category?: string | null
          preview_count?: number | null
          price?: number
          public_library?: boolean
          published_as?: string
          published_school_id?: string | null
          rejection_reason?: string | null
          resource_type: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_class_ids?: string[]
          share_count?: number
          source_name?: string | null
          source_ref_id?: string | null
          source_type?: string | null
          status?: string | null
          streams?: string[]
          subject?: string | null
          subject_id?: string | null
          subjects?: string[]
          term?: string | null
          theme?: string | null
          theme_id?: string | null
          thumbnail_path?: string | null
          title: string
          topic?: string | null
          topic_id?: string | null
          updated_at?: string
          uploaded_by_user_id?: string | null
          uploader_id?: string | null
        }
        Update: {
          class_level?: Database["public"]["Enums"]["class_level"] | null
          class_levels?: string[]
          country_id?: string | null
          created_at?: string
          curriculum_class_id?: string | null
          curriculum_id?: string | null
          curriculum_subject_id?: string | null
          description?: string | null
          download_count?: number | null
          download_limit?: number | null
          education_level?: string | null
          exam_board_id?: string | null
          file_path?: string
          file_size?: number | null
          file_type?: string | null
          id?: string
          is_free?: boolean
          is_public?: boolean
          like_count?: number | null
          owner_user_id?: string | null
          ownership_type?: never
          paper_category?: string | null
          preview_count?: number | null
          price?: number
          public_library?: boolean
          published_as?: string
          published_school_id?: string | null
          rejection_reason?: string | null
          resource_type?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_class_ids?: string[]
          share_count?: number
          source_name?: string | null
          source_ref_id?: string | null
          source_type?: string | null
          status?: string | null
          streams?: string[]
          subject?: string | null
          subject_id?: string | null
          subjects?: string[]
          term?: string | null
          theme?: string | null
          theme_id?: string | null
          thumbnail_path?: string | null
          title?: string
          topic?: string | null
          topic_id?: string | null
          updated_at?: string
          uploaded_by_user_id?: string | null
          uploader_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "resources_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_curriculum_class_id_fkey"
            columns: ["curriculum_class_id"]
            isOneToOne: false
            referencedRelation: "curriculum_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_curriculum_subject_id_fkey"
            columns: ["curriculum_subject_id"]
            isOneToOne: false
            referencedRelation: "curriculum_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_exam_board_id_fkey"
            columns: ["exam_board_id"]
            isOneToOne: false
            referencedRelation: "exam_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_exam_board_id_fkey"
            columns: ["exam_board_id"]
            isOneToOne: false
            referencedRelation: "exam_boards_public"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_published_school_id_fkey"
            columns: ["published_school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "syllabus_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "syllabus_themes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "resources_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "syllabus_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_jobs: {
        Row: {
          created_at: string | null
          id: string
          job_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          job_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          job_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_jobs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "jobs"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_providers: {
        Row: {
          created_at: string | null
          id: string
          provider_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          provider_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          provider_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_providers_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "service_providers"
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
        ComputedFields: never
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
      saved_schools: {
        Row: {
          created_at: string | null
          id: string
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_schools_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_videos: {
        Row: {
          created_at: string | null
          id: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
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
            foreignKeyName: "saved_videos_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_sessions: {
        Row: {
          class_level: string
          created_at: string | null
          description: string | null
          duration_minutes: number | null
          id: string
          is_cancelled: boolean | null
          is_started: boolean | null
          room_name: string | null
          scheduled_for: string
          subject: string
          teacher_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          class_level: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          is_cancelled?: boolean | null
          is_started?: boolean | null
          room_name?: string | null
          scheduled_for: string
          subject: string
          teacher_id: string
          title: string
        }
        Update: {
          class_level?: string
          created_at?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          is_cancelled?: boolean | null
          is_started?: boolean | null
          room_name?: string | null
          scheduled_for?: string
          subject?: string
          teacher_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_sessions_teacher_id_fkey"
            columns: ["teacher_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      school_academic_calendar: {
        Row: {
          academic_year: string | null
          created_at: string
          description: string | null
          display_order: number
          end_date: string | null
          entry_type: string
          event_date: string | null
          event_description: string | null
          event_title: string | null
          event_type: string | null
          id: string
          is_current: boolean
          school_id: string
          start_date: string | null
          term_name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          academic_year?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          end_date?: string | null
          entry_type?: string
          event_date?: string | null
          event_description?: string | null
          event_title?: string | null
          event_type?: string | null
          id?: string
          is_current?: boolean
          school_id: string
          start_date?: string | null
          term_name?: string | null
          updated_at?: string
        }
        Update: {
          academic_year?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          end_date?: string | null
          entry_type?: string
          event_date?: string | null
          event_description?: string | null
          event_title?: string | null
          event_type?: string | null
          id?: string
          is_current?: boolean
          school_id?: string
          start_date?: string | null
          term_name?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_academic_calendar_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_academics: {
        Row: {
          academic_calendar_link: string | null
          academic_calendar_url: string | null
          academic_year: string | null
          admission_requirements: string | null
          circulars: string[] | null
          created_at: string | null
          fees_structure_url: string | null
          google_maps_link: string | null
          id: string
          learning_approach_summary: string | null
          levels_offered: string | null
          office_days: string | null
          office_hours: string | null
          performance_summary: string | null
          promotion_rate: string | null
          school_id: string
          subjects_offered: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          academic_calendar_link?: string | null
          academic_calendar_url?: string | null
          academic_year?: string | null
          admission_requirements?: string | null
          circulars?: string[] | null
          created_at?: string | null
          fees_structure_url?: string | null
          google_maps_link?: string | null
          id?: string
          learning_approach_summary?: string | null
          levels_offered?: string | null
          office_days?: string | null
          office_hours?: string | null
          performance_summary?: string | null
          promotion_rate?: string | null
          school_id: string
          subjects_offered?: string[] | null
          updated_at?: string | null
        }
        Update: {
          academic_calendar_link?: string | null
          academic_calendar_url?: string | null
          academic_year?: string | null
          admission_requirements?: string | null
          circulars?: string[] | null
          created_at?: string | null
          fees_structure_url?: string | null
          google_maps_link?: string | null
          id?: string
          learning_approach_summary?: string | null
          levels_offered?: string | null
          office_days?: string | null
          office_hours?: string | null
          performance_summary?: string | null
          promotion_rate?: string | null
          school_id?: string
          subjects_offered?: string[] | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_academics_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_activity_logs: {
        Row: {
          activity_type: string
          created_at: string
          description: string | null
          id: string
          metadata: Json | null
          resource_id: string | null
          school_id: string
          user_id: string
          user_type: string
        }
        ComputedFields: never
        Insert: {
          activity_type: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          resource_id?: string | null
          school_id: string
          user_id: string
          user_type?: string
        }
        Update: {
          activity_type?: string
          created_at?: string
          description?: string | null
          id?: string
          metadata?: Json | null
          resource_id?: string | null
          school_id?: string
          user_id?: string
          user_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_activity_logs_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_admin_reports: {
        Row: {
          admin_notes: string | null
          created_at: string
          evidence: string | null
          id: string
          reason: string
          reported_by: string
          reported_user_id: string
          school_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          evidence?: string | null
          id?: string
          reason: string
          reported_by: string
          reported_user_id: string
          school_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          evidence?: string | null
          id?: string
          reason?: string
          reported_by?: string
          reported_user_id?: string
          school_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_admin_reports_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_administration: {
        Row: {
          bio: string | null
          category: string
          created_at: string | null
          department: string | null
          display_order: number | null
          email: string | null
          id: string
          name: string
          office_hours: string | null
          office_location: string | null
          phone: string | null
          photo_url: string | null
          qualifications: string | null
          role: string
          school_id: string
          title: string | null
          years_experience: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          category?: string
          created_at?: string | null
          department?: string | null
          display_order?: number | null
          email?: string | null
          id?: string
          name: string
          office_hours?: string | null
          office_location?: string | null
          phone?: string | null
          photo_url?: string | null
          qualifications?: string | null
          role: string
          school_id: string
          title?: string | null
          years_experience?: string | null
        }
        Update: {
          bio?: string | null
          category?: string
          created_at?: string | null
          department?: string | null
          display_order?: number | null
          email?: string | null
          id?: string
          name?: string
          office_hours?: string | null
          office_location?: string | null
          phone?: string | null
          photo_url?: string | null
          qualifications?: string | null
          role?: string
          school_id?: string
          title?: string | null
          years_experience?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_administration_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_administrators: {
        Row: {
          can_view_activity: boolean
          can_view_reports: boolean
          created_at: string
          email: string | null
          id: string
          is_active: boolean
          name: string
          phone: string | null
          photo_url: string | null
          role_title: string
          school_id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          can_view_activity?: boolean
          can_view_reports?: boolean
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name: string
          phone?: string | null
          photo_url?: string | null
          role_title?: string
          school_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          can_view_activity?: boolean
          can_view_reports?: boolean
          created_at?: string
          email?: string | null
          id?: string
          is_active?: boolean
          name?: string
          phone?: string | null
          photo_url?: string | null
          role_title?: string
          school_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_administrators_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_admission_requirements: {
        Row: {
          created_at: string
          display_order: number
          id: string
          is_required: boolean
          name: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          is_required?: boolean
          name: string
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          is_required?: boolean
          name?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_admission_requirements_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_applications: {
        Row: {
          admin_notes: string | null
          applying_for_class: string
          created_at: string
          id: string
          parent_address: string | null
          parent_email: string | null
          parent_name: string
          parent_phone: string
          previous_school: string | null
          reason_for_joining: string | null
          school_id: string
          status: string
          student_dob: string | null
          student_gender: string | null
          student_name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          applying_for_class: string
          created_at?: string
          id?: string
          parent_address?: string | null
          parent_email?: string | null
          parent_name: string
          parent_phone: string
          previous_school?: string | null
          reason_for_joining?: string | null
          school_id: string
          status?: string
          student_dob?: string | null
          student_gender?: string | null
          student_name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_notes?: string | null
          applying_for_class?: string
          created_at?: string
          id?: string
          parent_address?: string | null
          parent_email?: string | null
          parent_name?: string
          parent_phone?: string
          previous_school?: string | null
          reason_for_joining?: string | null
          school_id?: string
          status?: string
          student_dob?: string | null
          student_gender?: string | null
          student_name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_applications_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_classes: {
        Row: {
          class_level: string | null
          class_teacher_id: string | null
          created_at: string
          curriculum_class_id: string | null
          curriculum_id: string | null
          description: string | null
          id: string
          level: string | null
          name: string
          school_id: string
          stream: string | null
          streams: string[]
          subject_ids: string[]
        }
        ComputedFields: never
        Insert: {
          class_level?: string | null
          class_teacher_id?: string | null
          created_at?: string
          curriculum_class_id?: string | null
          curriculum_id?: string | null
          description?: string | null
          id?: string
          level?: string | null
          name: string
          school_id: string
          stream?: string | null
          streams?: string[]
          subject_ids?: string[]
        }
        Update: {
          class_level?: string | null
          class_teacher_id?: string | null
          created_at?: string
          curriculum_class_id?: string | null
          curriculum_id?: string | null
          description?: string | null
          id?: string
          level?: string | null
          name?: string
          school_id?: string
          stream?: string | null
          streams?: string[]
          subject_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "school_classes_curriculum_class_id_fkey"
            columns: ["curriculum_class_id"]
            isOneToOne: false
            referencedRelation: "curriculum_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_classes_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_classes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_core_values: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          icon: string | null
          id: string
          school_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          school_id: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          school_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_core_values_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_curricula: {
        Row: {
          created_at: string
          curriculum_id: string
          id: string
          is_primary: boolean
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          curriculum_id: string
          id?: string
          is_primary?: boolean
          school_id: string
        }
        Update: {
          created_at?: string
          curriculum_id?: string
          id?: string
          is_primary?: boolean
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_curricula_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_curricula_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_departments: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          email: string | null
          head_name: string | null
          id: string
          name: string
          phone: string | null
          school_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          email?: string | null
          head_name?: string | null
          id?: string
          name: string
          phone?: string | null
          school_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          email?: string | null
          head_name?: string | null
          id?: string
          name?: string
          phone?: string | null
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_departments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_downloads: {
        Row: {
          category: string | null
          created_at: string
          display_order: number
          file_name: string | null
          file_path: string | null
          file_size: number | null
          file_url: string
          id: string
          is_downloadable: boolean
          mime_type: string | null
          school_id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          display_order?: number
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          file_url: string
          id?: string
          is_downloadable?: boolean
          mime_type?: string | null
          school_id: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          display_order?: number
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          file_url?: string
          id?: string
          is_downloadable?: boolean
          mime_type?: string | null
          school_id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_downloads_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_facilities: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          icon: string | null
          id: string
          name: string
          school_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          name: string
          school_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          name?: string
          school_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_facilities_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_followers: {
        Row: {
          created_at: string | null
          id: string
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          school_id: string
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_followers_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_learner_enrollment_events: {
        Row: {
          actor_id: string | null
          class_id: string | null
          class_name: string | null
          created_at: string
          effective_at: string
          enrollment_id: string | null
          event_type: string
          from_mode: string | null
          from_status: string | null
          id: string
          learner_user_id: string | null
          note: string | null
          school_id: string
          stream: string | null
          to_mode: string | null
          to_status: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          class_id?: string | null
          class_name?: string | null
          created_at?: string
          effective_at?: string
          enrollment_id?: string | null
          event_type: string
          from_mode?: string | null
          from_status?: string | null
          id?: string
          learner_user_id?: string | null
          note?: string | null
          school_id: string
          stream?: string | null
          to_mode?: string | null
          to_status?: string | null
        }
        Update: {
          actor_id?: string | null
          class_id?: string | null
          class_name?: string | null
          created_at?: string
          effective_at?: string
          enrollment_id?: string | null
          event_type?: string
          from_mode?: string | null
          from_status?: string | null
          id?: string
          learner_user_id?: string | null
          note?: string | null
          school_id?: string
          stream?: string | null
          to_mode?: string | null
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_learner_enrollment_events_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "school_learners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_learner_enrollment_events_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_learners: {
        Row: {
          application_id: string | null
          approved_at: string | null
          approved_by: string | null
          auth_user_id: string | null
          class_id: string | null
          class_name: string | null
          created_at: string
          curriculum_id: string | null
          ended_at: string | null
          enrollment_type: string
          full_name: string
          gender: string | null
          id: string
          invitation_id: string | null
          learner_uid: string | null
          learning_mode: string
          level: string | null
          mode_started_at: string | null
          parent_contact: string | null
          rejection_reason: string | null
          request_note: string | null
          requested_at: string | null
          requested_mode: string | null
          school_id: string
          secret_code: string
          status: string
          stream: string | null
          subject_ids: string[]
          updated_at: string
          user_id: string | null
          verification_note: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          auth_user_id?: string | null
          class_id?: string | null
          class_name?: string | null
          created_at?: string
          curriculum_id?: string | null
          ended_at?: string | null
          enrollment_type?: string
          full_name: string
          gender?: string | null
          id?: string
          invitation_id?: string | null
          learner_uid?: string | null
          learning_mode?: string
          level?: string | null
          mode_started_at?: string | null
          parent_contact?: string | null
          rejection_reason?: string | null
          request_note?: string | null
          requested_at?: string | null
          requested_mode?: string | null
          school_id: string
          secret_code: string
          status?: string
          stream?: string | null
          subject_ids?: string[]
          updated_at?: string
          user_id?: string | null
          verification_note?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          application_id?: string | null
          approved_at?: string | null
          approved_by?: string | null
          auth_user_id?: string | null
          class_id?: string | null
          class_name?: string | null
          created_at?: string
          curriculum_id?: string | null
          ended_at?: string | null
          enrollment_type?: string
          full_name?: string
          gender?: string | null
          id?: string
          invitation_id?: string | null
          learner_uid?: string | null
          learning_mode?: string
          level?: string | null
          mode_started_at?: string | null
          parent_contact?: string | null
          rejection_reason?: string | null
          request_note?: string | null
          requested_at?: string | null
          requested_mode?: string | null
          school_id?: string
          secret_code?: string
          status?: string
          stream?: string | null
          subject_ids?: string[]
          updated_at?: string
          user_id?: string | null
          verification_note?: string | null
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_learners_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "school_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_learners_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_learners_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_learning_approaches: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          icon: string | null
          id: string
          is_active: boolean
          school_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          school_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          school_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_learning_approaches_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_media: {
        Row: {
          album: string | null
          category: string
          class_id: string | null
          cover_url: string | null
          created_at: string | null
          description: string | null
          download_count: number
          event_date: string | null
          event_name: string | null
          id: string
          image_path: string | null
          is_downloadable: boolean
          is_featured: boolean
          is_public: boolean
          likes_count: number
          media_type: string
          owner_user_id: string | null
          school_id: string
          share_count: number
          sort_order: number
          tags: string[]
          title: string | null
          updated_at: string
          url: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          album?: string | null
          category?: string
          class_id?: string | null
          cover_url?: string | null
          created_at?: string | null
          description?: string | null
          download_count?: number
          event_date?: string | null
          event_name?: string | null
          id?: string
          image_path?: string | null
          is_downloadable?: boolean
          is_featured?: boolean
          is_public?: boolean
          likes_count?: number
          media_type: string
          owner_user_id?: string | null
          school_id: string
          share_count?: number
          sort_order?: number
          tags?: string[]
          title?: string | null
          updated_at?: string
          url: string
          view_count?: number
        }
        Update: {
          album?: string | null
          category?: string
          class_id?: string | null
          cover_url?: string | null
          created_at?: string | null
          description?: string | null
          download_count?: number
          event_date?: string | null
          event_name?: string | null
          id?: string
          image_path?: string | null
          is_downloadable?: boolean
          is_featured?: boolean
          is_public?: boolean
          likes_count?: number
          media_type?: string
          owner_user_id?: string | null
          school_id?: string
          share_count?: number
          sort_order?: number
          tags?: string[]
          title?: string | null
          updated_at?: string
          url?: string
          view_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "school_media_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_media_likes: {
        Row: {
          created_at: string
          id: string
          media_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          media_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          media_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_media_likes_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "school_media"
            referencedColumns: ["id"]
          },
        ]
      }
      school_member_appeals: {
        Row: {
          admin_response: string | null
          created_at: string
          id: string
          member_type: string
          message: string
          reviewed_at: string | null
          reviewed_by: string | null
          school_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_response?: string | null
          created_at?: string
          id?: string
          member_type?: string
          message: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_response?: string | null
          created_at?: string
          id?: string
          member_type?: string
          message?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_member_appeals_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_member_restrictions: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          reason: string | null
          restricted_by: string
          restriction_type: string
          school_id: string
          updated_at: string
          user_id: string
          user_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          reason?: string | null
          restricted_by: string
          restriction_type: string
          school_id: string
          updated_at?: string
          user_id: string
          user_type?: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          reason?: string | null
          restricted_by?: string
          restriction_type?: string
          school_id?: string
          updated_at?: string
          user_id?: string
          user_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_member_restrictions_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_members: {
        Row: {
          created_at: string
          id: string
          role: string
          school_id: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          school_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          school_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_members_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_quiz_attempts: {
        Row: {
          answers: NonNullable<Json>
          completed_at: string | null
          created_at: string | null
          id: string
          learner_id: string
          percentage: number | null
          quiz_id: string
          score: number | null
          started_at: string | null
          time_spent_seconds: number | null
          total_marks: number | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string | null
          id?: string
          learner_id: string
          percentage?: number | null
          quiz_id: string
          score?: number | null
          started_at?: string | null
          time_spent_seconds?: number | null
          total_marks?: number | null
        }
        Update: {
          answers?: NonNullable<Json>
          completed_at?: string | null
          created_at?: string | null
          id?: string
          learner_id?: string
          percentage?: number | null
          quiz_id?: string
          score?: number | null
          started_at?: string | null
          time_spent_seconds?: number | null
          total_marks?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "school_quiz_attempts_learner_id_fkey"
            columns: ["learner_id"]
            isOneToOne: false
            referencedRelation: "school_learners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "school_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      school_quizzes: {
        Row: {
          assessment_format: string
          attachment_name: string | null
          attachment_path: string | null
          attempt_count: number | null
          class_id: string | null
          class_level: string | null
          class_name: string | null
          created_at: string | null
          description: string | null
          due_at: string | null
          id: string
          instructions: string | null
          is_active: boolean | null
          is_public: boolean | null
          questions: NonNullable<Json>
          quiz_type: string
          school_id: string
          subject: string | null
          subject_id: string | null
          target_audience: string
          teacher_id: string | null
          term: string | null
          theme: string | null
          theme_id: string | null
          time_limit_minutes: number | null
          title: string
          topic: string | null
          topic_id: string | null
          total_marks: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assessment_format?: string
          attachment_name?: string | null
          attachment_path?: string | null
          attempt_count?: number | null
          class_id?: string | null
          class_level?: string | null
          class_name?: string | null
          created_at?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          instructions?: string | null
          is_active?: boolean | null
          is_public?: boolean | null
          questions?: NonNullable<Json>
          quiz_type?: string
          school_id: string
          subject?: string | null
          subject_id?: string | null
          target_audience?: string
          teacher_id?: string | null
          term?: string | null
          theme?: string | null
          theme_id?: string | null
          time_limit_minutes?: number | null
          title: string
          topic?: string | null
          topic_id?: string | null
          total_marks?: number | null
          updated_at?: string | null
        }
        Update: {
          assessment_format?: string
          attachment_name?: string | null
          attachment_path?: string | null
          attempt_count?: number | null
          class_id?: string | null
          class_level?: string | null
          class_name?: string | null
          created_at?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          instructions?: string | null
          is_active?: boolean | null
          is_public?: boolean | null
          questions?: NonNullable<Json>
          quiz_type?: string
          school_id?: string
          subject?: string | null
          subject_id?: string | null
          target_audience?: string
          teacher_id?: string | null
          term?: string | null
          theme?: string | null
          theme_id?: string | null
          time_limit_minutes?: number | null
          title?: string
          topic?: string | null
          topic_id?: string | null
          total_marks?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_quizzes_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "school_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_quizzes_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_quizzes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "syllabus_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_quizzes_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "syllabus_themes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_quizzes_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "syllabus_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      school_ratings: {
        Row: {
          created_at: string | null
          id: string
          rating: number
          school_id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          rating: number
          school_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          rating?: number
          school_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_ratings_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_resources: {
        Row: {
          class_id: string | null
          class_name: string | null
          content: string | null
          created_at: string | null
          description: string | null
          download_count: number | null
          education_level: string | null
          file_path: string | null
          file_size: number | null
          file_type: string | null
          id: string
          is_free: boolean | null
          is_public: boolean | null
          paper_category: string | null
          preview_count: number
          price: number | null
          resource_type: string
          school_id: string
          share_count: number
          stream: string | null
          subject: string | null
          teacher_id: string | null
          term: string | null
          theme: string | null
          thumbnail_path: string | null
          title: string
          topic: string | null
          updated_at: string | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          class_id?: string | null
          class_name?: string | null
          content?: string | null
          created_at?: string | null
          description?: string | null
          download_count?: number | null
          education_level?: string | null
          file_path?: string | null
          file_size?: number | null
          file_type?: string | null
          id?: string
          is_free?: boolean | null
          is_public?: boolean | null
          paper_category?: string | null
          preview_count?: number
          price?: number | null
          resource_type?: string
          school_id: string
          share_count?: number
          stream?: string | null
          subject?: string | null
          teacher_id?: string | null
          term?: string | null
          theme?: string | null
          thumbnail_path?: string | null
          title: string
          topic?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Update: {
          class_id?: string | null
          class_name?: string | null
          content?: string | null
          created_at?: string | null
          description?: string | null
          download_count?: number | null
          education_level?: string | null
          file_path?: string | null
          file_size?: number | null
          file_type?: string | null
          id?: string
          is_free?: boolean | null
          is_public?: boolean | null
          paper_category?: string | null
          preview_count?: number
          price?: number | null
          resource_type?: string
          school_id?: string
          share_count?: number
          stream?: string | null
          subject?: string | null
          teacher_id?: string | null
          term?: string | null
          theme?: string | null
          thumbnail_path?: string | null
          title?: string
          topic?: string | null
          updated_at?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_resources_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "school_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_resources_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_review_likes: {
        Row: {
          created_at: string
          id: string
          review_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          review_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          review_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_review_likes_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "school_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      school_review_replies: {
        Row: {
          content: string
          created_at: string
          id: string
          review_id: string
          school_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          review_id: string
          school_id: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          review_id?: string
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_review_replies_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "school_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      school_reviews: {
        Row: {
          content: string
          created_at: string | null
          id: string
          is_approved: boolean | null
          school_id: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          is_approved?: boolean | null
          school_id: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          is_approved?: boolean | null
          school_id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_reviews_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_subjects: {
        Row: {
          created_at: string
          curriculum_id: string | null
          curriculum_subject_id: string | null
          display_order: number
          icon: string | null
          id: string
          is_active: boolean
          name: string
          school_id: string
          source: string
          syllabus_subject_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          curriculum_id?: string | null
          curriculum_subject_id?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          school_id: string
          source?: string
          syllabus_subject_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          curriculum_id?: string | null
          curriculum_subject_id?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          school_id?: string
          source?: string
          syllabus_subject_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_subjects_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_subjects_curriculum_subject_id_fkey"
            columns: ["curriculum_subject_id"]
            isOneToOne: false
            referencedRelation: "curriculum_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_subjects_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_teacher_employments: {
        Row: {
          class_assignments: NonNullable<Json>
          class_names: string[]
          created_at: string
          curriculum_ids: string[]
          department: string | null
          ended_at: string | null
          id: string
          invitation_id: string | null
          invited_by: string | null
          qualification: string | null
          role_title: string | null
          school_id: string
          started_at: string | null
          status: string
          streams: string[]
          subjects: string[] | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          class_assignments?: NonNullable<Json>
          class_names?: string[]
          created_at?: string
          curriculum_ids?: string[]
          department?: string | null
          ended_at?: string | null
          id?: string
          invitation_id?: string | null
          invited_by?: string | null
          qualification?: string | null
          role_title?: string | null
          school_id: string
          started_at?: string | null
          status?: string
          streams?: string[]
          subjects?: string[] | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          class_assignments?: NonNullable<Json>
          class_names?: string[]
          created_at?: string
          curriculum_ids?: string[]
          department?: string | null
          ended_at?: string | null
          id?: string
          invitation_id?: string | null
          invited_by?: string | null
          qualification?: string | null
          role_title?: string | null
          school_id?: string
          started_at?: string | null
          status?: string
          streams?: string[]
          subjects?: string[] | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_teacher_employments_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "organization_invitations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_teacher_employments_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_teachers: {
        Row: {
          class_assignments: NonNullable<Json>
          class_ids: string[] | null
          class_names: string[] | null
          created_at: string
          display_title: string | null
          email: string | null
          full_name: string
          id: string
          phone: string | null
          photo_url: string | null
          school_id: string
          secret_code: string | null
          status: string
          subjects: string[] | null
          teacher_uid: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          class_assignments?: NonNullable<Json>
          class_ids?: string[] | null
          class_names?: string[] | null
          created_at?: string
          display_title?: string | null
          email?: string | null
          full_name: string
          id?: string
          phone?: string | null
          photo_url?: string | null
          school_id: string
          secret_code?: string | null
          status?: string
          subjects?: string[] | null
          teacher_uid?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          class_assignments?: NonNullable<Json>
          class_ids?: string[] | null
          class_names?: string[] | null
          created_at?: string
          display_title?: string | null
          email?: string | null
          full_name?: string
          id?: string
          phone?: string | null
          photo_url?: string | null
          school_id?: string
          secret_code?: string | null
          status?: string
          subjects?: string[] | null
          teacher_uid?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_teachers_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_uneb_results: {
        Row: {
          candidates: number
          created_at: string
          div_u: number
          div1: number
          div2: number
          div3: number
          div4: number
          grade_a: number
          grade_b: number
          grade_c: number
          grade_d: number
          grade_e: number
          grade_f: number
          id: string
          level: string
          pass_rate: number | null
          remarks: string | null
          school_id: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          candidates?: number
          created_at?: string
          div_u?: number
          div1?: number
          div2?: number
          div3?: number
          div4?: number
          grade_a?: number
          grade_b?: number
          grade_c?: number
          grade_d?: number
          grade_e?: number
          grade_f?: number
          id?: string
          level: string
          pass_rate?: number | null
          remarks?: string | null
          school_id: string
          updated_at?: string
          year: number
        }
        Update: {
          candidates?: number
          created_at?: string
          div_u?: number
          div1?: number
          div2?: number
          div3?: number
          div4?: number
          grade_a?: number
          grade_b?: number
          grade_c?: number
          grade_d?: number
          grade_e?: number
          grade_f?: number
          id?: string
          level?: string
          pass_rate?: number | null
          remarks?: string | null
          school_id?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "school_uneb_results_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_updates: {
        Row: {
          content: string
          created_at: string | null
          event_date: string | null
          event_end_date: string | null
          event_location: string | null
          event_time: string | null
          id: string
          image_path: string | null
          image_url: string | null
          is_published: boolean | null
          school_id: string
          title: string
          update_type: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          event_date?: string | null
          event_end_date?: string | null
          event_location?: string | null
          event_time?: string | null
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_published?: boolean | null
          school_id: string
          title: string
          update_type: string
          updated_at?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          event_date?: string | null
          event_end_date?: string | null
          event_location?: string | null
          event_time?: string | null
          id?: string
          image_path?: string | null
          image_url?: string | null
          is_published?: boolean | null
          school_id?: string
          title?: string
          update_type?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_updates_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          about: string | null
          address: string | null
          admin_intro: string | null
          boarding_type: string | null
          category: Database["public"]["Enums"]["school_category"]
          country_id: string | null
          cover_image_url: string | null
          created_at: string | null
          curriculum: Database["public"]["Enums"]["curriculum_type"]
          description: string | null
          district: string
          education_level: string | null
          education_levels: string[] | null
          email: string | null
          facebook: string | null
          facilities: string | null
          gender_type: string | null
          head_teacher_message: string | null
          head_teacher_photo_url: string | null
          hero_academics_image_url: string | null
          hero_academics_message: string | null
          hero_academics_title: string | null
          hero_administration_image_url: string | null
          hero_administration_message: string | null
          hero_administration_title: string | null
          hero_home_image_url: string | null
          hero_home_message: string | null
          hero_home_title: string | null
          hero_updates_image_url: string | null
          hero_updates_message: string | null
          hero_updates_title: string | null
          history: string | null
          id: string
          instagram: string | null
          intro_video_path: string | null
          intro_video_thumbnail_path: string | null
          intro_video_thumbnail_url: string | null
          intro_video_url: string | null
          is_active: boolean | null
          is_verified: boolean | null
          location_lat: number | null
          location_lng: number | null
          logo_url: string | null
          mission: string | null
          motto: string | null
          name: string
          office_hours: string | null
          operating_category: string | null
          owner_id: string
          phone: string | null
          postal_address: string | null
          rejection_reason: string | null
          school_code: string | null
          share_count: number
          slug: string
          status: string
          twitter: string | null
          updated_at: string | null
          view_count: number | null
          vision: string | null
          website: string | null
          whatsapp: string | null
          youtube: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          address?: string | null
          admin_intro?: string | null
          boarding_type?: string | null
          category: Database["public"]["Enums"]["school_category"]
          country_id?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          curriculum: Database["public"]["Enums"]["curriculum_type"]
          description?: string | null
          district: string
          education_level?: string | null
          education_levels?: string[] | null
          email?: string | null
          facebook?: string | null
          facilities?: string | null
          gender_type?: string | null
          head_teacher_message?: string | null
          head_teacher_photo_url?: string | null
          hero_academics_image_url?: string | null
          hero_academics_message?: string | null
          hero_academics_title?: string | null
          hero_administration_image_url?: string | null
          hero_administration_message?: string | null
          hero_administration_title?: string | null
          hero_home_image_url?: string | null
          hero_home_message?: string | null
          hero_home_title?: string | null
          hero_updates_image_url?: string | null
          hero_updates_message?: string | null
          hero_updates_title?: string | null
          history?: string | null
          id?: string
          instagram?: string | null
          intro_video_path?: string | null
          intro_video_thumbnail_path?: string | null
          intro_video_thumbnail_url?: string | null
          intro_video_url?: string | null
          is_active?: boolean | null
          is_verified?: boolean | null
          location_lat?: number | null
          location_lng?: number | null
          logo_url?: string | null
          mission?: string | null
          motto?: string | null
          name: string
          office_hours?: string | null
          operating_category?: string | null
          owner_id: string
          phone?: string | null
          postal_address?: string | null
          rejection_reason?: string | null
          school_code?: string | null
          share_count?: number
          slug: string
          status?: string
          twitter?: string | null
          updated_at?: string | null
          view_count?: number | null
          vision?: string | null
          website?: string | null
          whatsapp?: string | null
          youtube?: string | null
        }
        Update: {
          about?: string | null
          address?: string | null
          admin_intro?: string | null
          boarding_type?: string | null
          category?: Database["public"]["Enums"]["school_category"]
          country_id?: string | null
          cover_image_url?: string | null
          created_at?: string | null
          curriculum?: Database["public"]["Enums"]["curriculum_type"]
          description?: string | null
          district?: string
          education_level?: string | null
          education_levels?: string[] | null
          email?: string | null
          facebook?: string | null
          facilities?: string | null
          gender_type?: string | null
          head_teacher_message?: string | null
          head_teacher_photo_url?: string | null
          hero_academics_image_url?: string | null
          hero_academics_message?: string | null
          hero_academics_title?: string | null
          hero_administration_image_url?: string | null
          hero_administration_message?: string | null
          hero_administration_title?: string | null
          hero_home_image_url?: string | null
          hero_home_message?: string | null
          hero_home_title?: string | null
          hero_updates_image_url?: string | null
          hero_updates_message?: string | null
          hero_updates_title?: string | null
          history?: string | null
          id?: string
          instagram?: string | null
          intro_video_path?: string | null
          intro_video_thumbnail_path?: string | null
          intro_video_thumbnail_url?: string | null
          intro_video_url?: string | null
          is_active?: boolean | null
          is_verified?: boolean | null
          location_lat?: number | null
          location_lng?: number | null
          logo_url?: string | null
          mission?: string | null
          motto?: string | null
          name?: string
          office_hours?: string | null
          operating_category?: string | null
          owner_id?: string
          phone?: string | null
          postal_address?: string | null
          rejection_reason?: string | null
          school_code?: string | null
          share_count?: number
          slug?: string
          status?: string
          twitter?: string | null
          updated_at?: string | null
          view_count?: number | null
          vision?: string | null
          website?: string | null
          whatsapp?: string | null
          youtube?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schools_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
        ]
      }
      service_categories: {
        Row: {
          created_at: string | null
          icon: string | null
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          icon?: string | null
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string | null
          icon?: string | null
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
      service_providers: {
        Row: {
          address: string | null
          admin_notes: string | null
          business_name: string
          category_id: string
          cover_image_url: string | null
          created_at: string | null
          description: string | null
          district: string
          education_level: string | null
          education_levels: string[] | null
          email: string | null
          followers_count: number | null
          id: string
          is_active: boolean | null
          is_verified: boolean | null
          location_lat: number | null
          location_lng: number | null
          logo_url: string | null
          phone: string | null
          serves_primary: boolean | null
          serves_secondary: boolean | null
          slug: string
          status: string | null
          subcategory_id: string | null
          updated_at: string | null
          user_id: string
          view_count: number | null
          website: string | null
          whatsapp: string | null
          working_hours: string | null
          years_experience: number | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          admin_notes?: string | null
          business_name: string
          category_id: string
          cover_image_url?: string | null
          created_at?: string | null
          description?: string | null
          district: string
          education_level?: string | null
          education_levels?: string[] | null
          email?: string | null
          followers_count?: number | null
          id?: string
          is_active?: boolean | null
          is_verified?: boolean | null
          location_lat?: number | null
          location_lng?: number | null
          logo_url?: string | null
          phone?: string | null
          serves_primary?: boolean | null
          serves_secondary?: boolean | null
          slug: string
          status?: string | null
          subcategory_id?: string | null
          updated_at?: string | null
          user_id: string
          view_count?: number | null
          website?: string | null
          whatsapp?: string | null
          working_hours?: string | null
          years_experience?: number | null
        }
        Update: {
          address?: string | null
          admin_notes?: string | null
          business_name?: string
          category_id?: string
          cover_image_url?: string | null
          created_at?: string | null
          description?: string | null
          district?: string
          education_level?: string | null
          education_levels?: string[] | null
          email?: string | null
          followers_count?: number | null
          id?: string
          is_active?: boolean | null
          is_verified?: boolean | null
          location_lat?: number | null
          location_lng?: number | null
          logo_url?: string | null
          phone?: string | null
          serves_primary?: boolean | null
          serves_secondary?: boolean | null
          slug?: string
          status?: string | null
          subcategory_id?: string | null
          updated_at?: string | null
          user_id?: string
          view_count?: number | null
          website?: string | null
          whatsapp?: string | null
          working_hours?: string | null
          years_experience?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "service_providers_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_providers_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "service_subcategories"
            referencedColumns: ["id"]
          },
        ]
      }
      service_subcategories: {
        Row: {
          category_id: string
          created_at: string | null
          id: string
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string | null
          id?: string
          name: string
          slug: string
        }
        Update: {
          category_id?: string
          created_at?: string | null
          id?: string
          name?: string
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_subcategories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "service_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      syllabus_subjects: {
        Row: {
          class_level: string
          created_at: string
          display_order: number
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_level: string
          created_at?: string
          display_order?: number
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          class_level?: string
          created_at?: string
          display_order?: number
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      syllabus_themes: {
        Row: {
          created_at: string
          display_order: number
          id: string
          name: string
          subject_id: string
          term: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          name: string
          subject_id: string
          term: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          name?: string
          subject_id?: string
          term?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "syllabus_themes_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "syllabus_subjects"
            referencedColumns: ["id"]
          },
        ]
      }
      syllabus_topics: {
        Row: {
          created_at: string
          display_order: number
          id: string
          name: string
          subject_id: string
          term: string
          theme_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          name: string
          subject_id: string
          term: string
          theme_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          name?: string
          subject_id?: string
          term?: string
          theme_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "syllabus_topics_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "syllabus_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "syllabus_topics_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "syllabus_themes"
            referencedColumns: ["id"]
          },
        ]
      }
      typing_indicators: {
        Row: {
          conversation_id: string
          id: string
          is_typing: boolean | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          id?: string
          is_typing?: boolean | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          conversation_id?: string
          id?: string
          is_typing?: boolean | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "typing_indicators_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_presence: {
        Row: {
          is_online: boolean | null
          last_seen: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          is_online?: boolean | null
          last_seen?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          is_online?: boolean | null
          last_seen?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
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
      video_comment_likes: {
        Row: {
          comment_id: string
          created_at: string
          education_level: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          education_level?: string | null
          id?: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          education_level?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_comment_likes_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "video_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      video_comments: {
        Row: {
          content: string
          created_at: string | null
          id: string
          is_hidden: boolean
          likes_count: number | null
          parent_id: string | null
          updated_at: string | null
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string | null
          id?: string
          is_hidden?: boolean
          likes_count?: number | null
          parent_id?: string | null
          updated_at?: string | null
          user_id: string
          video_id: string
        }
        Update: {
          content?: string
          created_at?: string | null
          id?: string
          is_hidden?: boolean
          likes_count?: number | null
          parent_id?: string | null
          updated_at?: string | null
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "video_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_comments_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_likes: {
        Row: {
          created_at: string | null
          id: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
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
      video_shares: {
        Row: {
          created_at: string
          id: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_shares_video_id_fkey"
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
        ComputedFields: never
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
      video_watch_sessions: {
        Row: {
          completed: boolean
          country: string | null
          created_at: string
          device: string | null
          duration_seconds: number | null
          id: string
          last_heartbeat_at: string
          owner_id: string | null
          session_id: string
          started_at: string
          updated_at: string
          user_id: string | null
          video_id: string
          watched_seconds: number
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          country?: string | null
          created_at?: string
          device?: string | null
          duration_seconds?: number | null
          id?: string
          last_heartbeat_at?: string
          owner_id?: string | null
          session_id: string
          started_at?: string
          updated_at?: string
          user_id?: string | null
          video_id: string
          watched_seconds?: number
        }
        Update: {
          completed?: boolean
          country?: string | null
          created_at?: string
          device?: string | null
          duration_seconds?: number | null
          id?: string
          last_heartbeat_at?: string
          owner_id?: string | null
          session_id?: string
          started_at?: string
          updated_at?: string
          user_id?: string | null
          video_id?: string
          watched_seconds?: number
        }
        Relationships: []
      }
      videos: {
        Row: {
          allow_comments: boolean
          allow_downloads: boolean
          allow_embedding: boolean
          allow_sharing: boolean
          audience: string[]
          bookmarks_count: number
          category: string | null
          class: string | null
          codec: string | null
          comments_count: number | null
          contact: string | null
          content_hash: string | null
          copyright_acknowledged_at: string | null
          country_id: string | null
          created_at: string | null
          curriculum_class_id: string | null
          curriculum_id: string | null
          curriculum_subject_id: string | null
          deleted: boolean
          description: string | null
          downloads_count: number | null
          duration_seconds: number | null
          featured: boolean
          file_size: number | null
          hls_master_key: string | null
          id: string
          is_draft: boolean
          language: string | null
          level: string | null
          likes_count: number | null
          notify_followers: boolean
          original_cleanup_eligible: boolean
          original_filename: string | null
          owner_user_id: string | null
          ownership_type: string | null
          pinned: boolean
          poster_url: string | null
          processed_at: string | null
          processed_size_bytes: number | null
          processing_job_id: string | null
          processing_status: string | null
          published_as: string
          published_at: string | null
          published_school_id: string | null
          related_video_ids: string[]
          resolution: string | null
          scheduled_at: string | null
          school_id: string | null
          shares_count: number
          show_likes: boolean
          source_audio_codec: string | null
          source_bitrate: number | null
          source_fps: number | null
          source_height: number | null
          source_mime_type: string | null
          source_width: number | null
          status: string
          storage_savings_bytes: number | null
          subcategory: string | null
          subject: string | null
          subject_id: string | null
          subtopic: string | null
          tags: string[]
          term: string | null
          theme: string | null
          theme_id: string | null
          thumbnail_url: string | null
          title: string
          topic: string | null
          topic_id: string | null
          topic_name: string | null
          user_id: string | null
          video_url: string
          views_count: number | null
          visibility: string
        }
        ComputedFields: never
        Insert: {
          allow_comments?: boolean
          allow_downloads?: boolean
          allow_embedding?: boolean
          allow_sharing?: boolean
          audience?: string[]
          bookmarks_count?: number
          category?: string | null
          class?: string | null
          codec?: string | null
          comments_count?: number | null
          contact?: string | null
          content_hash?: string | null
          copyright_acknowledged_at?: string | null
          country_id?: string | null
          created_at?: string | null
          curriculum_class_id?: string | null
          curriculum_id?: string | null
          curriculum_subject_id?: string | null
          deleted?: boolean
          description?: string | null
          downloads_count?: number | null
          duration_seconds?: number | null
          featured?: boolean
          file_size?: number | null
          hls_master_key?: string | null
          id?: string
          is_draft?: boolean
          language?: string | null
          level?: string | null
          likes_count?: number | null
          notify_followers?: boolean
          original_cleanup_eligible?: boolean
          original_filename?: string | null
          owner_user_id?: string | null
          ownership_type?: never
          pinned?: boolean
          poster_url?: string | null
          processed_at?: string | null
          processed_size_bytes?: number | null
          processing_job_id?: string | null
          processing_status?: string | null
          published_as?: string
          published_at?: string | null
          published_school_id?: string | null
          related_video_ids?: string[]
          resolution?: string | null
          scheduled_at?: string | null
          school_id?: string | null
          shares_count?: number
          show_likes?: boolean
          source_audio_codec?: string | null
          source_bitrate?: number | null
          source_fps?: number | null
          source_height?: number | null
          source_mime_type?: string | null
          source_width?: number | null
          status?: string
          storage_savings_bytes?: number | null
          subcategory?: string | null
          subject?: string | null
          subject_id?: string | null
          subtopic?: string | null
          tags?: string[]
          term?: string | null
          theme?: string | null
          theme_id?: string | null
          thumbnail_url?: string | null
          title: string
          topic?: string | null
          topic_id?: string | null
          topic_name?: string | null
          user_id?: string | null
          video_url: string
          views_count?: number | null
          visibility?: string
        }
        Update: {
          allow_comments?: boolean
          allow_downloads?: boolean
          allow_embedding?: boolean
          allow_sharing?: boolean
          audience?: string[]
          bookmarks_count?: number
          category?: string | null
          class?: string | null
          codec?: string | null
          comments_count?: number | null
          contact?: string | null
          content_hash?: string | null
          copyright_acknowledged_at?: string | null
          country_id?: string | null
          created_at?: string | null
          curriculum_class_id?: string | null
          curriculum_id?: string | null
          curriculum_subject_id?: string | null
          deleted?: boolean
          description?: string | null
          downloads_count?: number | null
          duration_seconds?: number | null
          featured?: boolean
          file_size?: number | null
          hls_master_key?: string | null
          id?: string
          is_draft?: boolean
          language?: string | null
          level?: string | null
          likes_count?: number | null
          notify_followers?: boolean
          original_cleanup_eligible?: boolean
          original_filename?: string | null
          owner_user_id?: string | null
          ownership_type?: never
          pinned?: boolean
          poster_url?: string | null
          processed_at?: string | null
          processed_size_bytes?: number | null
          processing_job_id?: string | null
          processing_status?: string | null
          published_as?: string
          published_at?: string | null
          published_school_id?: string | null
          related_video_ids?: string[]
          resolution?: string | null
          scheduled_at?: string | null
          school_id?: string | null
          shares_count?: number
          show_likes?: boolean
          source_audio_codec?: string | null
          source_bitrate?: number | null
          source_fps?: number | null
          source_height?: number | null
          source_mime_type?: string | null
          source_width?: number | null
          status?: string
          storage_savings_bytes?: number | null
          subcategory?: string | null
          subject?: string | null
          subject_id?: string | null
          subtopic?: string | null
          tags?: string[]
          term?: string | null
          theme?: string | null
          theme_id?: string | null
          thumbnail_url?: string | null
          title?: string
          topic?: string | null
          topic_id?: string | null
          topic_name?: string | null
          user_id?: string | null
          video_url?: string
          views_count?: number | null
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "videos_country_id_fkey"
            columns: ["country_id"]
            isOneToOne: false
            referencedRelation: "countries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_curriculum_class_id_fkey"
            columns: ["curriculum_class_id"]
            isOneToOne: false
            referencedRelation: "curriculum_classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_curriculum_id_fkey"
            columns: ["curriculum_id"]
            isOneToOne: false
            referencedRelation: "curricula"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_curriculum_subject_id_fkey"
            columns: ["curriculum_subject_id"]
            isOneToOne: false
            referencedRelation: "curriculum_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_published_school_id_fkey"
            columns: ["published_school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_subject_id_fkey"
            columns: ["subject_id"]
            isOneToOne: false
            referencedRelation: "syllabus_subjects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "syllabus_themes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "syllabus_topics"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      exam_boards_public: {
        Row: {
          board_name: string | null
          created_at: string | null
          description: string | null
          id: string | null
          is_verified: boolean | null
          logo_url: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          board_name?: string | null
          created_at?: string | null
          description?: string | null
          id?: string | null
          is_verified?: boolean | null
          logo_url?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          board_name?: string | null
          created_at?: string | null
          description?: string | null
          id?: string | null
          is_verified?: boolean | null
          logo_url?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      school_teachers_public: {
        Row: {
          class_ids: string[] | null
          class_names: string[] | null
          created_at: string | null
          display_title: string | null
          full_name: string | null
          id: string | null
          photo_url: string | null
          school_id: string | null
          status: string | null
          subjects: string[] | null
          teacher_uid: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          class_ids?: string[] | null
          class_names?: string[] | null
          created_at?: string | null
          display_title?: string | null
          full_name?: string | null
          id?: string | null
          photo_url?: string | null
          school_id?: string | null
          status?: string | null
          subjects?: string[] | null
          teacher_uid?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          class_ids?: string[] | null
          class_names?: string[] | null
          created_at?: string | null
          display_title?: string | null
          full_name?: string | null
          id?: string | null
          photo_url?: string | null
          school_id?: string | null
          status?: string | null
          subjects?: string[] | null
          teacher_uid?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_teachers_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _enrollment_action_begin: {
        Args: { _effective_at: string; _note: string }
        Returns: undefined
      }
      _enrollment_action_end: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      admin_hard_delete_user: { Args: { _user_id: string }; Returns: undefined }
      admin_taxonomy_remove: {
        Args: { _entity: string; _id: string }
        Returns: string
      }
      apply_invitation_identity: { Args: { _token: string }; Returns: Json }
      assert_features_enabled: { Args: { _keys: string[] }; Returns: undefined }
      auto_publish_scheduled_videos: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      can_access_resource_index: {
        Args: { _resource_id: string }
        Returns: boolean
      }
      can_download_resource: {
        Args: { _resource_id: string; _user_id: string }
        Returns: boolean
      }
      can_manage_course: { Args: { _course_id: string }; Returns: boolean }
      can_manage_school: { Args: { _school_id: string }; Returns: boolean }
      can_message_user: { Args: { target_user_id: string }; Returns: boolean }
      can_publish_after_school_approval: {
        Args: { _user_id: string }
        Returns: boolean
      }
      can_publish_for_school: { Args: { _school_id: string }; Returns: boolean }
      can_request_to_join_school: {
        Args: { _school_id: string }
        Returns: boolean
      }
      can_upload_content: { Args: { _user_id: string }; Returns: boolean }
      change_learner_enrollment_mode: {
        Args: {
          _class_id?: string
          _class_name?: string
          _effective_at?: string
          _enrollment_id: string
          _mode: string
          _note?: string
          _stream?: string
        }
        Returns: string
      }
      check_signup_availability: {
        Args: { p_email?: string; p_phone?: string }
        Returns: Json
      }
      claim_school_admin_role: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      claim_signup_identity: {
        Args: { _account_type: string; _education_level?: string }
        Returns: undefined
      }
      class_teacher_for: {
        Args: { _class_id: string; _class_name: string; _school_id: string }
        Returns: string
      }
      comment_has_restricted_word: {
        Args: { _content: string; _creator: string }
        Returns: boolean
      }
      comment_restriction_normalize: {
        Args: { joined: boolean; t: string }
        Returns: string
      }
      confirm_demo_course_payment: {
        Args: { _order_id: string }
        Returns: string
      }
      course_is_public: { Args: { _course_id: string }; Returns: boolean }
      course_lesson_readable: { Args: { _course_id: string }; Returns: boolean }
      create_course_order: { Args: { _course_id: string }; Returns: string }
      current_user_level: { Args: Record<PropertyKey, never>; Returns: string }
      curriculum_owns_class: {
        Args: { _class_id: string; _curriculum_id: string }
        Returns: boolean
      }
      curriculum_owns_subject: {
        Args: { _curriculum_id: string; _subject_id: string }
        Returns: boolean
      }
      decline_invitation_by_token: { Args: { _token: string }; Returns: string }
      feature_enabled: { Args: { _key: string }; Returns: boolean }
      features_enabled: { Args: { _keys: string[] }; Returns: boolean }
      generate_learner_uid: {
        Args: { school_code_param: string }
        Returns: string
      }
      generate_secret_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_teacher_uid: {
        Args: { school_code_param: string }
        Returns: string
      }
      get_creator_engagement: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_follow_counts: {
        Args: { _user_id: string }
        Returns: {
          followers: number
          following: number
        }[]
      }
      get_follower_audience_breakdown: {
        Args: { _user_id: string }
        Returns: {
          dimension: string
          label: string
          value: number
        }[]
      }
      get_invitation_by_token: {
        Args: { _token: string }
        Returns: {
          account_role: string
          department: string
          education_level: string
          email: string
          expires_at: string
          first_name: string
          invitation_id: string
          invited_by_name: string
          last_name: string
          role: string
          role_title: string
          school_district: string
          school_id: string
          school_logo_url: string
          school_name: string
          status: string
          subjects: Json
        }[]
      }
      get_job_seeker_phone: {
        Args: { target_user_id: string }
        Returns: string
      }
      get_my_profile_phone: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_or_create_conversation: {
        Args: { other_user_id: string }
        Returns: string
      }
      get_poll_response_counts: {
        Args: { _poll_id: string }
        Returns: {
          response: string
          total: number
        }[]
      }
      get_profile_connections: {
        Args: {
          _direction: string
          _limit?: number
          _offset?: number
          _search?: string
          _user_id: string
        }
        Returns: {
          avatar_url: string
          first_name: string
          id: string
          is_following: boolean
          is_verified: boolean
          last_name: string
          total_count: number
          username: string
        }[]
      }
      get_profile_tab_order: { Args: { p_user_id: string }; Returns: Json }
      get_profiles_by_ids: {
        Args: { _ids: string[] }
        Returns: {
          avatar_url: string
          banner_url: string
          bio: string
          created_at: string
          email: string
          first_name: string
          id: string
          is_verified: boolean
          last_name: string
          qualification: string
          school_or_workplace: string
          subject: string
          teaching_experience: string
          title_at_workplace: string
          username: string
        }[]
      }
      get_provider_average_rating: {
        Args: { provider_uuid: string }
        Returns: number
      }
      get_provider_followers_count: {
        Args: { provider_uuid: string }
        Returns: number
      }
      get_provider_rating_summaries: {
        Args: { _provider_ids: string[] }
        Returns: {
          average_rating: number
          provider_id: string
          ratings_count: number
        }[]
      }
      get_public_profile: { Args: { _user_id: string }; Returns: Json }
      get_resource_save_counts: {
        Args: { _ids: string[] }
        Returns: {
          resource_id: string
          save_count: number
        }[]
      }
      get_school_average_rating: {
        Args: { school_uuid: string }
        Returns: number
      }
      get_school_engagement_stats: {
        Args: { _school_ids: string[] }
        Returns: {
          average_rating: number
          followers_count: number
          ratings_count: number
          school_id: string
        }[]
      }
      get_school_followers_count: {
        Args: { school_uuid: string }
        Returns: number
      }
      get_school_review_like_counts: {
        Args: { _review_ids: string[] }
        Returns: {
          likes_count: number
          review_id: string
        }[]
      }
      get_teacher_learners: {
        Args: { _school_id: string }
        Returns: {
          auth_user_id: string
          avatar_url: string
          class_id: string
          class_name: string
          created_at: string
          full_name: string
          gender: string
          id: string
          is_class_teacher: boolean
          learner_uid: string
          learning_mode: string
          level: string
          mode_started_at: string
          status: string
          stream: string
          subject_ids: string[]
          subject_names: string[]
          user_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      increment_anthem_stat: {
        Args: { _anthem_id: string; _stat: string }
        Returns: undefined
      }
      increment_preview_count: {
        Args: { resource_uuid: string }
        Returns: undefined
      }
      increment_resource_share: {
        Args: { resource_uuid: string }
        Returns: undefined
      }
      increment_school_media_stat: {
        Args: { _media_id: string; _stat: string }
        Returns: undefined
      }
      increment_school_resource_stat: {
        Args: { _resource_id: string; _stat: string }
        Returns: number
      }
      increment_school_share: { Args: { _school_id: string }; Returns: number }
      increment_viewer_count: {
        Args: { session_id: string }
        Returns: undefined
      }
      invite_learner_to_school: {
        Args: {
          _class_id?: string
          _class_name?: string
          _email?: string
          _first_name?: string
          _last_name?: string
          _level?: string
          _mode?: string
          _phone?: string
          _school_id: string
          _stream?: string
          _user_id?: string
          _verification_note?: string
        }
        Returns: {
          invitation_id: string
          token: string
        }[]
      }
      invite_teacher_to_school:
        | {
            Args: {
              _department?: string
              _email?: string
              _first_name?: string
              _last_name?: string
              _phone?: string
              _role_title?: string
              _school_id: string
              _subjects?: string[]
              _user_id?: string
            }
            Returns: {
              invitation_id: string
              token: string
            }[]
          }
        | {
            Args: {
              _class_assignments?: Json
              _class_names?: string[]
              _department?: string
              _email?: string
              _first_name?: string
              _last_name?: string
              _phone?: string
              _role_title?: string
              _school_id: string
              _streams?: string[]
              _subjects?: string[]
              _user_id?: string
            }
            Returns: {
              invitation_id: string
              token: string
            }[]
          }
      is_active_school_teacher: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
      is_country_active: { Args: { _country_id: string }; Returns: boolean }
      is_enrolled_in_course: { Args: { _course_id: string }; Returns: boolean }
      is_following_provider: {
        Args: { provider_uuid: string; user_uuid: string }
        Returns: boolean
      }
      is_learner_account: { Args: { _user_id: string }; Returns: boolean }
      is_school_admin_account: { Args: { _user_id: string }; Returns: boolean }
      is_school_member: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
      is_school_owner: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
      is_school_owner_member: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
      is_school_teacher_any: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
      is_user_blocked_in_session: {
        Args: { _feature: string; _session_id: string; _user_id: string }
        Returns: boolean
      }
      is_user_online: { Args: { _user_id: string }; Returns: boolean }
      is_video_owner: { Args: { _video_id: string }; Returns: boolean }
      issue_course_certificate: {
        Args: { _course_id: string }
        Returns: string
      }
      job_viewer_display_name: { Args: { _uid: string }; Returns: string }
      learner_can_access_school_assessment: {
        Args: {
          _audience: string
          _class_id: string
          _class_name: string
          _school_id: string
        }
        Returns: boolean
      }
      learner_can_access_school_item: {
        Args: { _class_id: string; _class_name: string; _school_id: string }
        Returns: boolean
      }
      mark_job_application_viewed: {
        Args: { _application_id: string }
        Returns: undefined
      }
      match_resource_document_chunks: {
        Args: {
          p_match_count?: number
          p_min_similarity?: number
          p_query_embedding: number[]
          p_resource_id: string
        }
        Returns: {
          chunk_id: string
          chunk_index: number
          content: string
          metadata: Json
          page_end: number
          page_start: number
          resource_document_id: string
          resource_id: string
          similarity: number
          word_count: number
        }[]
      }
      messaging_ack: {
        Args: { p_conversation: string; p_ids: string[]; p_read?: boolean }
        Returns: undefined
      }
      messaging_attachment_allowed: {
        Args: { p_bucket: string; p_path: string }
        Returns: boolean
      }
      messaging_conversations: {
        Args: {
          p_before?: string
          p_before_id?: string
          p_id?: string
          p_limit?: number
        }
        Returns: Json
      }
      messaging_hide: { Args: { p_message: string }; Returns: undefined }
      messaging_history: {
        Args: {
          p_before?: string
          p_before_id?: string
          p_conversation: string
          p_limit?: number
          p_search?: string
        }
        Returns: Json
      }
      messaging_identity: { Args: { p_user: string }; Returns: Json }
      messaging_send: {
        Args: {
          p_content: string
          p_conversation: string
          p_duration?: number
          p_forwarded?: boolean
          p_id: string
          p_media?: string
          p_name?: string
          p_reply?: string
          p_size?: number
          p_type?: string
        }
        Returns: Json
      }
      my_country_blocked: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_invitation_eligibility: { Args: { _token: string }; Returns: string }
      my_school_employments: {
        Args: Record<PropertyKey, never>
        Returns: {
          department: string
          employment_id: string
          ended_at: string
          role_title: string
          school_id: string
          school_logo_url: string
          school_name: string
          school_slug: string
          started_at: string
          status: string
          subjects: string[]
        }[]
      }
      my_school_enrollments: {
        Args: Record<PropertyKey, never>
        Returns: {
          approved_at: string
          class_name: string
          ended_at: string
          enrollment_id: string
          learner_uid: string
          learning_mode: string
          level: string
          mode_started_at: string
          rejection_reason: string
          requested_at: string
          requested_mode: string
          school_id: string
          school_logo_url: string
          school_name: string
          school_slug: string
          status: string
          stream: string
        }[]
      }
      my_school_invitations: {
        Args: Record<PropertyKey, never>
        Returns: {
          department: string
          expires_at: string
          invitation_id: string
          role_title: string
          school_district: string
          school_id: string
          school_logo_url: string
          school_name: string
          subjects: Json
          token: string
        }[]
      }
      my_watch_signals: {
        Args: Record<PropertyKey, never>
        Returns: {
          completed: boolean
          content_id: string
          last_at: string
          max_seconds: number
          view_count: number
        }[]
      }
      normalize_class_label: { Args: { _label: string }; Returns: string }
      normalize_teacher_class_assignments: {
        Args: { _assignments: Json; _lenient?: boolean; _school_id: string }
        Returns: Json
      }
      notification_feature_keys: {
        Args: { _related_type: string; _type: string }
        Returns: string[]
      }
      recommend_live_sessions: {
        Args: { _limit?: number; _school_id?: string }
        Returns: {
          class_level: string
          kind: string
          reason: string
          room_name: string
          school_id: string
          score: number
          session_id: string
          starts_at: string
          status_label: string
          subject: string
          teacher_id: string
          title: string
        }[]
      }
      recommend_videos: {
        Args: {
          _limit?: number
          _offset?: number
          _school_id?: string
          _surface?: string
        }
        Returns: {
          reason: string
          reason_code: string
          relevant: boolean
          score: number
          video_id: string
        }[]
      }
      record_video_watch_session: {
        Args: {
          _completed: boolean
          _country: string
          _device: string
          _duration_seconds: number
          _session_id: string
          _user_id: string
          _video_id: string
          _watched_seconds: number
        }
        Returns: undefined
      }
      refresh_content_engagement_stats: {
        Args: { _force?: boolean }
        Returns: number
      }
      refresh_dm_pair_key: {
        Args: { _conversation_id: string }
        Returns: undefined
      }
      remove_learner_from_school: {
        Args: { _enrollment_id: string }
        Returns: undefined
      }
      remove_teacher_from_school: {
        Args: { _from_employment?: boolean; _teacher_id: string }
        Returns: undefined
      }
      request_enrollment_mode_change: {
        Args: { _enrollment_id: string; _mode: string; _note?: string }
        Returns: string
      }
      request_to_join_school: {
        Args: {
          _class_name?: string
          _mode?: string
          _note?: string
          _school_id: string
        }
        Returns: string
      }
      resource_chunk_cosine_similarity: {
        Args: { a: number[]; b: number[] }
        Returns: number
      }
      respond_to_invitation: {
        Args: { _accept: boolean; _token: string }
        Returns: string
      }
      respond_to_join_request: {
        Args: {
          _approve: boolean
          _class_id?: string
          _class_name?: string
          _enrollment_id: string
          _level?: string
          _mode?: string
          _reason?: string
          _stream?: string
          _verification_note?: string
        }
        Returns: string
      }
      school_admin_owns_school: {
        Args: { _school_id: string; _user_id: string }
        Returns: boolean
      }
      school_admin_user_ids: {
        Args: { _school_id: string }
        Returns: {
          user_id: string
        }[]
      }
      school_education_level: { Args: { _school_id: string }; Returns: string }
      school_enrollment_stats: {
        Args: { _school_id: string }
        Returns: {
          former: number
          online_active: number
          pending: number
          physical_active: number
          suspended: number
          unique_learners: number
        }[]
      }
      school_has_curriculum: {
        Args: { _curriculum_id: string; _school_id: string }
        Returns: boolean
      }
      school_invitation_eligibility: {
        Args: { _role: string; _school_id: string; _user_ids: string[] }
        Returns: {
          reason: string
          user_id: string
        }[]
      }
      school_join_requests: {
        Args: { _school_id: string }
        Returns: {
          avatar_url: string
          class_name: string
          email: string
          enrollment_id: string
          full_name: string
          learning_mode: string
          phone: string
          request_kind: string
          request_note: string
          requested_at: string
          requested_mode: string
          status: string
          stream: string
          user_id: string
        }[]
      }
      school_media_availability: {
        Args: { _media_id: string }
        Returns: boolean
      }
      school_member_role: {
        Args: { _school_id: string; _user_id: string }
        Returns: string
      }
      school_quiz_availability: { Args: { _quiz_id: string }; Returns: boolean }
      school_stream_matches: {
        Args: { _stream: string; _streams: string[] }
        Returns: boolean
      }
      search_public_profiles: {
        Args: { _limit?: number; _q: string }
        Returns: {
          avatar_url: string
          first_name: string
          id: string
          is_verified: boolean
          last_name: string
        }[]
      }
      search_soma_learners: {
        Args: { _q: string; _school_id: string }
        Returns: {
          account_type: string
          already_enrolled: boolean
          avatar_url: string
          email: string
          first_name: string
          last_name: string
          learner_uid: string
          phone: string
          user_id: string
        }[]
      }
      search_soma_users: {
        Args: { _q: string; _school_id: string }
        Returns: {
          account_type: string
          already_employed: boolean
          avatar_url: string
          email: string
          first_name: string
          last_name: string
          phone: string
          user_id: string
        }[]
      }
      set_course_lesson_progress: {
        Args: {
          _completed: boolean
          _lesson_id: string
          _watched_seconds: number
        }
        Returns: number
      }
      set_learner_enrollment_status: {
        Args: { _enrollment_id: string; _status: string }
        Returns: undefined
      }
      set_profile_follow: {
        Args: { _following: boolean; _target_id: string }
        Returns: boolean
      }
      set_school_teacher_status: {
        Args: { _status: string; _teacher_id: string }
        Returns: undefined
      }
      set_teacher_employment_status: {
        Args: { _employment_id: string; _status: string }
        Returns: undefined
      }
      set_video_comment_hidden: {
        Args: { p_comment_id: string; p_hidden: boolean }
        Returns: {
          comment_id: string
          hidden_count: number
          is_hidden: boolean
        }[]
      }
      set_video_comment_like: {
        Args: { p_comment_id: string; p_liked: boolean }
        Returns: {
          liked: boolean
          likes_count: number
        }[]
      }
      set_video_like: {
        Args: { _liked: boolean; _video_id: string }
        Returns: {
          liked: boolean
          likes_count: number
        }[]
      }
      shares_conversation_with: { Args: { _other: string }; Returns: boolean }
      subject_label_key: { Args: { _label: string }; Returns: string }
      subject_labels_match: {
        Args: { _a: string; _b: string }
        Returns: boolean
      }
      teacher_assigned_class_keys: {
        Args: { _school_id: string; _user_id: string }
        Returns: string[]
      }
      teacher_assignment_conflict: {
        Args: {
          _assignments: Json
          _employment_id: string
          _invitation_id: string
          _school_id: string
          _teacher_id: string
          _user_id: string
        }
        Returns: string
      }
      teacher_class_scopes: {
        Args: { _school_id: string; _user_id: string }
        Returns: {
          class_key: string
          streams: string[]
          subjects: string[]
        }[]
      }
      update_learner_assignment: {
        Args: {
          _class_id: string
          _enrollment_id: string
          _stream?: string
          _subject_ids?: string[]
        }
        Returns: {
          class_id: string
          class_name: string
          stream: string
          subject_ids: string[]
        }[]
      }
      user_is_in_conversation: {
        Args: { conversation_uuid: string }
        Returns: boolean
      }
      verify_course_certificate: {
        Args: { _code: string }
        Returns: {
          certificate_code: string
          course_title: string
          instructor_name: string
          issued_at: string
          learner_name: string
        }[]
      }
    }
    Enums: {
      app_role: "user" | "exam_board" | "admin" | "school_admin"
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
      communication_priority: "high" | "normal" | "low"
      communication_type: "announcement" | "advert" | "alert"
      curriculum_type: "local" | "cambridge" | "international" | "mixed"
      exam_type: "softcopy" | "hardcopy"
      job_type: "full_time" | "part_time" | "remote" | "contract"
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
        | "video_lessons"
      school_category: "nursery" | "primary" | "secondary" | "mixed"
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
      app_role: ["user", "exam_board", "admin", "school_admin"],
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
      communication_priority: ["high", "normal", "low"],
      communication_type: ["announcement", "advert", "alert"],
      curriculum_type: ["local", "cambridge", "international", "mixed"],
      exam_type: ["softcopy", "hardcopy"],
      job_type: ["full_time", "part_time", "remote", "contract"],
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
        "video_lessons",
      ],
      school_category: ["nursery", "primary", "secondary", "mixed"],
    },
  },
} as const
