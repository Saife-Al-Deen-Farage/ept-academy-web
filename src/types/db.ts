// Database types for EPT Academy.
// Keep this file in sync with supabase/migrations/*.sql
// (or regenerate it with: supabase gen types typescript --linked > src/types/db.ts)

export type UserRole = 'student' | 'instructor' | 'admin'
export type DepartmentSlug = 'english' | 'technology' | (string & {})
export type EnrollmentStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'
export type PaymentMethod = 'bank_transfer' | 'cash' | 'vodafone_cash' | 'instapay'
export type PaymentStatus = 'pending' | 'approved' | 'rejected'
export type PaymentPurpose = 'course' | 'scholarship' | 'certificate'
export type Occupation = 'school_student' | 'university_student' | 'teacher' | 'graduate' | 'other'
export type EducationStage = 'primary' | 'preparatory' | 'secondary'
export type ScholarshipEnrollmentStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'completed'
export type ScholarshipItemKind = 'subject' | 'skill'
export type AnnouncementPlacement = 'top_bar' | 'offer' | 'event'
export type HonorPersonKind = 'student' | 'instructor'
export type PartnerKind = 'partner' | 'accreditation'
export type RevenueSource = 'course' | 'scholarship' | 'product' | 'certificate'
export type DiscountType = 'percent' | 'fixed'
export type PromoTarget = 'all' | 'course' | 'product' | 'scholarship'
export type NoticeTargetKind = 'all' | 'course' | 'scholarship' | 'occupation'
export type ExamKind = 'academy' | 'international_prep' | 'quiz'
export type ExamAccessMode = 'course_completed_only' | 'open' | 'code_or_proof'
export type CertificateStatus = 'pending_fee' | 'pending_review' | 'issued' | 'rejected'
export type RoomPriceStatus = 'pending' | 'approved' | 'rejected'
export type TargetAudience =
  | 'all'
  | 'instructors'
  | 'school_student'
  | 'university_student'
  | 'teacher'
  | 'graduate'
export type PresentationAccessMode =
  | 'admin_only'
  | 'public'
  | 'enrolled_only'
  | 'password_open'
  | 'password_approval'

export interface PresentationItem {
  key: string
  title_ar: string
  description_ar?: string
  path: string
  kind: 'slides' | 'handout'
  slides_count?: number
}

export interface BankTransferSettings {
  academy_name: string
  academy_phone: string
  bank_name: string
  account_name: string
  account_number: string
  iban: string
  instapay: string
  vodafone_cash: string
}

export interface SocialLink {
  platform: string
  url: string
}

export interface SiteSettings {
  academy_name: string
  tagline: string
  tagline_en: string
  phone: string
  whatsapp_support: string
  email: string
  address: string
  google_group_url?: string
  google_play_url?: string
  special_event_title?: string
  special_event_subtitle?: string
  special_event_url?: string
  promo_video_url?: string
  promo_video_enabled?: boolean
  social_links: SocialLink[]
}

type Rel = {
  foreignKeyName: string
  columns: string[]
  isOneToOne: boolean
  referencedRelation: string
  referencedColumns: string[]
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string
          phone: string
          role: UserRole
          created_at: string
          avatar_path: string | null
          occupation: Occupation
          institution_name: string
          education_stage: EducationStage | null
          grade_level: number | null
          birth_date: string | null
          terms_accepted_at: string | null
          referral_code: string | null
          referred_by: string | null
          points: number
          permissions: Record<string, Record<string, boolean>>
          name_confirmed: boolean
          signup_promo_code_id: string | null
          signup_promo_code: string | null
        }
        Insert: {
          id: string
          full_name?: string
          phone?: string
          role?: UserRole
          created_at?: string
          avatar_path?: string | null
          occupation?: Occupation
          institution_name?: string
          education_stage?: EducationStage | null
          grade_level?: number | null
          birth_date?: string | null
          terms_accepted_at?: string | null
          referral_code?: string | null
          referred_by?: string | null
          points?: number
          permissions?: Record<string, Record<string, boolean>>
          name_confirmed?: boolean
          signup_promo_code_id?: string | null
          signup_promo_code?: string | null
        }
        Update: {
          id?: string
          full_name?: string
          phone?: string
          role?: UserRole
          created_at?: string
          avatar_path?: string | null
          occupation?: Occupation
          institution_name?: string
          education_stage?: EducationStage | null
          grade_level?: number | null
          birth_date?: string | null
          terms_accepted_at?: string | null
          referral_code?: string | null
          referred_by?: string | null
          points?: number
          permissions?: Record<string, Record<string, boolean>>
          name_confirmed?: boolean
          signup_promo_code_id?: string | null
          signup_promo_code?: string | null
        }
        Relationships: []
      }
      departments: {
        Row: {
          id: string
          slug: DepartmentSlug
          name_ar: string
          name_en: string
          sort_order: number
          is_active: boolean
        }
        Insert: {
          id?: string
          slug: DepartmentSlug
          name_ar: string
          name_en: string
          sort_order?: number
          is_active?: boolean
        }
        Update: {
          id?: string
          slug?: DepartmentSlug
          name_ar?: string
          name_en?: string
          sort_order?: number
          is_active?: boolean
        }
        Relationships: []
      }
      app_install_claims: {
        Row: {
          id: string
          student_id: string
          screenshot_path: string
          status: string
          points_awarded: number
          decision_reason: string | null
          decided_by: string | null
          decided_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          student_id: string
          screenshot_path: string
          status?: string
          points_awarded?: number
          decision_reason?: string | null
          decided_by?: string | null
          decided_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          student_id?: string
          screenshot_path?: string
          status?: string
          points_awarded?: number
          decision_reason?: string | null
          decided_by?: string | null
          decided_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      lucky_wheel_draws: {
        Row: {
          id: string
          title_ar: string
          prize_ar: string
          participants: Array<{ id: string; name: string; points: number }>
          winner_id: string | null
          winner_name: string
          spin_duration_seconds: number
          starts_at: string
          ends_at: string
          status: string
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          title_ar?: string
          prize_ar?: string
          participants?: Array<{ id: string; name: string; points: number }>
          winner_id?: string | null
          winner_name?: string
          spin_duration_seconds?: number
          starts_at?: string
          ends_at: string
          status?: string
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          title_ar?: string
          prize_ar?: string
          participants?: Array<{ id: string; name: string; points: number }>
          winner_id?: string | null
          winner_name?: string
          spin_duration_seconds?: number
          starts_at?: string
          ends_at?: string
          status?: string
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          id: string
          source: string
          parent_name: string
          phone: string
          child_age: number | null
          has_device: boolean
          selected_plan: string
          status: string
          notes: string
          created_at: string
        }
        Insert: {
          id?: string
          source?: string
          parent_name: string
          phone: string
          child_age?: number | null
          has_device?: boolean
          selected_plan?: string
          status?: string
          notes?: string
          created_at?: string
        }
        Update: {
          id?: string
          source?: string
          parent_name?: string
          phone?: string
          child_age?: number | null
          has_device?: boolean
          selected_plan?: string
          status?: string
          notes?: string
          created_at?: string
        }
        Relationships: []
      }
      courses: {
        Row: {
          id: string
          department_id: string
          title_ar: string
          title_en: string | null
          description_ar: string
          price_egp: number
          compare_at_price_egp: number | null
          discount_label_ar: string
          duration_text: string
          training_hours: number | null
          cover_path: string | null
          is_published: boolean
          require_invite_code: boolean
          track_ar: string
          grade_tag: string
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          department_id: string
          title_ar: string
          title_en?: string | null
          description_ar?: string
          price_egp?: number
          compare_at_price_egp?: number | null
          discount_label_ar?: string
          duration_text?: string
          training_hours?: number | null
          cover_path?: string | null
          is_published?: boolean
          require_invite_code?: boolean
          track_ar?: string
          grade_tag?: string
          sort_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          department_id?: string
          title_ar?: string
          title_en?: string | null
          description_ar?: string
          price_egp?: number
          compare_at_price_egp?: number | null
          discount_label_ar?: string
          duration_text?: string
          training_hours?: number | null
          cover_path?: string | null
          is_published?: boolean
          require_invite_code?: boolean
          track_ar?: string
          grade_tag?: string
          sort_order?: number
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'courses_department_id_fkey'
            columns: ['department_id']
            isOneToOne: false
            referencedRelation: 'departments'
            referencedColumns: ['id']
          },
        ]
      }
      enrollments: {
        Row: {
          id: string
          student_id: string
          course_id: string
          status: EnrollmentStatus
          requested_at: string
          decided_by: string | null
          decided_at: string | null
          note: string | null
          decision_reason: string | null
          promo_code_id: string | null
          promo_code: string | null
          discount_egp: number
        }
        Insert: {
          id?: string
          student_id: string
          course_id: string
          status?: EnrollmentStatus
          requested_at?: string
          decided_by?: string | null
          decided_at?: string | null
          note?: string | null
          decision_reason?: string | null
          promo_code_id?: string | null
          promo_code?: string | null
          discount_egp?: number
        }
        Update: {
          id?: string
          student_id?: string
          course_id?: string
          status?: EnrollmentStatus
          requested_at?: string
          decided_by?: string | null
          decided_at?: string | null
          note?: string | null
          decision_reason?: string | null
          promo_code_id?: string | null
          promo_code?: string | null
          discount_egp?: number
        }
        Relationships: [
          {
            foreignKeyName: 'enrollments_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'enrollments_course_id_fkey'
            columns: ['course_id']
            isOneToOne: false
            referencedRelation: 'courses'
            referencedColumns: ['id']
          },
        ]
      }
      payments: {
        Row: {
          id: string
          student_id: string
          course_id: string | null
          amount_egp: number
          method: PaymentMethod
          receipt_path: string
          status: PaymentStatus
          submitted_at: string
          decided_by: string | null
          decided_at: string | null
          note: string | null
          purpose: PaymentPurpose
          scholarship_enrollment_id: string | null
          certificate_id: string | null
          installment_number: number | null
          sender_number: string
          transferred_at: string | null
          decision_reason: string | null
          promo_code_id: string | null
          discount_egp: number
        }
        Insert: {
          id?: string
          student_id: string
          course_id?: string | null
          amount_egp: number
          method: PaymentMethod
          receipt_path: string
          status?: PaymentStatus
          submitted_at?: string
          decided_by?: string | null
          decided_at?: string | null
          note?: string | null
          purpose?: PaymentPurpose
          scholarship_enrollment_id?: string | null
          certificate_id?: string | null
          installment_number?: number | null
          sender_number?: string
          transferred_at?: string | null
          decision_reason?: string | null
          promo_code_id?: string | null
          discount_egp?: number
        }
        Update: {
          id?: string
          student_id?: string
          course_id?: string | null
          amount_egp?: number
          method?: PaymentMethod
          receipt_path?: string
          status?: PaymentStatus
          submitted_at?: string
          decided_by?: string | null
          decided_at?: string | null
          note?: string | null
          purpose?: PaymentPurpose
          scholarship_enrollment_id?: string | null
          certificate_id?: string | null
          installment_number?: number | null
          sender_number?: string
          transferred_at?: string | null
          decision_reason?: string | null
          promo_code_id?: string | null
          discount_egp?: number
        }
        Relationships: [
          {
            foreignKeyName: 'payments_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'payments_course_id_fkey'
            columns: ['course_id']
            isOneToOne: false
            referencedRelation: 'courses'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'payments_scholarship_enrollment_id_fkey'
            columns: ['scholarship_enrollment_id']
            isOneToOne: false
            referencedRelation: 'scholarship_enrollments'
            referencedColumns: ['id']
          },
        ]
      }
      settings: {
        Row: {
          key: string
          value: Record<string, unknown>
        }
        Insert: {
          key: string
          value?: Record<string, unknown>
        }
        Update: {
          key?: string
          value?: Record<string, unknown>
        }
        Relationships: []
      }
      scholarship_programs: {
        Row: {
          id: string
          slug: string
          title_ar: string
          tagline_ar: string
          description_ar: string
          summary_ar: string
          age_min: number
          age_max: number
          total_hours: number
          total_price_egp: number
          installment_options: number[]
          requirements: string[]
          benefits: string[]
          offers_ar: string
          cover_path: string | null
          is_published: boolean
          is_featured: boolean
          sort_order: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          slug: string
          title_ar: string
          tagline_ar?: string
          description_ar?: string
          summary_ar?: string
          age_min?: number
          age_max?: number
          total_hours?: number
          total_price_egp?: number
          installment_options?: number[]
          requirements?: string[]
          benefits?: string[]
          offers_ar?: string
          cover_path?: string | null
          is_published?: boolean
          is_featured?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          slug?: string
          title_ar?: string
          tagline_ar?: string
          description_ar?: string
          summary_ar?: string
          age_min?: number
          age_max?: number
          total_hours?: number
          total_price_egp?: number
          installment_options?: number[]
          requirements?: string[]
          benefits?: string[]
          offers_ar?: string
          cover_path?: string | null
          is_published?: boolean
          is_featured?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      scholarship_items: {
        Row: {
          id: string
          program_id: string
          kind: ScholarshipItemKind
          name_ar: string
          description_ar: string
          image_path: string | null
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          program_id: string
          kind: ScholarshipItemKind
          name_ar: string
          description_ar?: string
          image_path?: string | null
          sort_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          program_id?: string
          kind?: ScholarshipItemKind
          name_ar?: string
          description_ar?: string
          image_path?: string | null
          sort_order?: number
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'scholarship_items_program_id_fkey'
            columns: ['program_id']
            isOneToOne: false
            referencedRelation: 'scholarship_programs'
            referencedColumns: ['id']
          },
        ]
      }
      scholarship_enrollments: {
        Row: {
          id: string
          program_id: string
          student_id: string
          installments_count: number
          total_price_egp: number
          student_birth_date: string | null
          guardian_name: string
          guardian_phone: string
          status: ScholarshipEnrollmentStatus
          note: string | null
          decision_reason: string | null
          requested_at: string
          decided_by: string | null
          decided_at: string | null
        }
        Insert: {
          id?: string
          program_id: string
          student_id: string
          installments_count: number
          total_price_egp?: number
          student_birth_date?: string | null
          guardian_name?: string
          guardian_phone?: string
          status?: ScholarshipEnrollmentStatus
          note?: string | null
          decision_reason?: string | null
          requested_at?: string
          decided_by?: string | null
          decided_at?: string | null
        }
        Update: {
          id?: string
          program_id?: string
          student_id?: string
          installments_count?: number
          total_price_egp?: number
          student_birth_date?: string | null
          guardian_name?: string
          guardian_phone?: string
          status?: ScholarshipEnrollmentStatus
          note?: string | null
          decision_reason?: string | null
          requested_at?: string
          decided_by?: string | null
          decided_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'scholarship_enrollments_program_id_fkey'
            columns: ['program_id']
            isOneToOne: false
            referencedRelation: 'scholarship_programs'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'scholarship_enrollments_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      products: {
        Row: {
          id: string
          title_ar: string
          description_ar: string
          price_egp: number
          compare_at_price_egp: number | null
          delivery_note_ar: string
          cover_path: string | null
          is_published: boolean
          is_featured: boolean
          sort_order: number
          created_at: string
          target_audience: TargetAudience
          target_stage: EducationStage | null
          target_grade: number | null
          tiers?: Array<{ label: string; price_egp: number }>
        }
        Insert: {
          id?: string
          title_ar: string
          description_ar?: string
          price_egp?: number
          compare_at_price_egp?: number | null
          delivery_note_ar?: string
          cover_path?: string | null
          is_published?: boolean
          is_featured?: boolean
          sort_order?: number
          created_at?: string
          target_audience?: TargetAudience
          target_stage?: EducationStage | null
          target_grade?: number | null
          tiers?: Array<{ label: string; price_egp: number }>
        }
        Update: {
          id?: string
          title_ar?: string
          description_ar?: string
          price_egp?: number
          compare_at_price_egp?: number | null
          delivery_note_ar?: string
          cover_path?: string | null
          is_published?: boolean
          is_featured?: boolean
          sort_order?: number
          created_at?: string
          target_audience?: TargetAudience
          target_stage?: EducationStage | null
          target_grade?: number | null
          tiers?: Array<{ label: string; price_egp: number }>
        }
        Relationships: []
      }
      product_orders: {
        Row: {
          id: string
          product_id: string
          student_id: string | null
          buyer_name: string
          buyer_email: string
          buyer_phone: string
          amount_egp: number
          method: PaymentMethod
          sender_number: string
          transferred_at: string | null
          receipt_path: string
          status: PaymentStatus
          note: string | null
          decision_reason: string | null
          submitted_at: string
          decided_by: string | null
          decided_at: string | null
          fulfilled_at: string | null
          promo_code_id: string | null
          discount_egp: number
        }
        Insert: {
          id?: string
          product_id: string
          student_id?: string | null
          buyer_name: string
          buyer_email: string
          buyer_phone?: string
          amount_egp: number
          method: PaymentMethod
          sender_number?: string
          transferred_at?: string | null
          receipt_path: string
          status?: PaymentStatus
          note?: string | null
          decision_reason?: string | null
          submitted_at?: string
          decided_by?: string | null
          decided_at?: string | null
          fulfilled_at?: string | null
          promo_code_id?: string | null
          discount_egp?: number
        }
        Update: {
          id?: string
          product_id?: string
          student_id?: string | null
          buyer_name?: string
          buyer_email?: string
          buyer_phone?: string
          amount_egp?: number
          method?: PaymentMethod
          sender_number?: string
          transferred_at?: string | null
          receipt_path?: string
          status?: PaymentStatus
          note?: string | null
          decision_reason?: string | null
          submitted_at?: string
          decided_by?: string | null
          decided_at?: string | null
          fulfilled_at?: string | null
          promo_code_id?: string | null
          discount_egp?: number
        }
        Relationships: [
          {
            foreignKeyName: 'product_orders_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'product_orders_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      announcements: {
        Row: {
          id: string
          placement: AnnouncementPlacement
          title_ar: string
          body_ar: string
          image_path: string | null
          cta_label: string
          cta_url: string
          price_egp: number | null
          compare_at_price_egp: number | null
          starts_at: string | null
          ends_at: string | null
          show_countdown: boolean
          is_active: boolean
          sort_order: number
          created_at: string
          target_audience: TargetAudience
          target_stage: EducationStage | null
          target_grade: number | null
          tiers?: Array<{ label: string; price_egp: number }>
        }
        Insert: {
          id?: string
          placement: AnnouncementPlacement
          title_ar: string
          body_ar?: string
          image_path?: string | null
          cta_label?: string
          cta_url?: string
          price_egp?: number | null
          compare_at_price_egp?: number | null
          starts_at?: string | null
          ends_at?: string | null
          show_countdown?: boolean
          is_active?: boolean
          sort_order?: number
          created_at?: string
          target_audience?: TargetAudience
          target_stage?: EducationStage | null
          target_grade?: number | null
          tiers?: Array<{ label: string; price_egp: number }>
        }
        Update: {
          id?: string
          placement?: AnnouncementPlacement
          title_ar?: string
          body_ar?: string
          image_path?: string | null
          cta_label?: string
          cta_url?: string
          price_egp?: number | null
          compare_at_price_egp?: number | null
          starts_at?: string | null
          ends_at?: string | null
          show_countdown?: boolean
          is_active?: boolean
          sort_order?: number
          created_at?: string
          target_audience?: TargetAudience
          target_stage?: EducationStage | null
          target_grade?: number | null
          tiers?: Array<{ label: string; price_egp: number }>
        }
        Relationships: []
      }
      honors: {
        Row: {
          id: string
          person_kind: HonorPersonKind
          profile_id: string | null
          display_name: string
          title_ar: string
          description_ar: string
          photo_url: string | null
          is_active: boolean
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          person_kind: HonorPersonKind
          profile_id?: string | null
          display_name: string
          title_ar?: string
          description_ar?: string
          photo_url?: string | null
          is_active?: boolean
          sort_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          person_kind?: HonorPersonKind
          profile_id?: string | null
          display_name?: string
          title_ar?: string
          description_ar?: string
          photo_url?: string | null
          is_active?: boolean
          sort_order?: number
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'honors_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      partners: {
        Row: {
          id: string
          kind: PartnerKind
          name_ar: string
          description_ar: string
          logo_path: string | null
          website_url: string
          is_active: boolean
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          kind: PartnerKind
          name_ar: string
          description_ar?: string
          logo_path?: string | null
          website_url?: string
          is_active?: boolean
          sort_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          kind?: PartnerKind
          name_ar?: string
          description_ar?: string
          logo_path?: string | null
          website_url?: string
          is_active?: boolean
          sort_order?: number
          created_at?: string
        }
        Relationships: []
      }
      promo_codes: {
        Row: {
          id: string
          code: string
          affiliate_name: string
          affiliate_phone: string
          commission_percent: number
          discount_type: DiscountType
          discount_value: number
          applies_to: PromoTarget
          target_course_id: string | null
          max_uses: number | null
          uses_count: number
          expires_at: string | null
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          code: string
          affiliate_name?: string
          affiliate_phone?: string
          commission_percent?: number
          discount_type?: DiscountType
          discount_value?: number
          applies_to?: PromoTarget
          target_course_id?: string | null
          max_uses?: number | null
          uses_count?: number
          expires_at?: string | null
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          code?: string
          affiliate_name?: string
          affiliate_phone?: string
          commission_percent?: number
          discount_type?: DiscountType
          discount_value?: number
          applies_to?: PromoTarget
          target_course_id?: string | null
          max_uses?: number | null
          uses_count?: number
          expires_at?: string | null
          is_active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      student_notices: {
        Row: {
          id: string
          title_ar: string
          body_ar: string
          whatsapp_group_url: string
          target_kind: NoticeTargetKind
          target_course_id: string | null
          target_occupation: string | null
          target_stage: EducationStage | null
          target_grade: number | null
          created_by: string | null
          ends_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          title_ar: string
          body_ar?: string
          whatsapp_group_url?: string
          target_kind?: NoticeTargetKind
          target_course_id?: string | null
          target_occupation?: string | null
          target_stage?: EducationStage | null
          target_grade?: number | null
          created_by?: string | null
          ends_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          title_ar?: string
          body_ar?: string
          whatsapp_group_url?: string
          target_kind?: NoticeTargetKind
          target_course_id?: string | null
          target_occupation?: string | null
          target_stage?: EducationStage | null
          target_grade?: number | null
          created_by?: string | null
          ends_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      point_transactions: {
        Row: {
          id: string
          student_id: string
          points: number
          reason: string
          ref_key: string | null
          created_at: string
        }
        Insert: {
          id?: string
          student_id: string
          points: number
          reason: string
          ref_key?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          student_id?: string
          points?: number
          reason?: string
          ref_key?: string | null
          created_at?: string
        }
        Relationships: []
      }
      exams: {
        Row: {
          id: string
          title_ar: string
          description_ar: string
          course_id: string | null
          exam_kind: ExamKind
          external_provider: string
          external_url: string
          certificate_title_ar: string
          certificate_fee_egp: number
          promo_fee_egp: number | null
          promo_label_ar: string
          promo_starts_at: string | null
          promo_ends_at: string | null
          certificate_rights_ar: string
          certificate_sample_path: string | null
          passing_score: number
          points_reward: number
          duration_minutes: number
          training_hours: number | null
          access_code: string
          access_mode: ExamAccessMode
          cert_auto_issue: boolean
          template_id: string | null
          is_published: boolean
          created_by: string | null
          ends_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          title_ar: string
          description_ar?: string
          course_id?: string | null
          exam_kind?: ExamKind
          external_provider?: string
          external_url?: string
          certificate_title_ar?: string
          certificate_fee_egp?: number
          promo_fee_egp?: number | null
          promo_label_ar?: string
          promo_starts_at?: string | null
          promo_ends_at?: string | null
          certificate_rights_ar?: string
          certificate_sample_path?: string | null
          passing_score?: number
          points_reward?: number
          duration_minutes?: number
          training_hours?: number | null
          access_code?: string
          access_mode?: ExamAccessMode
          cert_auto_issue?: boolean
          template_id?: string | null
          is_published?: boolean
          created_by?: string | null
          ends_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          title_ar?: string
          description_ar?: string
          course_id?: string | null
          exam_kind?: ExamKind
          external_provider?: string
          external_url?: string
          certificate_title_ar?: string
          certificate_fee_egp?: number
          promo_fee_egp?: number | null
          promo_label_ar?: string
          promo_starts_at?: string | null
          promo_ends_at?: string | null
          certificate_rights_ar?: string
          certificate_sample_path?: string | null
          passing_score?: number
          points_reward?: number
          duration_minutes?: number
          training_hours?: number | null
          access_code?: string
          access_mode?: ExamAccessMode
          cert_auto_issue?: boolean
          template_id?: string | null
          is_published?: boolean
          created_by?: string | null
          ends_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      exam_questions: {
        Row: {
          id: string
          exam_id: string
          question_ar: string
          options: string[]
          correct_index: number
          sort_order: number
        }
        Insert: {
          id?: string
          exam_id: string
          question_ar: string
          options?: string[]
          correct_index: number
          sort_order?: number
        }
        Update: {
          id?: string
          exam_id?: string
          question_ar?: string
          options?: string[]
          correct_index?: number
          sort_order?: number
        }
        Relationships: []
      }
      exam_attempts: {
        Row: {
          id: string
          exam_id: string
          student_id: string
          score: number
          passed: boolean
          submitted_at: string
        }
        Insert: {
          id?: string
          exam_id: string
          student_id: string
          score: number
          passed?: boolean
          submitted_at?: string
        }
        Update: {
          id?: string
          exam_id?: string
          student_id?: string
          score?: number
          passed?: boolean
          submitted_at?: string
        }
        Relationships: []
      }
      certificates: {
        Row: {
          id: string
          cert_code: string
          student_id: string
          exam_id: string | null
          room_id: string | null
          title_ar: string
          holder_name: string
          provider_name: string
          external_proof_path: string | null
          fee_egp: number
          fee_paid: boolean
          status: CertificateStatus
          rights_text: string
          block_reason: string
          template_bg_color: string
          template_accent_color: string
          template_id: string | null
          template_snapshot: Record<string, unknown> | null
          print_count: number
          share_counts: Record<string, number>
          training_hours: number | null
          issued_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          cert_code?: string
          student_id: string
          exam_id?: string | null
          room_id?: string | null
          title_ar: string
          holder_name: string
          provider_name?: string
          external_proof_path?: string | null
          fee_egp?: number
          fee_paid?: boolean
          status?: CertificateStatus
          rights_text?: string
          block_reason?: string
          template_bg_color?: string
          template_accent_color?: string
          template_id?: string | null
          template_snapshot?: Record<string, unknown> | null
          print_count?: number
          share_counts?: Record<string, number>
          training_hours?: number | null
          issued_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          cert_code?: string
          student_id?: string
          exam_id?: string | null
          room_id?: string | null
          title_ar?: string
          holder_name?: string
          provider_name?: string
          external_proof_path?: string | null
          fee_egp?: number
          fee_paid?: boolean
          status?: CertificateStatus
          rights_text?: string
          block_reason?: string
          template_bg_color?: string
          template_accent_color?: string
          template_id?: string | null
          template_snapshot?: Record<string, unknown> | null
          print_count?: number
          share_counts?: Record<string, number>
          training_hours?: number | null
          issued_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      certificate_templates: {
        Row: {
          id: string
          name_ar: string
          bg_image_path: string | null
          bg_color: string
          accent_color: string
          layout: Record<string, unknown>
          is_default: boolean
          created_at: string
        }
        Insert: {
          id?: string
          name_ar: string
          bg_image_path?: string | null
          bg_color?: string
          accent_color?: string
          layout?: Record<string, unknown>
          is_default?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          name_ar?: string
          bg_image_path?: string | null
          bg_color?: string
          accent_color?: string
          layout?: Record<string, unknown>
          is_default?: boolean
          created_at?: string
        }
        Relationships: []
      }
      instructor_applications: {
        Row: {
          id: string
          user_id: string
          full_name: string
          phone: string
          department_id: string | null
          bio_ar: string
          specialty_ar: string
          status: 'pending' | 'approved' | 'rejected'
          decision_reason: string | null
          submitted_at: string
          decided_at: string | null
        }
        Insert: {
          id?: string
          user_id: string
          full_name: string
          phone: string
          department_id?: string | null
          bio_ar?: string
          specialty_ar?: string
          status?: 'pending' | 'approved' | 'rejected'
          decision_reason?: string | null
          submitted_at?: string
          decided_at?: string | null
        }
        Update: {
          id?: string
          user_id?: string
          full_name?: string
          phone?: string
          department_id?: string | null
          bio_ar?: string
          specialty_ar?: string
          status?: 'pending' | 'approved' | 'rejected'
          decision_reason?: string | null
          submitted_at?: string
          decided_at?: string | null
        }
        Relationships: []
      }
      live_rooms: {
        Row: {
          id: string
          instructor_id: string
          department_id: string | null
          title_ar: string
          description_ar: string
          cover_path: string | null
          meeting_url: string
          scheduled_at: string | null
          is_paid: boolean
          requested_price_egp: number
          approved_price_egp: number
          academy_fee_percent: number
          price_status: RoomPriceStatus
          is_active: boolean
          has_certificate: boolean
          certificate_fee_egp: number
          certificate_title_ar: string
          certificate_rights_ar: string
          certificate_template_id: string | null
          certificate_approved: boolean
          is_members_only: boolean
          allowed_member_ids: string[]
          created_at: string
        }
        Insert: {
          id?: string
          instructor_id: string
          department_id?: string | null
          title_ar: string
          description_ar?: string
          cover_path?: string | null
          meeting_url?: string
          scheduled_at?: string | null
          is_paid?: boolean
          requested_price_egp?: number
          approved_price_egp?: number
          academy_fee_percent?: number
          price_status?: RoomPriceStatus
          is_active?: boolean
          has_certificate?: boolean
          certificate_fee_egp?: number
          certificate_title_ar?: string
          certificate_rights_ar?: string
          certificate_template_id?: string | null
          certificate_approved?: boolean
          is_members_only?: boolean
          allowed_member_ids?: string[]
          created_at?: string
        }
        Update: {
          id?: string
          instructor_id?: string
          department_id?: string | null
          title_ar?: string
          description_ar?: string
          cover_path?: string | null
          meeting_url?: string
          scheduled_at?: string | null
          is_paid?: boolean
          requested_price_egp?: number
          approved_price_egp?: number
          academy_fee_percent?: number
          price_status?: RoomPriceStatus
          is_active?: boolean
          has_certificate?: boolean
          certificate_fee_egp?: number
          certificate_title_ar?: string
          certificate_rights_ar?: string
          certificate_template_id?: string | null
          certificate_approved?: boolean
          is_members_only?: boolean
          allowed_member_ids?: string[]
          created_at?: string
        }
        Relationships: []
      }
      room_registrations: {
        Row: {
          id: string
          room_id: string
          student_id: string | null
          attendee_name: string
          attendee_phone: string
          attended_at: string
        }
        Insert: {
          id?: string
          room_id: string
          student_id?: string | null
          attendee_name: string
          attendee_phone: string
          attended_at?: string
        }
        Update: {
          id?: string
          room_id?: string
          student_id?: string | null
          attendee_name?: string
          attendee_phone?: string
          attended_at?: string
        }
        Relationships: []
      }
      room_messages: {
        Row: {
          id: string
          room_id: string
          sender_id: string
          body: string
          created_at: string
        }
        Insert: {
          id?: string
          room_id: string
          sender_id: string
          body: string
          created_at?: string
        }
        Update: {
          id?: string
          room_id?: string
          sender_id?: string
          body?: string
          created_at?: string
        }
        Relationships: []
      }
      wheel_prizes: {
        Row: {
          id: string
          label_ar: string
          points_bonus: number
          is_active: boolean
          sort_order: number
        }
        Insert: {
          id?: string
          label_ar: string
          points_bonus?: number
          is_active?: boolean
          sort_order?: number
        }
        Update: {
          id?: string
          label_ar?: string
          points_bonus?: number
          is_active?: boolean
          sort_order?: number
        }
        Relationships: []
      }
      course_schedules: {
        Row: {
          id: string
          course_id: string
          instructor_id: string | null
          room_name: string
          day_of_week: number
          start_time: string
          end_time: string
          is_active: boolean
          icon_path: string | null
          created_at: string
        }
        Insert: {
          id?: string
          course_id: string
          instructor_id?: string | null
          room_name?: string
          day_of_week: number
          start_time: string
          end_time: string
          is_active?: boolean
          icon_path?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          course_id?: string
          instructor_id?: string | null
          room_name?: string
          day_of_week?: number
          start_time?: string
          end_time: string
          is_active?: boolean
          icon_path?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'course_schedules_course_id_fkey'
            columns: ['course_id']
            isOneToOne: false
            referencedRelation: 'courses'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'course_schedules_instructor_id_fkey'
            columns: ['instructor_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      schedule_exceptions: {
        Row: {
          id: string
          schedule_id: string
          session_date: string
          status: 'rescheduled' | 'cancelled'
          new_date: string | null
          new_start_time: string | null
          reason: string
          created_by: string | null
          ends_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          schedule_id: string
          session_date: string
          status: 'rescheduled' | 'cancelled'
          new_date?: string | null
          new_start_time?: string | null
          reason?: string
          created_by?: string | null
          ends_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          schedule_id?: string
          session_date?: string
          status?: 'rescheduled' | 'cancelled'
          new_date?: string | null
          new_start_time?: string | null
          reason?: string
          created_by?: string | null
          ends_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      room_tickets: {
        Row: {
          id: string
          room_id: string
          student_id: string
          amount_egp: number
          academy_fee_egp: number
          instructor_net_egp: number
          method: PaymentMethod
          sender_number: string
          receipt_path: string
          status: PaymentStatus
          decided_by: string | null
          decided_at: string | null
          decision_reason: string | null
          created_at: string
        }
        Insert: {
          id?: string
          room_id: string
          student_id: string
          amount_egp: number
          academy_fee_egp?: number
          instructor_net_egp?: number
          method: PaymentMethod
          sender_number?: string
          receipt_path: string
          status?: PaymentStatus
          decided_by?: string | null
          decided_at?: string | null
          decision_reason?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          room_id?: string
          student_id?: string
          amount_egp?: number
          academy_fee_egp?: number
          instructor_net_egp?: number
          method?: PaymentMethod
          sender_number?: string
          receipt_path?: string
          status?: PaymentStatus
          decided_by?: string | null
          decided_at?: string | null
          decision_reason?: string | null
          created_at?: string
        }
        Relationships: []
      }
      vip_plans: {
        Row: {
          id: string
          title_ar: string
          description_ar: string
          price_egp: number
          duration_days: number
          cert_discount_percent: number
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          title_ar: string
          description_ar?: string
          price_egp: number
          duration_days?: number
          cert_discount_percent?: number
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          title_ar?: string
          description_ar?: string
          price_egp?: number
          duration_days?: number
          cert_discount_percent?: number
          is_active?: boolean
          created_at?: string
        }
        Relationships: []
      }
      vip_subscriptions: {
        Row: {
          id: string
          plan_id: string
          student_id: string
          amount_egp: number
          method: PaymentMethod
          sender_number: string
          receipt_path: string
          status: PaymentStatus
          starts_at: string | null
          ends_at: string | null
          decided_by: string | null
          decided_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          plan_id: string
          student_id: string
          amount_egp: number
          method: PaymentMethod
          sender_number?: string
          receipt_path: string
          status?: PaymentStatus
          starts_at?: string | null
          ends_at?: string | null
          decided_by?: string | null
          decided_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          plan_id?: string
          student_id?: string
          amount_egp?: number
          method?: PaymentMethod
          sender_number?: string
          receipt_path?: string
          status?: PaymentStatus
          starts_at?: string | null
          ends_at?: string | null
          decided_by?: string | null
          decided_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          id: string
          student_id: string
          sender_id: string
          sender_role: 'student' | 'admin'
          student_email: string
          body: string
          is_read_by_admin: boolean
          is_read_by_student: boolean
          created_at: string
        }
        Insert: {
          id?: string
          student_id: string
          sender_id: string
          sender_role: 'student' | 'admin'
          student_email?: string
          body: string
          is_read_by_admin?: boolean
          is_read_by_student?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          student_id?: string
          sender_id?: string
          sender_role?: 'student' | 'admin'
          student_email?: string
          body?: string
          is_read_by_admin?: boolean
          is_read_by_student?: boolean
          created_at?: string
        }
        Relationships: []
      }
      ai_chat_logs: {
        Row: {
          id: string
          session_id: string
          user_id: string | null
          visitor_name: string
          visitor_phone: string
          user_message: string
          assistant_reply: string
          detected_intent: string
          interested_item: string
          escalated: boolean
          escalation_resolved: boolean
          created_at: string
        }
        Insert: {
          id?: string
          session_id: string
          user_id?: string | null
          visitor_name?: string
          visitor_phone?: string
          user_message: string
          assistant_reply: string
          detected_intent?: string
          interested_item?: string
          escalated?: boolean
          escalation_resolved?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          session_id?: string
          user_id?: string | null
          visitor_name?: string
          visitor_phone?: string
          user_message?: string
          assistant_reply?: string
          detected_intent?: string
          interested_item?: string
          escalated?: boolean
          escalation_resolved?: boolean
          created_at?: string
        }
        Relationships: []
      }
      ai_followups: {
        Row: {
          id: string
          user_id: string
          kind: 'followup' | 'feedback'
          topic: string
          custom_instruction: string
          scheduled_for: string
          status: 'scheduled' | 'sent' | 'replied' | 'cancelled'
          sent_message: string
          sent_at: string | null
          student_feedback: string
          replied_at: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          kind?: 'followup' | 'feedback'
          topic?: string
          custom_instruction?: string
          scheduled_for?: string
          status?: 'scheduled' | 'sent' | 'replied' | 'cancelled'
          sent_message?: string
          sent_at?: string | null
          student_feedback?: string
          replied_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          kind?: 'followup' | 'feedback'
          topic?: string
          custom_instruction?: string
          scheduled_for?: string
          status?: 'scheduled' | 'sent' | 'replied' | 'cancelled'
          sent_message?: string
          sent_at?: string | null
          student_feedback?: string
          replied_at?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      revenue_entries: {
        Row: {
          id: string
          source: RevenueSource
          item_title: string
          amount_egp: number
          method: PaymentMethod
          sender_number: string
          transferred_at: string | null
          submitted_at: string
          decided_at: string | null
          payer_name: string
          payer_phone: string
          payer_email: string | null
          installment_number: number | null
        }
        Relationships: Rel[]
      }
      leaderboard_entries: {
        Row: {
          id: string
          full_name: string
          points: number
          is_gold: boolean
        }
        Relationships: Rel[]
      }
    }
    Functions: {
      is_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      is_instructor_or_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
      is_gold_member: {
        Args: { p_user: string }
        Returns: boolean
      }
      submit_exam_attempt: {
        Args: { p_exam_id: string; p_answers: Record<string, number> }
        Returns: { score: number; passed: boolean; correct: number; total: number }
      }
      award_points: {
        Args: { p_student: string; p_points: number; p_reason: string; p_ref_key?: string | null }
        Returns: undefined
      }
      submit_certificate_fee_payment: {
        Args: {
          p_certificate_id: string
          p_amount_egp: number
          p_method: PaymentMethod
          p_sender_number: string
          p_transferred_at?: string | null
          p_receipt_path: string
          p_note?: string
        }
        Returns: string
      }
      track_certificate_action: {
        Args: {
          p_certificate_id: string
          p_action: string
          p_platform?: string | null
        }
        Returns: undefined
      }
      verify_exam_access_code: {
        Args: {
          p_exam_id: string
          p_code: string
        }
        Returns: boolean
      }
      get_admin_users_emails: {
        Args: Record<string, never>
        Returns: Array<{
          id: string
          full_name: string
          email: string
          phone: string
          role: string
          created_at: string
        }>
      }
      get_admin_support_inbox: {
        Args: Record<string, never>
        Returns: Array<{
          id: string
          student_id: string
          sender_id: string
          sender_role: 'student' | 'admin'
          body: string
          is_read_by_admin: boolean
          is_read_by_student: boolean
          created_at: string
          student_name: string
          student_phone: string
          student_email: string
        }>
      }
      send_bulk_support_message: {
        Args: {
          p_student_ids: string[]
          p_body: string
        }
        Returns: number
      }
      deliver_due_student_followups: {
        Args: Record<string, never>
        Returns: number
      }
      check_presentation_access: {
        Args: {
          p_presentation_id: string
          p_email?: string | null
        }
        Returns: {
          granted: boolean
          status: string
          allow_download: boolean
          is_admin: boolean
        }
      }
      request_presentation_access: {
        Args: {
          p_presentation_id: string
          p_email: string
          p_full_name?: string
          p_password?: string
        }
        Returns: {
          granted: boolean
          status: string
          allow_download: boolean
          is_admin: boolean
        }
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

type PublicTables = Database['public']['Tables']
export type TableRow<T extends keyof PublicTables> = PublicTables[T]['Row']
export type TableInsert<T extends keyof PublicTables> = PublicTables[T]['Insert']
export type TableUpdate<T extends keyof PublicTables> = PublicTables[T]['Update']

export type Profile = TableRow<'profiles'>
export type Department = TableRow<'departments'>
export type Course = TableRow<'courses'>
export type Enrollment = TableRow<'enrollments'>
export type Payment = TableRow<'payments'>
export type Setting = TableRow<'settings'>
export type ScholarshipProgram = TableRow<'scholarship_programs'>
export type ScholarshipItem = TableRow<'scholarship_items'>
export type ScholarshipEnrollment = TableRow<'scholarship_enrollments'>
export type Product = TableRow<'products'>
export type Lead = TableRow<'leads'>
export type AppInstallClaim = TableRow<'app_install_claims'>
export type LuckyWheelDraw = TableRow<'lucky_wheel_draws'>
export type ProductOrder = TableRow<'product_orders'>
export type Announcement = TableRow<'announcements'>
export type Honor = TableRow<'honors'>
export type Partner = TableRow<'partners'>
export type RevenueEntry = Database['public']['Views']['revenue_entries']['Row']
export type LeaderboardEntry = Database['public']['Views']['leaderboard_entries']['Row']
export type PromoCode = TableRow<'promo_codes'>
export type StudentNotice = TableRow<'student_notices'>
export type PointTransaction = TableRow<'point_transactions'>
export type Exam = TableRow<'exams'>
export type ExamQuestion = TableRow<'exam_questions'>
export type ExamAttempt = TableRow<'exam_attempts'>
export type Certificate = TableRow<'certificates'>
export type CertificateTemplate = TableRow<'certificate_templates'>
export type RoomTicket = TableRow<'room_tickets'>
export type VipPlan = TableRow<'vip_plans'>
export type VipSubscription = TableRow<'vip_subscriptions'>
export type SupportMessage = TableRow<'support_messages'>
export interface AdminSupportInboxRow {
  id: string
  student_id: string
  sender_id: string
  sender_role: 'student' | 'admin'
  body: string
  is_read_by_admin: boolean
  is_read_by_student: boolean
  created_at: string
  student_name: string
  student_phone: string
  student_email: string
}
export type InstructorApplication = TableRow<'instructor_applications'>
export type LiveRoom = TableRow<'live_rooms'>
export type RoomRegistration = TableRow<'room_registrations'>
export type RoomMessage = TableRow<'room_messages'>
export type WheelPrize = TableRow<'wheel_prizes'>
export type CourseSchedule = TableRow<'course_schedules'>
export type ScheduleException = TableRow<'schedule_exceptions'>
export type AiChatLog = TableRow<'ai_chat_logs'>
export type AiFollowup = TableRow<'ai_followups'>

export interface Presentation {
  id: string
  slug: string
  course_id: string | null
  title_ar: string
  subtitle_ar: string
  session_label: string
  hub_path: string
  items: PresentationItem[]
  access_mode: PresentationAccessMode
  allow_download: boolean
  is_published: boolean
  created_by: string | null
  created_at: string
  updated_at: string
}

export interface PresentationSecret {
  presentation_id: string
  access_password: string
  updated_at: string
}

export interface PresentationAccessRequest {
  id: string
  presentation_id: string
  user_id: string | null
  email: string
  full_name: string
  status: 'pending' | 'approved' | 'rejected'
  password_verified: boolean
  admin_note: string | null
  decided_by: string | null
  decided_at: string | null
  created_at: string
}
