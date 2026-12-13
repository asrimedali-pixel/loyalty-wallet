/**
 * TypeScript description of the database (tables, columns, functions).
 * It lets the editor catch typos like `.from("merchnts")` before you run the app.
 *
 * Written by hand to match supabase/migrations. Once your Supabase project
 * exists you can regenerate it automatically with:
 *   npx supabase gen types typescript --project-id <your-project-id> > src/lib/supabase/database.types.ts
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type MerchantRole = "owner" | "staff";
type MerchantStatus = "active" | "suspended";
/** The offer the business chose (prices: src/config/pricing.ts). */
type PlanCode = "monthly" | "yearly";
type CampaignType = "manual" | "birthday" | "slow_day";
type CampaignStatus = "draft" | "scheduled" | "active" | "paused" | "sent" | "cancelled";
type SendStatus = "sending" | "sent" | "failed";
/** Why a send did not (fully) go out (campaign_sends.error). */
type SendError = "missed" | "not_active" | "daily_limit" | "wallet_push_incomplete";
type PaymentMethod = "bank_transfer" | "cash" | "online";

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "12";
  };
  public: {
    Tables: {
      merchants: {
        Row: {
          id: string;
          name: string;
          slug: string;
          category: string;
          logo_url: string | null;
          brand_color: string;
          city: string | null;
          phone: string | null;
          default_locale: string;
          timezone: string;
          average_ticket_mad: number | null;
          plan: PlanCode;
          status: MerchantStatus;
          paid_until: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          category: string;
          logo_url?: string | null;
          brand_color?: string;
          city?: string | null;
          phone?: string | null;
          default_locale?: string;
          timezone?: string;
          average_ticket_mad?: number | null;
          plan?: PlanCode;
          status?: MerchantStatus;
          paid_until?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["merchants"]["Insert"]>;
        Relationships: [];
      };
      merchant_users: {
        Row: {
          merchant_id: string;
          user_id: string;
          role: MerchantRole;
          display_name: string | null;
          created_at: string;
        };
        Insert: {
          merchant_id: string;
          user_id: string;
          role: MerchantRole;
          display_name?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["merchant_users"]["Insert"]>;
        Relationships: [];
      };
      platform_admins: {
        Row: { user_id: string; created_at: string };
        Insert: { user_id: string; created_at?: string };
        Update: { user_id?: string; created_at?: string };
        Relationships: [];
      };
      loyalty_programs: {
        Row: {
          id: string;
          merchant_id: string;
          card_title: string;
          stamps_required: number;
          reward_text: string;
          active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          merchant_id: string;
          card_title: string;
          stamps_required?: number;
          reward_text: string;
          active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["loyalty_programs"]["Insert"]>;
        Relationships: [];
      };
      customers: {
        Row: {
          id: string;
          merchant_id: string;
          name: string;
          phone: string;
          birth_day: number | null;
          birth_month: number | null;
          locale: string;
          consent_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          merchant_id: string;
          name: string;
          phone: string;
          birth_day?: number | null;
          birth_month?: number | null;
          locale?: string;
          consent_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["customers"]["Insert"]>;
        Relationships: [];
      };
      passes: {
        Row: {
          id: string;
          merchant_id: string;
          customer_id: string;
          program_id: string;
          serial_number: string;
          auth_token: string;
          stamps: number;
          rewards_redeemed: number;
          last_message: string | null;
          last_message_at: string | null;
          google_object_id: string | null;
          last_send_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          merchant_id: string;
          customer_id: string;
          program_id: string;
          serial_number?: string;
          auth_token?: string;
          stamps?: number;
          rewards_redeemed?: number;
          last_message?: string | null;
          last_message_at?: string | null;
          google_object_id?: string | null;
          last_send_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["passes"]["Insert"]>;
        Relationships: [];
      };
      visits: {
        Row: {
          id: string;
          merchant_id: string;
          pass_id: string;
          staff_user_id: string | null;
          stamps: number;
          request_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          merchant_id: string;
          pass_id: string;
          staff_user_id?: string | null;
          stamps?: number;
          request_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["visits"]["Insert"]>;
        Relationships: [];
      };
      reward_redemptions: {
        Row: {
          id: string;
          merchant_id: string;
          pass_id: string;
          staff_user_id: string | null;
          stamps_used: number | null;
          request_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          merchant_id: string;
          pass_id: string;
          staff_user_id?: string | null;
          stamps_used?: number | null;
          request_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["reward_redemptions"]["Insert"]>;
        Relationships: [];
      };
      campaigns: {
        Row: {
          id: string;
          merchant_id: string;
          type: CampaignType;
          title: string;
          message: string;
          status: CampaignStatus;
          scheduled_at: string | null;
          weekdays: number[] | null;
          send_hour: number | null;
          created_by: string | null;
          request_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          merchant_id: string;
          type: CampaignType;
          title: string;
          message: string;
          status?: CampaignStatus;
          scheduled_at?: string | null;
          weekdays?: number[] | null;
          send_hour?: number | null;
          created_by?: string | null;
          request_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["campaigns"]["Insert"]>;
        Relationships: [];
      };
      campaign_sends: {
        Row: {
          id: string;
          campaign_id: string | null;
          merchant_id: string;
          run_date: string;
          type: CampaignType;
          message: string;
          scheduled_for: string | null;
          status: SendStatus;
          recipients_count: number;
          wallet_count: number;
          error: SendError | null;
          push_attempts: number;
          last_push_at: string | null;
          push_failed: number;
          started_at: string;
          finished_at: string | null;
        };
        Insert: {
          id?: string;
          campaign_id?: string | null;
          merchant_id: string;
          run_date: string;
          type: CampaignType;
          message: string;
          scheduled_for?: string | null;
          status?: SendStatus;
          recipients_count?: number;
          wallet_count?: number;
          error?: SendError | null;
          push_attempts?: number;
          last_push_at?: string | null;
          push_failed?: number;
          started_at?: string;
          finished_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["campaign_sends"]["Insert"]>;
        Relationships: [];
      };
      apple_device_registrations: {
        Row: {
          device_library_id: string;
          pass_id: string;
          push_token: string;
          created_at: string;
        };
        Insert: {
          device_library_id: string;
          pass_id: string;
          push_token: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["apple_device_registrations"]["Insert"]>;
        Relationships: [];
      };
      staff_invites: {
        Row: {
          id: string;
          merchant_id: string;
          email: string;
          display_name: string | null;
          invited_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          merchant_id: string;
          email: string;
          display_name?: string | null;
          invited_by?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["staff_invites"]["Insert"]>;
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          merchant_id: string;
          amount_mad: number;
          method: PaymentMethod;
          period_start: string;
          period_end: string;
          provider: string | null;
          reference: string | null;
          note: string | null;
          recorded_by: string | null;
          created_at: string;
          paid_on: string | null;
          plan: PlanCode | null;
          request_id: string | null;
        };
        Insert: {
          id?: string;
          merchant_id: string;
          amount_mad: number;
          method: PaymentMethod;
          period_start: string;
          period_end: string;
          provider?: string | null;
          reference?: string | null;
          note?: string | null;
          recorded_by?: string | null;
          created_at?: string;
          paid_on?: string | null;
          plan?: PlanCode | null;
          request_id?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["payments"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      create_merchant: {
        Args: {
          p_name: string;
          p_slug: string;
          p_category: string;
          p_brand_color: string;
          p_city: string;
          p_card_title: string;
          p_stamps_required: number;
          p_reward_text: string;
          p_default_locale?: string;
          p_plan?: PlanCode;
        };
        Returns: string;
      };
      is_slug_available: {
        Args: { p_slug: string };
        Returns: boolean;
      };
      get_public_card: {
        Args: { p_slug: string };
        Returns: {
          name: string;
          slug: string;
          category: string;
          logo_url: string | null;
          brand_color: string;
          city: string | null;
          default_locale: string;
          card_title: string | null;
          stamps_required: number | null;
          reward_text: string | null;
          accepting: boolean;
        }[];
      };
      join_program: {
        Args: {
          p_slug: string;
          p_name: string;
          p_phone: string;
          p_birth_day?: number | null;
          p_birth_month?: number | null;
          p_locale?: string;
          p_consent?: boolean;
        };
        Returns: {
          result: "created" | "exists" | "not_accepting" | "rate_limited" | "not_found";
          card_serial: string | null;
          card_token: string | null;
        }[];
      };
      get_my_card: {
        Args: { p_serial: string; p_token: string };
        Returns: {
          serial_number: string;
          stamps: number;
          rewards_redeemed: number;
          last_message: string | null;
          updated_at: string;
          customer_name: string;
          customer_locale: string;
          merchant_id: string;
          merchant_name: string;
          slug: string;
          category: string;
          logo_url: string | null;
          brand_color: string;
          city: string | null;
          merchant_phone: string | null;
          card_title: string;
          stamps_required: number;
          reward_text: string;
        }[];
      };
      team_members: {
        Args: Record<string, never>;
        Returns: {
          user_id: string;
          role: MerchantRole;
          display_name: string | null;
          email: string;
          joined_at: string;
          is_me: boolean;
        }[];
      };
      accept_staff_invite: {
        Args: Record<string, never>;
        Returns: "joined" | "member" | "none";
      };
      find_card: {
        Args: { p_serial?: string; p_card_number?: string; p_phone?: string };
        Returns: {
          pass_id: string;
          serial_number: string;
          customer_name: string;
          phone_end: string;
          stamps: number;
          stamps_required: number;
          reward_text: string;
          rewards_redeemed: number;
          member_since: string;
          last_visit_at: string | null;
          business_active: boolean;
        }[];
      };
      add_stamps: {
        Args: { p_pass_id: string; p_count: number; p_request_id: string };
        Returns: {
          result: "added" | "duplicate" | "not_active" | "not_found";
          visit_id: string | null;
          stamps: number | null;
          stamps_required: number | null;
        }[];
      };
      redeem_reward: {
        Args: { p_pass_id: string; p_request_id: string };
        Returns: {
          result: "redeemed" | "duplicate" | "not_enough" | "not_active" | "not_found";
          redemption_id: string | null;
          stamps: number | null;
          stamps_required: number | null;
        }[];
      };
      undo_visit: {
        Args: { p_visit_id: string };
        Returns: {
          result: "undone" | "too_late" | "not_found";
          stamps: number | null;
          stamps_required: number | null;
        }[];
      };
      apple_register_device: {
        Args: { p_serial: string; p_token: string; p_device_id: string; p_push_token: string };
        Returns: "created" | "exists" | "unauthorized" | "invalid";
      };
      apple_unregister_device: {
        Args: { p_serial: string; p_token: string; p_device_id: string };
        Returns: boolean;
      };
      apple_updated_serials: {
        Args: { p_device_id: string; p_since?: number | null };
        Returns: { serial_number: string; version: number }[];
      };
      wallet_cards_to_update: {
        Args: { p_pass_id?: string | null };
        Returns: (Database["public"]["Functions"]["get_my_card"]["Returns"][number] & {
          pass_id: string;
          push_tokens: string[];
          google_object_id: string | null;
        })[];
      };
      forget_apple_push_tokens: {
        Args: { p_tokens: string[] };
        Returns: number;
      };
      set_google_object_id: {
        Args: { p_serial: string; p_token: string; p_object_id: string };
        Returns: boolean;
      };
      campaign_audience: {
        Args: Record<string, never>;
        Returns: {
          customers: number;
          wallet_cards: number;
          with_birthday: number;
          offers_today: number;
          offers_per_day: number;
        }[];
      };
      send_offer_now: {
        Args: { p_message: string; p_request_id: string };
        Returns: {
          result: "sent" | "duplicate" | "not_active" | "daily_limit" | "no_customers" | "not_owner";
          send_id: string | null;
          recipients: number | null;
          wallet_cards: number | null;
        }[];
      };
      schedule_offer: {
        Args: { p_message: string; p_date: string; p_hour: number; p_request_id: string };
        Returns: {
          result: "scheduled" | "duplicate" | "in_past" | "too_far" | "too_many" | "not_active" | "not_owner";
          campaign_id: string | null;
          scheduled_at: string | null;
        }[];
      };
      claim_campaign_push: {
        Args: { p_send_id: string; p_secret?: string | null };
        Returns: (Database["public"]["Functions"]["wallet_cards_to_update"]["Returns"][number] & {
          send_message: string;
        })[];
      };
      finish_campaign_push: {
        Args: { p_send_id: string; p_failed?: number; p_dead_tokens?: string[]; p_secret?: string | null };
        Returns: boolean;
      };
      campaign_pushes_due: {
        Args: { p_secret: string };
        Returns: string[];
      };
      dashboard_stats: {
        Args: Record<string, never>;
        Returns: {
          customers: number;
          new_this_month: number;
          visits_total: number;
          visits_30d: number;
          visitors: number;
          returning_customers: number;
          rewards_total: number;
          rewards_this_month: number;
          average_ticket_mad: number | null;
        }[];
      };
      visits_per_day: {
        Args: { p_days?: number };
        Returns: { day: string; visits: number }[];
      };
      customer_list: {
        Args: { p_search?: string | null; p_limit?: number; p_offset?: number };
        Returns: {
          customer_id: string;
          name: string;
          phone: string;
          joined_at: string;
          visits: number;
          last_visit_at: string | null;
          stamps: number;
          rewards: number;
          total: number;
        }[];
      };
      admin_merchants: {
        Args: { p_search?: string | null };
        Returns: {
          id: string;
          name: string;
          slug: string;
          city: string | null;
          plan: PlanCode;
          status: MerchantStatus;
          paid_until: string;
          today: string;
          is_active: boolean;
          /** No payment recorded yet: still on the free trial. */
          in_trial: boolean;
          created_at: string;
          owner_email: string | null;
          customers: number;
          visits_30d: number;
          last_payment_on: string | null;
          last_payment_amount: number | null;
        }[];
      };
      admin_set_status: {
        Args: { p_merchant_id: string; p_status: MerchantStatus };
        Returns: string | null;
      };
      admin_record_payment: {
        Args: {
          p_merchant_id: string;
          p_amount: number;
          p_paid_on: string;
          p_paid_until: string;
          p_method: PaymentMethod;
          p_plan: PlanCode | null;
          p_request_id: string;
          p_reference?: string | null;
          p_note?: string | null;
        };
        Returns: {
          result: "recorded" | "duplicate" | "not_found";
          payment_id: string | null;
          paid_until: string | null;
          slug: string | null;
        }[];
      };
    };
    Enums: {
      merchant_role: MerchantRole;
      merchant_status: MerchantStatus;
      plan_code: PlanCode;
      campaign_type: CampaignType;
      campaign_status: CampaignStatus;
      send_status: SendStatus;
      payment_method: PaymentMethod;
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
