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
      activity_submissions: {
        Row: {
          activity_id: string
          content: string | null
          feedback: string | null
          file_name: string | null
          file_path: string | null
          graded_at: string | null
          id: string
          score: number | null
          status: string
          student_id: string
          submitted_at: string
        }
        Insert: {
          activity_id: string
          content?: string | null
          feedback?: string | null
          file_name?: string | null
          file_path?: string | null
          graded_at?: string | null
          id?: string
          score?: number | null
          status?: string
          student_id: string
          submitted_at?: string
        }
        Update: {
          activity_id?: string
          content?: string | null
          feedback?: string | null
          file_name?: string | null
          file_path?: string | null
          graded_at?: string | null
          id?: string
          score?: number | null
          status?: string
          student_id?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_submissions_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "teacher_activities"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_access_logs: {
        Row: {
          action: string
          created_at: string
          email: string | null
          id: string
          ip_address: string | null
          metadata: Json | null
          status: string
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action: string
          created_at?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      app_error_logs: {
        Row: {
          created_at: string
          id: string
          message: string
          source: string
          stack: string | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          message: string
          source?: string
          stack?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          source?: string
          stack?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      automation_runs: {
        Row: {
          automation_id: string
          created_at: string
          error_message: string | null
          id: string
          recipients_count: number
          run_by: string | null
          sent_count: number
          skipped_whatsapp: number
          status: string
        }
        Insert: {
          automation_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          recipients_count?: number
          run_by?: string | null
          sent_count?: number
          skipped_whatsapp?: number
          status?: string
        }
        Update: {
          automation_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          recipients_count?: number
          run_by?: string | null
          sent_count?: number
          skipped_whatsapp?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "automation_runs_automation_id_fkey"
            columns: ["automation_id"]
            isOneToOne: false
            referencedRelation: "automations"
            referencedColumns: ["id"]
          },
        ]
      }
      automations: {
        Row: {
          body: string
          channel: string
          created_at: string
          delay: string
          enabled: boolean
          id: string
          name: string
          segment: string
          subject: string
          trigger: string
          updated_at: string
        }
        Insert: {
          body?: string
          channel?: string
          created_at?: string
          delay?: string
          enabled?: boolean
          id: string
          name: string
          segment?: string
          subject?: string
          trigger: string
          updated_at?: string
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          delay?: string
          enabled?: boolean
          id?: string
          name?: string
          segment?: string
          subject?: string
          trigger?: string
          updated_at?: string
        }
        Relationships: []
      }
      avatar_favorites: {
        Row: {
          avatar_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          avatar_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          avatar_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      cakto_callbacks: {
        Row: {
          created_at: string
          plan: string
          token: string
          used_at: string | null
          used_event_key: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          plan: string
          token: string
          used_at?: string | null
          used_event_key?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          plan?: string
          token?: string
          used_at?: string | null
          used_event_key?: string | null
          user_id?: string
        }
        Relationships: []
      }
      cakto_webhook_events: {
        Row: {
          created_at: string
          error_message: string | null
          event_key: string
          event_type: string
          id: string
          payload: Json | null
          processed_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          event_key: string
          event_type: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event_key?: string
          event_type?: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      class_attendance: {
        Row: {
          class_id: string
          created_at: string
          id: string
          note: string | null
          recorded_by: string | null
          session_date: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          note?: string | null
          recorded_by?: string | null
          session_date?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          note?: string | null
          recorded_by?: string | null
          session_date?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_attendance_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_members: {
        Row: {
          class_id: string
          id: string
          joined_at: string
          joined_via: string
          role: Database["public"]["Enums"]["class_member_role"]
          user_id: string
        }
        Insert: {
          class_id: string
          id?: string
          joined_at?: string
          joined_via?: string
          role?: Database["public"]["Enums"]["class_member_role"]
          user_id: string
        }
        Update: {
          class_id?: string
          id?: string
          joined_at?: string
          joined_via?: string
          role?: Database["public"]["Enums"]["class_member_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_members_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      class_messages: {
        Row: {
          body: string
          class_id: string
          created_at: string
          id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          body: string
          class_id: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          class_id?: string
          created_at?: string
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_messages_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
        ]
      }
      classes: {
        Row: {
          archived_at: string | null
          course_id: string | null
          created_at: string
          description: string | null
          id: string
          invite_code: string
          is_active: boolean
          is_open: boolean
          lesson_id: string | null
          max_students: number | null
          name: string
          owner_id: string
          plan_slug: string | null
          subject: string | null
          updated_at: string
        }
        Insert: {
          archived_at?: string | null
          course_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          invite_code: string
          is_active?: boolean
          is_open?: boolean
          lesson_id?: string | null
          max_students?: number | null
          name: string
          owner_id: string
          plan_slug?: string | null
          subject?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          course_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          invite_code?: string
          is_active?: boolean
          is_open?: boolean
          lesson_id?: string | null
          max_students?: number | null
          name?: string
          owner_id?: string
          plan_slug?: string | null
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "classes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "classes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      community_comments: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          is_removed: boolean
          moderation_reason: string | null
          moderation_status: string
          parent_id: string | null
          post_id: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          is_removed?: boolean
          moderation_reason?: string | null
          moderation_status?: string
          parent_id?: string | null
          post_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          is_removed?: boolean
          moderation_reason?: string | null
          moderation_status?: string
          parent_id?: string | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "community_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_group_members: {
        Row: {
          group_id: string
          id: string
          joined_at: string
          role: string
          user_id: string
        }
        Insert: {
          group_id: string
          id?: string
          joined_at?: string
          role?: string
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "community_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      community_groups: {
        Row: {
          category: string
          color: string | null
          cover_emoji: string | null
          created_at: string
          description: string | null
          id: string
          is_official: boolean
          is_private: boolean
          member_count: number
          name: string
          owner_id: string
          post_count: number
          slug: string
          updated_at: string
        }
        Insert: {
          category?: string
          color?: string | null
          cover_emoji?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_official?: boolean
          is_private?: boolean
          member_count?: number
          name: string
          owner_id: string
          post_count?: number
          slug: string
          updated_at?: string
        }
        Update: {
          category?: string
          color?: string | null
          cover_emoji?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_official?: boolean
          is_private?: boolean
          member_count?: number
          name?: string
          owner_id?: string
          post_count?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      community_post_saves: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_saves_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_post_votes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
          value: number
        }
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
          value: number
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_post_votes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          author_id: string
          body: string | null
          comment_count: number
          created_at: string
          group_id: string | null
          id: string
          is_locked: boolean
          is_pinned: boolean
          is_removed: boolean
          kind: string
          moderation_reason: string | null
          moderation_status: string
          score: number
          tags: string[]
          title: string
          updated_at: string
        }
        Insert: {
          author_id: string
          body?: string | null
          comment_count?: number
          created_at?: string
          group_id?: string | null
          id?: string
          is_locked?: boolean
          is_pinned?: boolean
          is_removed?: boolean
          kind?: string
          moderation_reason?: string | null
          moderation_status?: string
          score?: number
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string | null
          comment_count?: number
          created_at?: string
          group_id?: string | null
          id?: string
          is_locked?: boolean
          is_pinned?: boolean
          is_removed?: boolean
          kind?: string
          moderation_reason?: string | null
          moderation_status?: string
          score?: number
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "community_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      community_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          target_id: string
          target_type: string
        }
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_id?: string
          target_type?: string
        }
        Relationships: []
      }
      course_lessons: {
        Row: {
          content_type: string
          course_id: string
          created_at: string
          description: string | null
          duration_seconds: number
          id: string
          is_preview: boolean
          is_published: boolean
          module_id: string
          order_index: number
          pdf_page_count: number | null
          pdf_path: string | null
          title: string
          updated_at: string
          video_url: string | null
        }
        Insert: {
          content_type?: string
          course_id: string
          created_at?: string
          description?: string | null
          duration_seconds?: number
          id?: string
          is_preview?: boolean
          is_published?: boolean
          module_id: string
          order_index?: number
          pdf_page_count?: number | null
          pdf_path?: string | null
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          content_type?: string
          course_id?: string
          created_at?: string
          description?: string | null
          duration_seconds?: number
          id?: string
          is_preview?: boolean
          is_published?: boolean
          module_id?: string
          order_index?: number
          pdf_page_count?: number | null
          pdf_path?: string | null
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
            foreignKeyName: "course_lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "course_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      course_certificates: {
        Row: {
          certificate_code: string
          course_id: string
          final_attempt_id: string | null
          id: string
          issued_at: string
          score_percent: number | null
          user_id: string
        }
        Insert: {
          certificate_code: string
          course_id: string
          final_attempt_id?: string | null
          id?: string
          issued_at?: string
          score_percent?: number | null
          user_id: string
        }
        Update: {
          certificate_code?: string
          course_id?: string
          final_attempt_id?: string | null
          id?: string
          issued_at?: string
          score_percent?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_certificates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_certificates_final_attempt_id_fkey"
            columns: ["final_attempt_id"]
            isOneToOne: false
            referencedRelation: "course_final_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      course_final_attempts: {
        Row: {
          ai_feedback: Json | null
          ai_status: string
          answers: Json
          course_id: string
          created_at: string
          earned_points: number
          exam_id: string
          id: string
          passed: boolean
          passing_score: number
          score_percent: number
          total_points: number
          user_id: string
        }
        Insert: {
          ai_feedback?: Json | null
          ai_status?: string
          answers?: Json
          course_id: string
          created_at?: string
          earned_points?: number
          exam_id: string
          id?: string
          passed?: boolean
          passing_score?: number
          score_percent?: number
          total_points?: number
          user_id: string
        }
        Update: {
          ai_feedback?: Json | null
          ai_status?: string
          answers?: Json
          course_id?: string
          created_at?: string
          earned_points?: number
          exam_id?: string
          id?: string
          passed?: boolean
          passing_score?: number
          score_percent?: number
          total_points?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_final_attempts_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_final_attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "teacher_exams"
            referencedColumns: ["id"]
          },
        ]
      }
      course_lesson_progress: {
        Row: {
          completed: boolean
          completed_at: string | null
          course_id: string
          created_at: string
          id: string
          lesson_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          completed?: boolean
          completed_at?: string | null
          course_id: string
          created_at?: string
          id?: string
          lesson_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          course_id?: string
          created_at?: string
          id?: string
          lesson_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_lesson_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      course_materials: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          external_url: string | null
          file_size_bytes: number | null
          file_url: string | null
          id: string
          is_published: boolean
          kind: Database["public"]["Enums"]["course_material_kind"]
          lesson_id: string | null
          mime_type: string | null
          module_id: string | null
          order_index: number
          title: string
          updated_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          external_url?: string | null
          file_size_bytes?: number | null
          file_url?: string | null
          id?: string
          is_published?: boolean
          kind?: Database["public"]["Enums"]["course_material_kind"]
          lesson_id?: string | null
          mime_type?: string | null
          module_id?: string | null
          order_index?: number
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          external_url?: string | null
          file_size_bytes?: number | null
          file_url?: string | null
          id?: string
          is_published?: boolean
          kind?: Database["public"]["Enums"]["course_material_kind"]
          lesson_id?: string | null
          mime_type?: string | null
          module_id?: string | null
          order_index?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_materials_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_materials_module_id_fkey"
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
          is_published: boolean
          order_index: number
          title: string
          updated_at: string
        }
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          order_index?: number
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          order_index?: number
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
      courses: {
        Row: {
          area: string | null
          avg_rating: number
          cover_url: string | null
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          is_bestseller: boolean
          is_featured: boolean
          is_free: boolean
          language: string
          level: string
          original_price_cents: number | null
          price_cents: number
          published_at: string | null
          rating_count: number
          requirements: string[]
          review_notes: string | null
          slug: string
          status: string
          subject: string
          submitted_at: string | null
          subtitle: string | null
          tags: string[]
          teacher_id: string
          title: string
          total_lessons: number
          total_students: number
          trailer_url: string | null
          updated_at: string
          what_you_learn: string[]
        }
        Insert: {
          area?: string | null
          avg_rating?: number
          cover_url?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          is_bestseller?: boolean
          is_featured?: boolean
          is_free?: boolean
          language?: string
          level?: string
          original_price_cents?: number | null
          price_cents?: number
          published_at?: string | null
          rating_count?: number
          requirements?: string[]
          review_notes?: string | null
          slug: string
          status?: string
          subject: string
          submitted_at?: string | null
          subtitle?: string | null
          tags?: string[]
          teacher_id: string
          title: string
          total_lessons?: number
          total_students?: number
          trailer_url?: string | null
          updated_at?: string
          what_you_learn?: string[]
        }
        Update: {
          area?: string | null
          avg_rating?: number
          cover_url?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          is_bestseller?: boolean
          is_featured?: boolean
          is_free?: boolean
          language?: string
          level?: string
          original_price_cents?: number | null
          price_cents?: number
          published_at?: string | null
          rating_count?: number
          requirements?: string[]
          review_notes?: string | null
          slug?: string
          status?: string
          subject?: string
          submitted_at?: string | null
          subtitle?: string | null
          tags?: string[]
          teacher_id?: string
          title?: string
          total_lessons?: number
          total_students?: number
          trailer_url?: string | null
          updated_at?: string
          what_you_learn?: string[]
        }
        Relationships: []
      }
      cron_config: {
        Row: {
          created_at: string
          key: string
          value: string
        }
        Insert: {
          created_at?: string
          key: string
          value: string
        }
        Update: {
          created_at?: string
          key?: string
          value?: string
        }
        Relationships: []
      }
      diagnostic_attempts: {
        Row: {
          answers: Json
          created_at: string
          current_score: number
          id: string
          is_latest: boolean
          level: string
          plan: Json
          target_score: number
          updated_at: string
          user_id: string
          user_level: number
          xp: number
        }
        Insert: {
          answers: Json
          created_at?: string
          current_score: number
          id?: string
          is_latest?: boolean
          level: string
          plan: Json
          target_score: number
          updated_at?: string
          user_id: string
          user_level?: number
          xp?: number
        }
        Update: {
          answers?: Json
          created_at?: string
          current_score?: number
          id?: string
          is_latest?: boolean
          level?: string
          plan?: Json
          target_score?: number
          updated_at?: string
          user_id?: string
          user_level?: number
          xp?: number
        }
        Relationships: []
      }
      email_log: {
        Row: {
          email_type: string
          id: string
          ref: string
          sent_at: string
          user_id: string
        }
        Insert: {
          email_type: string
          id?: string
          ref?: string
          sent_at?: string
          user_id: string
        }
        Update: {
          email_type?: string
          id?: string
          ref?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      essays: {
        Row: {
          correction: Json
          created_at: string
          id: string
          nota_total: number
          text: string
          theme: string
          updated_at: string
          user_id: string
          word_count: number
        }
        Insert: {
          correction: Json
          created_at?: string
          id?: string
          nota_total: number
          text: string
          theme: string
          updated_at?: string
          user_id: string
          word_count?: number
        }
        Update: {
          correction?: Json
          created_at?: string
          id?: string
          nota_total?: number
          text?: string
          theme?: string
          updated_at?: string
          user_id?: string
          word_count?: number
        }
        Relationships: []
      }
      event_missions: {
        Row: {
          ai_meta: Json | null
          category: string
          completed_at: string | null
          created_at: string
          description: string | null
          difficulty: string
          event_id: string
          id: string
          progress: number
          status: string
          target: number
          title: string
          user_id: string
          xp_reward: number
        }
        Insert: {
          ai_meta?: Json | null
          category?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          difficulty?: string
          event_id: string
          id?: string
          progress?: number
          status?: string
          target?: number
          title: string
          user_id: string
          xp_reward?: number
        }
        Update: {
          ai_meta?: Json | null
          category?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          difficulty?: string
          event_id?: string
          id?: string
          progress?: number
          status?: string
          target?: number
          title?: string
          user_id?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_missions_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "season_events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_participants: {
        Row: {
          event_id: string
          id: string
          joined_at: string
          last_activity_at: string
          missions_done: number
          score: number
          streak_in_event: number
          user_id: string
        }
        Insert: {
          event_id: string
          id?: string
          joined_at?: string
          last_activity_at?: string
          missions_done?: number
          score?: number
          streak_in_event?: number
          user_id: string
        }
        Update: {
          event_id?: string
          id?: string
          joined_at?: string
          last_activity_at?: string
          missions_done?: number
          score?: number
          streak_in_event?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_participants_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "season_events"
            referencedColumns: ["id"]
          },
        ]
      }
      funnel_events: {
        Row: {
          context: string
          created_at: string
          from_path: string | null
          id: string
          metadata: Json
          plan: string | null
          session_id: string | null
          source: string | null
          step: string
          user_id: string | null
        }
        Insert: {
          context: string
          created_at?: string
          from_path?: string | null
          id?: string
          metadata?: Json
          plan?: string | null
          session_id?: string | null
          source?: string | null
          step: string
          user_id?: string | null
        }
        Update: {
          context?: string
          created_at?: string
          from_path?: string | null
          id?: string
          metadata?: Json
          plan?: string | null
          session_id?: string | null
          source?: string | null
          step?: string
          user_id?: string | null
        }
        Relationships: []
      }
      lesson_messages: {
        Row: {
          body: string
          created_at: string
          emoji: string | null
          id: string
          is_highlighted: boolean
          is_pinned: boolean
          kind: string
          lesson_id: string
          user_id: string
        }
        Insert: {
          body?: string
          created_at?: string
          emoji?: string | null
          id?: string
          is_highlighted?: boolean
          is_pinned?: boolean
          kind?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          emoji?: string | null
          id?: string
          is_highlighted?: boolean
          is_pinned?: boolean
          kind?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_messages_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons_live"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons_live: {
        Row: {
          ai_processed_at: string | null
          class_id: string | null
          created_at: string
          description: string | null
          duration_minutes: number | null
          ended_at: string | null
          flashcards: Json
          id: string
          is_public: boolean
          meeting_url: string | null
          owner_id: string
          recording_mime: string | null
          recording_path: string | null
          recording_size: number | null
          scheduled_at: string
          started_at: string | null
          status: Database["public"]["Enums"]["lesson_live_status"]
          subject: string | null
          summary: string | null
          title: string
          transcript: string | null
          updated_at: string
        }
        Insert: {
          ai_processed_at?: string | null
          class_id?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          ended_at?: string | null
          flashcards?: Json
          id?: string
          is_public?: boolean
          meeting_url?: string | null
          owner_id: string
          recording_mime?: string | null
          recording_path?: string | null
          recording_size?: number | null
          scheduled_at?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["lesson_live_status"]
          subject?: string | null
          summary?: string | null
          title: string
          transcript?: string | null
          updated_at?: string
        }
        Update: {
          ai_processed_at?: string | null
          class_id?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          ended_at?: string | null
          flashcards?: Json
          id?: string
          is_public?: boolean
          meeting_url?: string | null
          owner_id?: string
          recording_mime?: string | null
          recording_path?: string | null
          recording_size?: number | null
          scheduled_at?: string
          started_at?: string | null
          status?: Database["public"]["Enums"]["lesson_live_status"]
          subject?: string | null
          summary?: string | null
          title?: string
          transcript?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      marketing_campaigns: {
        Row: {
          audience: string | null
          channel: string
          clicked_count: number
          content: string | null
          converted_count: number
          coupon_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          ended_at: string | null
          id: string
          leads_count: number
          name: string
          opened_count: number
          revenue_cents: number
          scheduled_at: string | null
          sent_count: number
          started_at: string | null
          status: string
          subject: string | null
          updated_at: string
        }
        Insert: {
          audience?: string | null
          channel: string
          clicked_count?: number
          content?: string | null
          converted_count?: number
          coupon_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ended_at?: string | null
          id?: string
          leads_count?: number
          name: string
          opened_count?: number
          revenue_cents?: number
          scheduled_at?: string | null
          sent_count?: number
          started_at?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Update: {
          audience?: string | null
          channel?: string
          clicked_count?: number
          content?: string | null
          converted_count?: number
          coupon_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          ended_at?: string | null
          id?: string
          leads_count?: number
          name?: string
          opened_count?: number
          revenue_cents?: number
          scheduled_at?: string | null
          sent_count?: number
          started_at?: string | null
          status?: string
          subject?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_campaigns_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "marketing_coupons"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_coupons: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          description: string | null
          discount_type: string
          discount_value: number
          id: string
          is_active: boolean
          max_uses: number | null
          updated_at: string
          used_count: number
          valid_from: string | null
          valid_until: string | null
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          discount_type: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          updated_at?: string
          used_count?: number
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          updated_at?: string
          used_count?: number
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: []
      }
      marketing_landing_pages: {
        Row: {
          campaign_id: string | null
          content: Json
          conversions: number
          created_at: string
          created_by: string | null
          cta_label: string | null
          cta_url: string | null
          headline: string | null
          id: string
          slug: string
          status: string
          subheadline: string | null
          title: string
          updated_at: string
          visits: number
        }
        Insert: {
          campaign_id?: string | null
          content?: Json
          conversions?: number
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          headline?: string | null
          id?: string
          slug: string
          status?: string
          subheadline?: string | null
          title: string
          updated_at?: string
          visits?: number
        }
        Update: {
          campaign_id?: string | null
          content?: Json
          conversions?: number
          created_at?: string
          created_by?: string | null
          cta_label?: string | null
          cta_url?: string | null
          headline?: string | null
          id?: string
          slug?: string
          status?: string
          subheadline?: string | null
          title?: string
          updated_at?: string
          visits?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketing_landing_pages_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_leads: {
        Row: {
          campaign_id: string | null
          created_at: string
          email: string | null
          id: string
          landing_page_id: string | null
          metadata: Json
          name: string | null
          phone: string | null
          source: string | null
          status: string
          updated_at: string
          value_cents: number
        }
        Insert: {
          campaign_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          landing_page_id?: string | null
          metadata?: Json
          name?: string | null
          phone?: string | null
          source?: string | null
          status?: string
          updated_at?: string
          value_cents?: number
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          email?: string | null
          id?: string
          landing_page_id?: string | null
          metadata?: Json
          name?: string | null
          phone?: string | null
          source?: string | null
          status?: string
          updated_at?: string
          value_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketing_leads_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_leads_landing_page_id_fkey"
            columns: ["landing_page_id"]
            isOneToOne: false
            referencedRelation: "marketing_landing_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_messages: {
        Row: {
          body: string | null
          campaign_id: string | null
          channel: string
          clicked_at: string | null
          created_at: string
          error: string | null
          id: string
          opened_at: string | null
          recipient: string
          sent_at: string | null
          status: string
          subject: string | null
        }
        Insert: {
          body?: string | null
          campaign_id?: string | null
          channel: string
          clicked_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          opened_at?: string | null
          recipient: string
          sent_at?: string | null
          status?: string
          subject?: string | null
        }
        Update: {
          body?: string | null
          campaign_id?: string | null
          channel?: string
          clicked_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          opened_at?: string | null
          recipient?: string
          sent_at?: string | null
          status?: string
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_messages_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string
          created_at: string
          cta_label: string | null
          cta_to: string | null
          icon: string | null
          id: string
          metadata: Json
          priority: string
          read: boolean
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body: string
          created_at?: string
          cta_label?: string | null
          cta_to?: string | null
          icon?: string | null
          id?: string
          metadata?: Json
          priority?: string
          read?: boolean
          read_at?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string
          created_at?: string
          cta_label?: string | null
          cta_to?: string | null
          icon?: string | null
          id?: string
          metadata?: Json
          priority?: string
          read?: boolean
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      offline_sync_log: {
        Row: {
          client_op_id: string
          op_type: string
          payload: Json | null
          processed_at: string
          user_id: string
        }
        Insert: {
          client_op_id: string
          op_type: string
          payload?: Json | null
          processed_at?: string
          user_id: string
        }
        Update: {
          client_op_id?: string
          op_type?: string
          payload?: Json | null
          processed_at?: string
          user_id?: string
        }
        Relationships: []
      }
      premium_access_alerts: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          alert_key: string
          alert_type: string
          created_at: string
          denied_count: number
          id: string
          metadata: Json
          threshold: number
          unique_users: number
          window_minutes: number
        }
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          alert_key: string
          alert_type: string
          created_at?: string
          denied_count: number
          id?: string
          metadata?: Json
          threshold: number
          unique_users?: number
          window_minutes: number
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          alert_key?: string
          alert_type?: string
          created_at?: string
          denied_count?: number
          id?: string
          metadata?: Json
          threshold?: number
          unique_users?: number
          window_minutes?: number
        }
        Relationships: []
      }
      premium_access_blocks: {
        Row: {
          created_at: string
          created_by_alert_id: string | null
          created_by_user: string | null
          expires_at: string
          id: string
          key: string
          key_type: string
          metadata: Json
          reason: string
          revoked_at: string | null
          revoked_by: string | null
        }
        Insert: {
          created_at?: string
          created_by_alert_id?: string | null
          created_by_user?: string | null
          expires_at: string
          id?: string
          key: string
          key_type: string
          metadata?: Json
          reason: string
          revoked_at?: string | null
          revoked_by?: string | null
        }
        Update: {
          created_at?: string
          created_by_alert_id?: string | null
          created_by_user?: string | null
          expires_at?: string
          id?: string
          key?: string
          key_type?: string
          metadata?: Json
          reason?: string
          revoked_at?: string | null
          revoked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "premium_access_blocks_created_by_alert_id_fkey"
            columns: ["created_by_alert_id"]
            isOneToOne: false
            referencedRelation: "premium_access_alerts"
            referencedColumns: ["id"]
          },
        ]
      }
      premium_access_logs: {
        Row: {
          created_at: string
          has_active_subscription: boolean
          id: string
          is_admin: boolean
          metadata: Json
          outcome: string
          reason: string | null
          resource: string
          user_id: string | null
        }
        Insert: {
          created_at?: string
          has_active_subscription?: boolean
          id?: string
          is_admin?: boolean
          metadata?: Json
          outcome: string
          reason?: string | null
          resource: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          has_active_subscription?: boolean
          id?: string
          is_admin?: boolean
          metadata?: Json
          outcome?: string
          reason?: string | null
          resource?: string
          user_id?: string | null
        }
        Relationships: []
      }
      premium_alert_settings: {
        Row: {
          auto_block_ttl_min_ip: number
          auto_block_ttl_min_resource: number
          cooldown_minutes: number
          created_at: string
          escalation_alerts: number
          escalation_window_min: number
          id: boolean
          ip_threshold: number
          resource_threshold: number
          updated_at: string
          updated_by: string | null
          window_minutes: number
        }
        Insert: {
          auto_block_ttl_min_ip?: number
          auto_block_ttl_min_resource?: number
          cooldown_minutes?: number
          created_at?: string
          escalation_alerts?: number
          escalation_window_min?: number
          id?: boolean
          ip_threshold?: number
          resource_threshold?: number
          updated_at?: string
          updated_by?: string | null
          window_minutes?: number
        }
        Update: {
          auto_block_ttl_min_ip?: number
          auto_block_ttl_min_resource?: number
          cooldown_minutes?: number
          created_at?: string
          escalation_alerts?: number
          escalation_window_min?: number
          id?: boolean
          ip_threshold?: number
          resource_threshold?: number
          updated_at?: string
          updated_by?: string | null
          window_minutes?: number
        }
        Relationships: []
      }
      pricing_plans: {
        Row: {
          annual_from_price: number | null
          annual_price: number
          badge: string | null
          benefits: Json
          created_at: string
          cta_label: string | null
          display_order: number
          highlight_color: string
          id: string
          is_active: boolean
          is_highlighted: boolean
          monthly_price: number
          name: string
          slug: string
          stripe_annual_price_id: string | null
          stripe_monthly_price_id: string | null
          tagline: string | null
          updated_at: string
        }
        Insert: {
          annual_from_price?: number | null
          annual_price?: number
          badge?: string | null
          benefits?: Json
          created_at?: string
          cta_label?: string | null
          display_order?: number
          highlight_color?: string
          id?: string
          is_active?: boolean
          is_highlighted?: boolean
          monthly_price?: number
          name: string
          slug: string
          stripe_annual_price_id?: string | null
          stripe_monthly_price_id?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          annual_from_price?: number | null
          annual_price?: number
          badge?: string | null
          benefits?: Json
          created_at?: string
          cta_label?: string | null
          display_order?: number
          highlight_color?: string
          id?: string
          is_active?: boolean
          is_highlighted?: boolean
          monthly_price?: number
          name?: string
          slug?: string
          stripe_annual_price_id?: string | null
          stripe_monthly_price_id?: string | null
          tagline?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          selected_avatar: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          selected_avatar?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          selected_avatar?: string
          updated_at?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          user_id: string
        }
        Insert: {
          code: string
          created_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_stats: {
        Row: {
          badges: Json
          current_streak_days: number
          last_conversion_at: string | null
          total_converted: number
          total_invites: number
          total_xp: number
          updated_at: string
          user_id: string
          week_anchor: string
          weekly_converted: number
        }
        Insert: {
          badges?: Json
          current_streak_days?: number
          last_conversion_at?: string | null
          total_converted?: number
          total_invites?: number
          total_xp?: number
          updated_at?: string
          user_id: string
          week_anchor?: string
          weekly_converted?: number
        }
        Update: {
          badges?: Json
          current_streak_days?: number
          last_conversion_at?: string | null
          total_converted?: number
          total_invites?: number
          total_xp?: number
          updated_at?: string
          user_id?: string
          week_anchor?: string
          weekly_converted?: number
        }
        Relationships: []
      }
      referrals: {
        Row: {
          code: string
          converted_at: string | null
          created_at: string
          device_hash: string | null
          id: string
          invited_email: string | null
          invited_user_id: string | null
          ip_address: string | null
          referrer_id: string
          rewards: Json
          status: string
          user_agent: string | null
          xp_awarded: number
        }
        Insert: {
          code: string
          converted_at?: string | null
          created_at?: string
          device_hash?: string | null
          id?: string
          invited_email?: string | null
          invited_user_id?: string | null
          ip_address?: string | null
          referrer_id: string
          rewards?: Json
          status?: string
          user_agent?: string | null
          xp_awarded?: number
        }
        Update: {
          code?: string
          converted_at?: string | null
          created_at?: string
          device_hash?: string | null
          id?: string
          invited_email?: string | null
          invited_user_id?: string | null
          ip_address?: string | null
          referrer_id?: string
          rewards?: Json
          status?: string
          user_agent?: string | null
          xp_awarded?: number
        }
        Relationships: []
      }
      role_access_logs: {
        Row: {
          created_at: string
          id: string
          ip_address: string | null
          metadata: Json
          outcome: string
          reason: string | null
          required_roles: string[]
          resource: string
          user_agent: string | null
          user_id: string | null
          user_roles: string[]
        }
        Insert: {
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json
          outcome: string
          reason?: string | null
          required_roles: string[]
          resource: string
          user_agent?: string | null
          user_id?: string | null
          user_roles?: string[]
        }
        Update: {
          created_at?: string
          id?: string
          ip_address?: string | null
          metadata?: Json
          outcome?: string
          reason?: string | null
          required_roles?: string[]
          resource?: string
          user_agent?: string | null
          user_id?: string | null
          user_roles?: string[]
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          created_at: string
          permission_key: string
          role: string
        }
        Insert: {
          created_at?: string
          permission_key: string
          role: string
        }
        Update: {
          created_at?: string
          permission_key?: string
          role?: string
        }
        Relationships: []
      }
      school_audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          details: Json | null
          id: string
          school_id: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          school_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          school_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_audit_logs_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_classrooms: {
        Row: {
          classroom_code: string
          code_active: boolean
          created_at: string
          grade: string | null
          id: string
          name: string
          school_id: string
        }
        Insert: {
          classroom_code: string
          code_active?: boolean
          created_at?: string
          grade?: string | null
          id?: string
          name: string
          school_id: string
        }
        Update: {
          classroom_code?: string
          code_active?: boolean
          created_at?: string
          grade?: string | null
          id?: string
          name?: string
          school_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_classrooms_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_contracts: {
        Row: {
          billing_cycle: string
          cancellation_reason: string | null
          cancelled_at: string | null
          contract_end_date: string | null
          contract_number: string
          contract_start_date: string
          created_at: string
          first_billing_date: string | null
          id: string
          plan_id: string
          previous_contract_id: string | null
          price_cents_snapshot: number
          request_id: string | null
          school_id: string
          status: Database["public"]["Enums"]["school_contract_status"]
          student_limit_snapshot: number
          trial_end_date: string | null
          trial_start_date: string | null
          updated_at: string
        }
        Insert: {
          billing_cycle: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          contract_end_date?: string | null
          contract_number: string
          contract_start_date?: string
          created_at?: string
          first_billing_date?: string | null
          id?: string
          plan_id: string
          previous_contract_id?: string | null
          price_cents_snapshot: number
          request_id?: string | null
          school_id: string
          status?: Database["public"]["Enums"]["school_contract_status"]
          student_limit_snapshot: number
          trial_end_date?: string | null
          trial_start_date?: string | null
          updated_at?: string
        }
        Update: {
          billing_cycle?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          contract_end_date?: string | null
          contract_number?: string
          contract_start_date?: string
          created_at?: string
          first_billing_date?: string | null
          id?: string
          plan_id?: string
          previous_contract_id?: string | null
          price_cents_snapshot?: number
          request_id?: string | null
          school_id?: string
          status?: Database["public"]["Enums"]["school_contract_status"]
          student_limit_snapshot?: number
          trial_end_date?: string | null
          trial_start_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_contracts_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "school_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_contracts_previous_contract_id_fkey"
            columns: ["previous_contract_id"]
            isOneToOne: false
            referencedRelation: "school_contracts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_contracts_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "school_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_contracts_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_directors: {
        Row: {
          cpf: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string | null
          role_title: string | null
          school_id: string
          user_id: string
        }
        Insert: {
          cpf?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          phone?: string | null
          role_title?: string | null
          school_id: string
          user_id: string
        }
        Update: {
          cpf?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          role_title?: string | null
          school_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_directors_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_plans: {
        Row: {
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          is_custom_quote: boolean
          is_featured: boolean
          name: string
          price_annual_cents: number | null
          price_monthly_cents: number | null
          slug: string
          student_limit: number | null
          tagline: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          is_custom_quote?: boolean
          is_featured?: boolean
          name: string
          price_annual_cents?: number | null
          price_monthly_cents?: number | null
          slug: string
          student_limit?: number | null
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          is_custom_quote?: boolean
          is_featured?: boolean
          name?: string
          price_annual_cents?: number | null
          price_monthly_cents?: number | null
          slug?: string
          student_limit?: number | null
          tagline?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      school_requests: {
        Row: {
          billing_cycle: string
          card_brand: string | null
          card_last4: string | null
          created_at: string
          director_data: Json
          id: string
          plan_id: string
          rejection_reason: string | null
          requester_user_id: string
          resulting_school_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          school_data: Json
          status: string
          stripe_customer_id: string | null
          stripe_payment_method_id: string | null
          student_count_declared: number
          terms_accepted_at: string | null
        }
        Insert: {
          billing_cycle?: string
          card_brand?: string | null
          card_last4?: string | null
          created_at?: string
          director_data: Json
          id?: string
          plan_id: string
          rejection_reason?: string | null
          requester_user_id: string
          resulting_school_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_data: Json
          status?: string
          stripe_customer_id?: string | null
          stripe_payment_method_id?: string | null
          student_count_declared: number
          terms_accepted_at?: string | null
        }
        Update: {
          billing_cycle?: string
          card_brand?: string | null
          card_last4?: string | null
          created_at?: string
          director_data?: Json
          id?: string
          plan_id?: string
          rejection_reason?: string | null
          requester_user_id?: string
          resulting_school_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          school_data?: Json
          status?: string
          stripe_customer_id?: string | null
          stripe_payment_method_id?: string | null
          student_count_declared?: number
          terms_accepted_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_requests_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "school_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_requests_resulting_school_id_fkey"
            columns: ["resulting_school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      school_students: {
        Row: {
          classroom_id: string | null
          cpf: string | null
          created_at: string
          email: string
          full_name: string
          id: string
          registration_number: string | null
          school_id: string
          status: string
          user_id: string | null
        }
        Insert: {
          classroom_id?: string | null
          cpf?: string | null
          created_at?: string
          email: string
          full_name: string
          id?: string
          registration_number?: string | null
          school_id: string
          status?: string
          user_id?: string | null
        }
        Update: {
          classroom_id?: string | null
          cpf?: string | null
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          registration_number?: string | null
          school_id?: string
          status?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "school_students_classroom_id_fkey"
            columns: ["classroom_id"]
            isOneToOne: false
            referencedRelation: "school_classrooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "school_students_school_id_fkey"
            columns: ["school_id"]
            isOneToOne: false
            referencedRelation: "schools"
            referencedColumns: ["id"]
          },
        ]
      }
      schools: {
        Row: {
          address_city: string | null
          address_complement: string | null
          address_district: string | null
          address_number: string | null
          address_state: string | null
          address_street: string | null
          address_zip: string | null
          cnpj: string
          created_at: string
          id: string
          institutional_email: string
          legal_name: string
          phone: string | null
          plan_id: string | null
          school_code: string
          status: Database["public"]["Enums"]["school_status"]
          student_limit: number | null
          trade_name: string
          updated_at: string
          website: string | null
        }
        Insert: {
          address_city?: string | null
          address_complement?: string | null
          address_district?: string | null
          address_number?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          cnpj: string
          created_at?: string
          id?: string
          institutional_email: string
          legal_name: string
          phone?: string | null
          plan_id?: string | null
          school_code: string
          status?: Database["public"]["Enums"]["school_status"]
          student_limit?: number | null
          trade_name: string
          updated_at?: string
          website?: string | null
        }
        Update: {
          address_city?: string | null
          address_complement?: string | null
          address_district?: string | null
          address_number?: string | null
          address_state?: string | null
          address_street?: string | null
          address_zip?: string | null
          cnpj?: string
          created_at?: string
          id?: string
          institutional_email?: string
          legal_name?: string
          phone?: string | null
          plan_id?: string | null
          school_code?: string
          status?: Database["public"]["Enums"]["school_status"]
          student_limit?: number | null
          trade_name?: string
          updated_at?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "schools_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "school_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      season_events: {
        Row: {
          accent_color: string
          banner_emoji: string
          created_at: string
          description: string | null
          ends_at: string
          id: string
          is_active: boolean
          reward_xp: number
          slug: string
          starts_at: string
          theme: string
          title: string
          updated_at: string
        }
        Insert: {
          accent_color?: string
          banner_emoji?: string
          created_at?: string
          description?: string | null
          ends_at: string
          id?: string
          is_active?: boolean
          reward_xp?: number
          slug: string
          starts_at: string
          theme?: string
          title: string
          updated_at?: string
        }
        Update: {
          accent_color?: string
          banner_emoji?: string
          created_at?: string
          description?: string | null
          ends_at?: string
          id?: string
          is_active?: boolean
          reward_xp?: number
          slug?: string
          starts_at?: string
          theme?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      security_audit_logs: {
        Row: {
          action_type: string
          actor_email: string | null
          actor_role: string | null
          category: string
          created_at: string
          description: string | null
          id: string
          ip_address: string | null
          metadata: Json
          status: string
          target_id: string | null
          target_type: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          action_type: string
          actor_email?: string | null
          actor_role?: string | null
          category: string
          created_at?: string
          description?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json
          status?: string
          target_id?: string | null
          target_type?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action_type?: string
          actor_email?: string | null
          actor_role?: string | null
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          ip_address?: string | null
          metadata?: Json
          status?: string
          target_id?: string | null
          target_type?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      stripe_webhook_events: {
        Row: {
          created_at: string
          environment: string
          error_message: string | null
          event_id: string
          id: string
          payload: Json | null
          processed_at: string | null
          status: string
          type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          environment: string
          error_message?: string | null
          event_id: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          status?: string
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          environment?: string
          error_message?: string | null
          event_id?: string
          id?: string
          payload?: Json | null
          processed_at?: string | null
          status?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      study_plans: {
        Row: {
          ai_meta: Json
          available_days: string[]
          created_at: string
          daily_minutes: number
          exam_date: string | null
          goal_course: string | null
          goal_university: string | null
          id: string
          intensity: string
          routine_notes: string | null
          status: string
          strong_subjects: string[]
          target_score: number | null
          updated_at: string
          user_id: string
          weak_subjects: string[]
        }
        Insert: {
          ai_meta?: Json
          available_days?: string[]
          created_at?: string
          daily_minutes?: number
          exam_date?: string | null
          goal_course?: string | null
          goal_university?: string | null
          id?: string
          intensity?: string
          routine_notes?: string | null
          status?: string
          strong_subjects?: string[]
          target_score?: number | null
          updated_at?: string
          user_id: string
          weak_subjects?: string[]
        }
        Update: {
          ai_meta?: Json
          available_days?: string[]
          created_at?: string
          daily_minutes?: number
          exam_date?: string | null
          goal_course?: string | null
          goal_university?: string | null
          id?: string
          intensity?: string
          routine_notes?: string | null
          status?: string
          strong_subjects?: string[]
          target_score?: number | null
          updated_at?: string
          user_id?: string
          weak_subjects?: string[]
        }
        Relationships: []
      }
      study_tasks: {
        Row: {
          area: string | null
          completed_at: string | null
          created_at: string
          difficulty: string | null
          duration_minutes: number
          id: string
          kind: string
          notes: string | null
          plan_id: string
          priority: number
          scheduled_date: string
          start_time: string | null
          status: string
          topic: string
          updated_at: string
          user_id: string
          xp_reward: number
        }
        Insert: {
          area?: string | null
          completed_at?: string | null
          created_at?: string
          difficulty?: string | null
          duration_minutes?: number
          id?: string
          kind?: string
          notes?: string | null
          plan_id: string
          priority?: number
          scheduled_date: string
          start_time?: string | null
          status?: string
          topic: string
          updated_at?: string
          user_id: string
          xp_reward?: number
        }
        Update: {
          area?: string | null
          completed_at?: string | null
          created_at?: string
          difficulty?: string | null
          duration_minutes?: number
          id?: string
          kind?: string
          notes?: string | null
          plan_id?: string
          priority?: number
          scheduled_date?: string
          start_time?: string | null
          status?: string
          topic?: string
          updated_at?: string
          user_id?: string
          xp_reward?: number
        }
        Relationships: [
          {
            foreignKeyName: "study_tasks_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cakto_customer_email: string | null
          cakto_transaction_id: string | null
          cancel_at_period_end: boolean | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          plan: string | null
          price_id: string | null
          product_id: string | null
          status: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          cakto_customer_email?: string | null
          cakto_transaction_id?: string | null
          cancel_at_period_end?: boolean | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          plan?: string | null
          price_id?: string | null
          product_id?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cakto_customer_email?: string | null
          cakto_transaction_id?: string | null
          cancel_at_period_end?: boolean | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          plan?: string | null
          price_id?: string | null
          product_id?: string | null
          status?: Database["public"]["Enums"]["subscription_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          attachments: Json
          author_id: string | null
          author_role: string
          body: string
          created_at: string
          id: string
          ticket_id: string
          visibility: string
        }
        Insert: {
          attachments?: Json
          author_id?: string | null
          author_role?: string
          body: string
          created_at?: string
          id?: string
          ticket_id: string
          visibility?: string
        }
        Update: {
          attachments?: Json
          author_id?: string | null
          author_role?: string
          body?: string
          created_at?: string
          id?: string
          ticket_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_events: {
        Row: {
          actor_id: string | null
          created_at: string
          detail: Json
          event_type: string
          id: string
          ticket_id: string
        }
        Insert: {
          actor_id?: string | null
          created_at?: string
          detail?: Json
          event_type: string
          id?: string
          ticket_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          detail?: Json
          event_type?: string
          id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_events_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          category: string
          closed_at: string | null
          created_at: string
          description: string | null
          id: string
          last_activity_at: string
          priority: string
          resolved_at: string | null
          status: string
          subject: string
          updated_at: string
          user_id: string
        }
        Insert: {
          assigned_to?: string | null
          category?: string
          closed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          last_activity_at?: string
          priority?: string
          resolved_at?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          closed_at?: string | null
          created_at?: string
          description?: string | null
          id?: string
          last_activity_at?: string
          priority?: string
          resolved_at?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      teacher_activities: {
        Row: {
          audience: string
          class_ids: string[]
          created_at: string
          description: string | null
          due_at: string | null
          duration_minutes: number | null
          file_mime: string | null
          file_name: string | null
          file_path: string | null
          file_size: number | null
          id: string
          is_published: boolean
          kind: string
          max_score: number | null
          meet_url: string | null
          starts_at: string | null
          subject: string | null
          teacher_id: string
          thumbnail_url: string | null
          title: string
          updated_at: string
          video_url: string | null
        }
        Insert: {
          audience?: string
          class_ids?: string[]
          created_at?: string
          description?: string | null
          due_at?: string | null
          duration_minutes?: number | null
          file_mime?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          is_published?: boolean
          kind: string
          max_score?: number | null
          meet_url?: string | null
          starts_at?: string | null
          subject?: string | null
          teacher_id: string
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          audience?: string
          class_ids?: string[]
          created_at?: string
          description?: string | null
          due_at?: string | null
          duration_minutes?: number | null
          file_mime?: string | null
          file_name?: string | null
          file_path?: string | null
          file_size?: number | null
          id?: string
          is_published?: boolean
          kind?: string
          max_score?: number | null
          meet_url?: string | null
          starts_at?: string | null
          subject?: string | null
          teacher_id?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: []
      }
      teacher_ai_usage: {
        Row: {
          created_at: string
          id: string
          teacher_id: string
          tool: string
        }
        Insert: {
          created_at?: string
          id?: string
          teacher_id: string
          tool: string
        }
        Update: {
          created_at?: string
          id?: string
          teacher_id?: string
          tool?: string
        }
        Relationships: []
      }
      teacher_announcements: {
        Row: {
          body: string
          course_id: string | null
          created_at: string
          id: string
          lesson_id: string | null
          priority: string
          published_at: string | null
          status: string
          teacher_id: string
          title: string
          updated_at: string
        }
        Insert: {
          body: string
          course_id?: string | null
          created_at?: string
          id?: string
          lesson_id?: string | null
          priority?: string
          published_at?: string | null
          status?: string
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          course_id?: string | null
          created_at?: string
          id?: string
          lesson_id?: string | null
          priority?: string
          published_at?: string | null
          status?: string
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_announcements_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_announcements_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_application_files: {
        Row: {
          application_id: string
          created_at: string
          filename: string
          id: string
          kind: string
          path: string
          user_id: string
        }
        Insert: {
          application_id: string
          created_at?: string
          filename: string
          id?: string
          kind: string
          path: string
          user_id: string
        }
        Update: {
          application_id?: string
          created_at?: string
          filename?: string
          id?: string
          kind?: string
          path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_application_files_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "teacher_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_applications: {
        Row: {
          bank_info: Json
          birth_date: string | null
          created_at: string
          education: string
          experience_summary: string
          experience_years: number
          full_name: string
          id: string
          links: Json
          phone: string | null
          resume_url: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sex: string | null
          specialty: string
          status: Database["public"]["Enums"]["teacher_application_status"]
          updated_at: string
          user_id: string
          video_url: string | null
        }
        Insert: {
          bank_info?: Json
          birth_date?: string | null
          created_at?: string
          education: string
          experience_summary: string
          experience_years?: number
          full_name: string
          id?: string
          links?: Json
          phone?: string | null
          resume_url?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sex?: string | null
          specialty: string
          status?: Database["public"]["Enums"]["teacher_application_status"]
          updated_at?: string
          user_id: string
          video_url?: string | null
        }
        Update: {
          bank_info?: Json
          birth_date?: string | null
          created_at?: string
          education?: string
          experience_summary?: string
          experience_years?: number
          full_name?: string
          id?: string
          links?: Json
          phone?: string | null
          resume_url?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sex?: string | null
          specialty?: string
          status?: Database["public"]["Enums"]["teacher_application_status"]
          updated_at?: string
          user_id?: string
          video_url?: string | null
        }
        Relationships: []
      }
      teacher_certificate_templates: {
        Row: {
          body_text: string
          course_id: string | null
          created_at: string
          id: string
          is_active: boolean
          is_default: boolean
          logo_url: string | null
          name: string
          primary_color: string
          secondary_color: string
          signature_name: string
          signature_title: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          body_text?: string
          course_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          logo_url?: string | null
          name: string
          primary_color?: string
          secondary_color?: string
          signature_name?: string
          signature_title?: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          body_text?: string
          course_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_default?: boolean
          logo_url?: string | null
          name?: string
          primary_color?: string
          secondary_color?: string
          signature_name?: string
          signature_title?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_certificate_templates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_certificates_issued: {
        Row: {
          completed_at: string
          course_id: string | null
          course_title: string
          created_at: string
          final_score: number | null
          id: string
          status: string
          student_id: string
          student_name: string
          teacher_id: string
          template_id: string | null
          updated_at: string
          verification_code: string
        }
        Insert: {
          completed_at?: string
          course_id?: string | null
          course_title: string
          created_at?: string
          final_score?: number | null
          id?: string
          status?: string
          student_id: string
          student_name: string
          teacher_id: string
          template_id?: string | null
          updated_at?: string
          verification_code?: string
        }
        Update: {
          completed_at?: string
          course_id?: string | null
          course_title?: string
          created_at?: string
          final_score?: number | null
          id?: string
          status?: string
          student_id?: string
          student_name?: string
          teacher_id?: string
          template_id?: string | null
          updated_at?: string
          verification_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_certificates_issued_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_certificates_issued_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "teacher_certificate_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_coupons: {
        Row: {
          code: string
          course_id: string | null
          created_at: string
          discount_type: string
          discount_value: number
          id: string
          is_active: boolean
          max_uses: number | null
          teacher_id: string
          updated_at: string
          uses_count: number
          valid_from: string
          valid_until: string | null
        }
        Insert: {
          code: string
          course_id?: string | null
          created_at?: string
          discount_type: string
          discount_value: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          teacher_id: string
          updated_at?: string
          uses_count?: number
          valid_from?: string
          valid_until?: string | null
        }
        Update: {
          code?: string
          course_id?: string | null
          created_at?: string
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          teacher_id?: string
          updated_at?: string
          uses_count?: number
          valid_from?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_coupons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_essay_prompts: {
        Row: {
          class_id: string | null
          course_id: string | null
          created_at: string
          criteria: string | null
          due_at: string | null
          id: string
          lesson_id: string | null
          max_words: number
          min_words: number
          motivational_text: string | null
          owner_id: string
          status: string
          theme: string
          title: string
          updated_at: string
        }
        Insert: {
          class_id?: string | null
          course_id?: string | null
          created_at?: string
          criteria?: string | null
          due_at?: string | null
          id?: string
          lesson_id?: string | null
          max_words?: number
          min_words?: number
          motivational_text?: string | null
          owner_id: string
          status?: string
          theme: string
          title: string
          updated_at?: string
        }
        Update: {
          class_id?: string | null
          course_id?: string | null
          created_at?: string
          criteria?: string | null
          due_at?: string | null
          id?: string
          lesson_id?: string | null
          max_words?: number
          min_words?: number
          motivational_text?: string | null
          owner_id?: string
          status?: string
          theme?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_essay_prompts_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_essay_prompts_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_essay_prompts_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_essay_submissions: {
        Row: {
          annotations: Json
          c1_score: number | null
          c2_score: number | null
          c3_score: number | null
          c4_score: number | null
          c5_score: number | null
          content: string
          corrected_at: string | null
          created_at: string
          feedback_media_url: string | null
          general_comment: string | null
          id: string
          next_steps: string | null
          prompt_id: string
          status: string
          student_id: string
          submitted_at: string | null
          teacher_id: string
          total_score: number | null
          updated_at: string
          word_count: number
        }
        Insert: {
          annotations?: Json
          c1_score?: number | null
          c2_score?: number | null
          c3_score?: number | null
          c4_score?: number | null
          c5_score?: number | null
          content?: string
          corrected_at?: string | null
          created_at?: string
          feedback_media_url?: string | null
          general_comment?: string | null
          id?: string
          next_steps?: string | null
          prompt_id: string
          status?: string
          student_id: string
          submitted_at?: string | null
          teacher_id: string
          total_score?: number | null
          updated_at?: string
          word_count?: number
        }
        Update: {
          annotations?: Json
          c1_score?: number | null
          c2_score?: number | null
          c3_score?: number | null
          c4_score?: number | null
          c5_score?: number | null
          content?: string
          corrected_at?: string | null
          created_at?: string
          feedback_media_url?: string | null
          general_comment?: string | null
          id?: string
          next_steps?: string | null
          prompt_id?: string
          status?: string
          student_id?: string
          submitted_at?: string | null
          teacher_id?: string
          total_score?: number | null
          updated_at?: string
          word_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "teacher_essay_submissions_prompt_id_fkey"
            columns: ["prompt_id"]
            isOneToOne: false
            referencedRelation: "teacher_essay_prompts"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_exam_questions: {
        Row: {
          created_at: string
          exam_id: string
          id: string
          order_index: number
          points: number
          question_id: string
        }
        Insert: {
          created_at?: string
          exam_id: string
          id?: string
          order_index?: number
          points?: number
          question_id: string
        }
        Update: {
          created_at?: string
          exam_id?: string
          id?: string
          order_index?: number
          points?: number
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_exam_questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "teacher_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_exam_questions_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "teacher_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_exams: {
        Row: {
          class_id: string | null
          closes_at: string | null
          course_id: string | null
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          instructions: string | null
          is_final_exam: boolean
          lesson_id: string | null
          opens_at: string | null
          passing_score: number | null
          shuffle_choices: boolean
          shuffle_questions: boolean
          status: string
          teacher_id: string
          title: string
          updated_at: string
        }
        Insert: {
          class_id?: string | null
          closes_at?: string | null
          course_id?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          instructions?: string | null
          is_final_exam?: boolean
          lesson_id?: string | null
          opens_at?: string | null
          passing_score?: number | null
          shuffle_choices?: boolean
          shuffle_questions?: boolean
          status?: string
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          class_id?: string | null
          closes_at?: string | null
          course_id?: string | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          instructions?: string | null
          is_final_exam?: boolean
          lesson_id?: string | null
          opens_at?: string | null
          passing_score?: number | null
          shuffle_choices?: boolean
          shuffle_questions?: boolean
          status?: string
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_exams_class_id_fkey"
            columns: ["class_id"]
            isOneToOne: false
            referencedRelation: "classes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_exams_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_exams_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_files: {
        Row: {
          created_at: string
          description: string | null
          external_url: string | null
          file_url: string | null
          folder: string
          id: string
          kind: string
          mime_type: string | null
          size_bytes: number | null
          tags: string[]
          teacher_id: string
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          external_url?: string | null
          file_url?: string | null
          folder?: string
          id?: string
          kind?: string
          mime_type?: string | null
          size_bytes?: number | null
          tags?: string[]
          teacher_id: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          external_url?: string | null
          file_url?: string | null
          folder?: string
          id?: string
          kind?: string
          mime_type?: string | null
          size_bytes?: number | null
          tags?: string[]
          teacher_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      teacher_payout_details: {
        Row: {
          created_at: string
          payout: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          payout?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          payout?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      teacher_payouts: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          method: string | null
          notes: string | null
          processed_at: string | null
          status: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          amount_cents: number
          created_at?: string
          id?: string
          method?: string | null
          notes?: string | null
          processed_at?: string | null
          status?: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          method?: string | null
          notes?: string | null
          processed_at?: string | null
          status?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      teacher_profiles: {
        Row: {
          avatar_url: string | null
          avg_rating: number
          badges: string[]
          bio: string | null
          cover_url: string | null
          created_at: string
          display_name: string
          headline: string | null
          is_featured: boolean
          preferences: Json
          ranking_score: number
          rating_count: number
          slug: string
          social_instagram: string | null
          social_linkedin: string | null
          social_youtube: string | null
          specialties: string[]
          total_courses: number
          total_students: number
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          avg_rating?: number
          badges?: string[]
          bio?: string | null
          cover_url?: string | null
          created_at?: string
          display_name: string
          headline?: string | null
          is_featured?: boolean
          preferences?: Json
          ranking_score?: number
          rating_count?: number
          slug: string
          social_instagram?: string | null
          social_linkedin?: string | null
          social_youtube?: string | null
          specialties?: string[]
          total_courses?: number
          total_students?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          avg_rating?: number
          badges?: string[]
          bio?: string | null
          cover_url?: string | null
          created_at?: string
          display_name?: string
          headline?: string | null
          is_featured?: boolean
          preferences?: Json
          ranking_score?: number
          rating_count?: number
          slug?: string
          social_instagram?: string | null
          social_linkedin?: string | null
          social_youtube?: string | null
          specialties?: string[]
          total_courses?: number
          total_students?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      teacher_questions: {
        Row: {
          area: string | null
          choices: Json
          competency: string | null
          correct_answer: string | null
          course_id: string | null
          created_at: string
          difficulty: string
          explanation: string | null
          id: string
          image_url: string | null
          lesson_id: string | null
          points: number
          skill: string | null
          source: string | null
          statement: string
          status: string
          subject: string | null
          tags: string[]
          teacher_id: string
          topic: string | null
          type: string
          updated_at: string
          year: number | null
        }
        Insert: {
          area?: string | null
          choices?: Json
          competency?: string | null
          correct_answer?: string | null
          course_id?: string | null
          created_at?: string
          difficulty?: string
          explanation?: string | null
          id?: string
          image_url?: string | null
          lesson_id?: string | null
          points?: number
          skill?: string | null
          source?: string | null
          statement: string
          status?: string
          subject?: string | null
          tags?: string[]
          teacher_id: string
          topic?: string | null
          type?: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          area?: string | null
          choices?: Json
          competency?: string | null
          correct_answer?: string | null
          course_id?: string | null
          created_at?: string
          difficulty?: string
          explanation?: string | null
          id?: string
          image_url?: string | null
          lesson_id?: string | null
          points?: number
          skill?: string | null
          source?: string | null
          statement?: string
          status?: string
          subject?: string | null
          tags?: string[]
          teacher_id?: string
          topic?: string | null
          type?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "teacher_questions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_questions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "course_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_reviews: {
        Row: {
          comment: string | null
          course_id: string | null
          created_at: string
          id: string
          is_published: boolean
          rating: number
          replied_at: string | null
          reply: string | null
          student_id: string
          teacher_id: string
          updated_at: string
        }
        Insert: {
          comment?: string | null
          course_id?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          rating: number
          replied_at?: string | null
          reply?: string | null
          student_id: string
          teacher_id: string
          updated_at?: string
        }
        Update: {
          comment?: string | null
          course_id?: string | null
          created_at?: string
          id?: string
          is_published?: boolean
          rating?: number
          replied_at?: string | null
          reply?: string | null
          student_id?: string
          teacher_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_reviews_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_sales: {
        Row: {
          coupon_id: string | null
          course_id: string
          created_at: string
          discount_cents: number
          external_ref: string | null
          gross_cents: number
          id: string
          net_cents: number
          platform_fee_cents: number
          status: string
          student_id: string | null
          teacher_id: string
        }
        Insert: {
          coupon_id?: string | null
          course_id: string
          created_at?: string
          discount_cents?: number
          external_ref?: string | null
          gross_cents?: number
          id?: string
          net_cents?: number
          platform_fee_cents?: number
          status?: string
          student_id?: string | null
          teacher_id: string
        }
        Update: {
          coupon_id?: string | null
          course_id?: string
          created_at?: string
          discount_cents?: number
          external_ref?: string | null
          gross_cents?: number
          id?: string
          net_cents?: number
          platform_fee_cents?: number
          status?: string
          student_id?: string | null
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_sales_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "teacher_coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teacher_sales_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_thread_messages: {
        Row: {
          attachment_name: string | null
          attachment_url: string | null
          body: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
          thread_id: string
        }
        Insert: {
          attachment_name?: string | null
          attachment_url?: string | null
          body: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
          thread_id: string
        }
        Update: {
          attachment_name?: string | null
          attachment_url?: string | null
          body?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "teacher_thread_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "teacher_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      teacher_threads: {
        Row: {
          created_at: string
          id: string
          last_message_at: string
          peer_id: string
          peer_kind: string
          subject: string | null
          teacher_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_message_at?: string
          peer_id: string
          peer_kind?: string
          subject?: string | null
          teacher_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          last_message_at?: string
          peer_id?: string
          peer_kind?: string
          subject?: string | null
          teacher_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      tri_predictions: {
        Row: {
          advice: string | null
          approval_chance: number
          created_at: string
          id: string
          plan_id: string | null
          predicted_score: number
          strengths: Json
          trend: string | null
          user_id: string
          weak_topics: Json
        }
        Insert: {
          advice?: string | null
          approval_chance: number
          created_at?: string
          id?: string
          plan_id?: string | null
          predicted_score: number
          strengths?: Json
          trend?: string | null
          user_id: string
          weak_topics?: Json
        }
        Update: {
          advice?: string | null
          approval_chance?: number
          created_at?: string
          id?: string
          plan_id?: string | null
          predicted_score?: number
          strengths?: Json
          trend?: string | null
          user_id?: string
          weak_topics?: Json
        }
        Relationships: [
          {
            foreignKeyName: "tri_predictions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      user_deletion_audit_logs: {
        Row: {
          affected_users: Json
          created_at: string
          criteria: string
          deleted_count: number
          id: string
          ip_address: string | null
          metadata: Json
          reason: string | null
          requested_at: string
          requested_by: string | null
          requested_by_email: string | null
          user_agent: string | null
        }
        Insert: {
          affected_users?: Json
          created_at?: string
          criteria: string
          deleted_count?: number
          id?: string
          ip_address?: string | null
          metadata?: Json
          reason?: string | null
          requested_at?: string
          requested_by?: string | null
          requested_by_email?: string | null
          user_agent?: string | null
        }
        Update: {
          affected_users?: Json
          created_at?: string
          criteria?: string
          deleted_count?: number
          id?: string
          ip_address?: string | null
          metadata?: Json
          reason?: string | null
          requested_at?: string
          requested_by?: string | null
          requested_by_email?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      user_progress: {
        Row: {
          last_xp_date: string | null
          level: number
          streak_days: number
          updated_at: string
          user_id: string
          xp_total: number
        }
        Insert: {
          last_xp_date?: string | null
          level?: number
          streak_days?: number
          updated_at?: string
          user_id: string
          xp_total?: number
        }
        Update: {
          last_xp_date?: string | null
          level?: number
          streak_days?: number
          updated_at?: string
          user_id?: string
          xp_total?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      webauthn_challenges: {
        Row: {
          challenge: string
          created_at: string
          email: string | null
          expires_at: string
          id: string
          kind: string
          user_id: string | null
        }
        Insert: {
          challenge: string
          created_at?: string
          email?: string | null
          expires_at?: string
          id?: string
          kind: string
          user_id?: string | null
        }
        Update: {
          challenge?: string
          created_at?: string
          email?: string | null
          expires_at?: string
          id?: string
          kind?: string
          user_id?: string | null
        }
        Relationships: []
      }
      webauthn_credentials: {
        Row: {
          counter: number
          created_at: string
          credential_id: string
          device_label: string | null
          id: string
          last_used_at: string | null
          public_key: string
          transports: string[] | null
          user_id: string
        }
        Insert: {
          counter?: number
          created_at?: string
          credential_id: string
          device_label?: string | null
          id?: string
          last_used_at?: string | null
          public_key: string
          transports?: string[] | null
          user_id: string
        }
        Update: {
          counter?: number
          created_at?: string
          credential_id?: string
          device_label?: string | null
          id?: string
          last_used_at?: string | null
          public_key?: string
          transports?: string[] | null
          user_id?: string
        }
        Relationships: []
      }
      xp_events: {
        Row: {
          area: string | null
          created_at: string
          id: string
          metadata: Json
          source: string
          user_id: string
          xp: number
        }
        Insert: {
          area?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          source: string
          user_id: string
          xp: number
        }
        Update: {
          area?: string | null
          created_at?: string
          id?: string
          metadata?: Json
          source?: string
          user_id?: string
          xp?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      auto_enroll_user_in_plan_classes: {
        Args: { _plan_slug: string; _user_id: string }
        Returns: number
      }
      can_access_lesson: {
        Args: { _lesson_id: string; _user_id: string }
        Returns: boolean
      }
      can_student_use_essay_prompt: {
        Args: { _prompt_id: string; _user_id: string }
        Returns: boolean
      }
      can_view_activity: {
        Args: { _activity_id: string; _user_id: string }
        Returns: boolean
      }
      convert_referral: { Args: { _invited_user: string }; Returns: Json }
      ensure_admin_seed: { Args: never; Returns: undefined }
      ensure_referral_code: { Args: { _user_id: string }; Returns: string }
      generate_class_invite_code: { Args: never; Returns: string }
      get_my_school_ids: { Args: { _user_id: string }; Returns: string[] }
      get_primary_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      get_user_id_by_email: { Args: { _email: string }; Returns: string }
      has_active_subscription: { Args: { _user_id: string }; Returns: boolean }
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_permission: {
        Args: { _key: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_class_member: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      is_class_teacher: {
        Args: { _class_id: string; _user_id: string }
        Returns: boolean
      }
      is_essay_prompt_owner: {
        Args: { _prompt_id: string; _user_id: string }
        Returns: boolean
      }
      is_founder_user: { Args: { _user_id: string }; Returns: boolean }
      is_group_member: {
        Args: { _group: string; _user: string }
        Returns: boolean
      }
      is_lesson_owner: {
        Args: { _lesson_id: string; _user_id: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      is_thread_participant: {
        Args: { _thread_id: string; _user_id: string }
        Returns: boolean
      }
      list_user_permissions: {
        Args: { _user_id: string }
        Returns: {
          permission_key: string
        }[]
      }
      purge_old_premium_access_logs: {
        Args: { retention_days?: number }
        Returns: number
      }
      register_referral: {
        Args: {
          _code: string
          _device: string
          _invited_user: string
          _ip: string
          _ua: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "moderator"
        | "user"
        | "super_admin"
        | "student"
        | "teacher"
        | "financial"
        | "marketing"
        | "support"
      class_member_role: "teacher" | "assistant" | "student"
      course_material_kind: "pdf" | "exercise" | "extra" | "slide" | "link"
      lesson_live_status: "scheduled" | "live" | "ended" | "cancelled"
      school_contract_status:
        | "draft"
        | "awaiting_signature"
        | "trial"
        | "active"
        | "overdue"
        | "suspended"
        | "cancelled"
        | "expired"
        | "renewed"
      school_status:
        | "pending"
        | "under_review"
        | "approved"
        | "rejected"
        | "trial"
        | "active"
        | "overdue"
        | "suspended"
        | "cancelled"
        | "expired"
      subscription_status:
        | "active"
        | "inactive"
        | "past_due"
        | "canceled"
        | "trialing"
      teacher_application_status:
        | "em_analise"
        | "aprovado"
        | "rejeitado"
        | "suspenso"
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
      app_role: [
        "admin",
        "moderator",
        "user",
        "super_admin",
        "student",
        "teacher",
        "financial",
        "marketing",
        "support",
      ],
      class_member_role: ["teacher", "assistant", "student"],
      course_material_kind: ["pdf", "exercise", "extra", "slide", "link"],
      lesson_live_status: ["scheduled", "live", "ended", "cancelled"],
      school_contract_status: [
        "draft",
        "awaiting_signature",
        "trial",
        "active",
        "overdue",
        "suspended",
        "cancelled",
        "expired",
        "renewed",
      ],
      school_status: [
        "pending",
        "under_review",
        "approved",
        "rejected",
        "trial",
        "active",
        "overdue",
        "suspended",
        "cancelled",
        "expired",
      ],
      subscription_status: [
        "active",
        "inactive",
        "past_due",
        "canceled",
        "trialing",
      ],
      teacher_application_status: [
        "em_analise",
        "aprovado",
        "rejeitado",
        "suspenso",
      ],
    },
  },
} as const
