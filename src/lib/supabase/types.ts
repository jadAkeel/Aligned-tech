export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      products: {
        Row: {
          id: string;
          slug: string;
          sku: string;
          name: string;
          status: "draft" | "active" | "archived";
          use_group:
            | "road_running"
            | "walking"
            | "training_gym"
            | "lifestyle_casual"
            | "trail_outdoor"
            | "court_basketball"
            | "skate_retro";
          description: string;
          price_amount: number;
          currency: "USD";
          gender_fit: "men" | "women" | "unisex";
          available_sizes: number[];
          primary_color: string;
          secondary_colors: string[];
          upper_material: string;
          outsole_material: string;
          closure_type: string;
          ankle_profile: "low" | "mid" | "high" | "unknown";
          toe_shape: "round" | "almond" | "wide" | "unknown";
          weight_grams: number | null;
          cushioning_level: "low" | "medium" | "high" | "unknown";
          support_level: "low" | "medium" | "high" | "unknown";
          flexibility_level: "low" | "medium" | "high" | "unknown";
          grip_level: "low" | "medium" | "high" | "unknown";
          breathable: boolean | null;
          water_resistant: boolean | null;
          best_for: string[];
          not_recommended_for: string[];
          visual_style_tags: string[];
          stock_status: "in_stock" | "low_stock" | "out_of_stock";
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          sku: string;
          name: string;
          status?: "draft" | "active" | "archived";
          use_group:
            | "road_running"
            | "walking"
            | "training_gym"
            | "lifestyle_casual"
            | "trail_outdoor"
            | "court_basketball"
            | "skate_retro";
          description: string;
          price_amount: number;
          currency?: "USD";
          gender_fit: "men" | "women" | "unisex";
          available_sizes?: number[];
          primary_color: string;
          secondary_colors?: string[];
          upper_material: string;
          outsole_material: string;
          closure_type: string;
          ankle_profile?: "low" | "mid" | "high" | "unknown";
          toe_shape?: "round" | "almond" | "wide" | "unknown";
          weight_grams?: number | null;
          cushioning_level?: "low" | "medium" | "high" | "unknown";
          support_level?: "low" | "medium" | "high" | "unknown";
          flexibility_level?: "low" | "medium" | "high" | "unknown";
          grip_level?: "low" | "medium" | "high" | "unknown";
          breathable?: boolean | null;
          water_resistant?: boolean | null;
          best_for?: string[];
          not_recommended_for?: string[];
          visual_style_tags?: string[];
          stock_status?: "in_stock" | "low_stock" | "out_of_stock";
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["products"]["Insert"]>;
        Relationships: [];
      };
      product_variants: {
        Row: {
          id: string;
          product_id: string;
          size: number;
          stock_status: "in_stock" | "low_stock" | "out_of_stock";
          sku: string | null;
          price_override: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          size: number;
          stock_status?: "in_stock" | "low_stock" | "out_of_stock";
          sku?: string | null;
          price_override?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["product_variants"]["Insert"]>;
        Relationships: [];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          storage_path: string;
          public_url: string;
          source_page_url: string;
          photographer: string;
          photographer_profile_url: string | null;
          source_license: "pexels" | "unsplash";
          retrieved_at: string;
          alt_text: string;
          focal_point_x: number | null;
          focal_point_y: number | null;
          is_primary: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          storage_path: string;
          public_url: string;
          source_page_url: string;
          photographer: string;
          photographer_profile_url?: string | null;
          source_license: "pexels" | "unsplash";
          retrieved_at?: string;
          alt_text: string;
          focal_point_x?: number | null;
          focal_point_y?: number | null;
          is_primary?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["product_images"]["Insert"]>;
        Relationships: [];
      };
      product_visual_analysis: {
        Row: {
          id: string;
          product_id: string;
          image_id: string | null;
          primary_color: string;
          secondary_colors: string[];
          silhouette: string;
          apparent_materials: string[];
          closure_type: string;
          ankle_profile: "low" | "mid" | "high" | "unknown";
          style_tags: string[];
          owner_reviewed: boolean;
          confidence: number | null;
          raw_analysis: Json | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          image_id?: string | null;
          primary_color: string;
          secondary_colors?: string[];
          silhouette: string;
          apparent_materials?: string[];
          closure_type: string;
          ankle_profile?: "low" | "mid" | "high" | "unknown";
          style_tags?: string[];
          owner_reviewed?: boolean;
          confidence?: number | null;
          raw_analysis?: Json | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["product_visual_analysis"]["Insert"]>;
        Relationships: [];
      };
      assistant_settings: {
        Row: {
          id: string;
          name: string;
          system_prompt: string;
          temperature: number;
          model_name: string;
          max_output_tokens: number;
          personality_traits: Json;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name?: string;
          system_prompt: string;
          temperature?: number;
          model_name?: string;
          max_output_tokens?: number;
          personality_traits?: Json;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["assistant_settings"]["Insert"]>;
        Relationships: [];
      };
      conversations: {
        Row: {
          id: string;
          reviewer_visible: boolean;
          session_id: string;
          title: string | null;
          customer_language: string;
          status: "active" | "completed" | "archived";
          message_count: number;
          average_accuracy: number | null;
          average_hallucination_risk: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          reviewer_visible?: boolean;
          title?: string | null;
          customer_language?: string;
          status?: "active" | "completed" | "archived";
          message_count?: number;
          average_accuracy?: number | null;
          average_hallucination_risk?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["conversations"]["Insert"]>;
        Relationships: [];
      };
      messages: {
        Row: {
          id: string;
          conversation_id: string;
          role: "user" | "assistant" | "system";
          content: string;
          raw_constraints: Json | null;
          is_flagged: boolean;
          flag_reason: string | null;
          latency_ms: number | null;
          token_count: number | null;
          model: string | null;
          metadata: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          role: "user" | "assistant" | "system";
          content: string;
          raw_constraints?: Json | null;
          is_flagged?: boolean;
          flag_reason?: string | null;
          latency_ms?: number | null;
          token_count?: number | null;
          model?: string | null;
          metadata?: Json | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["messages"]["Insert"]>;
        Relationships: [];
      };
      message_recommendations: {
        Row: {
          id: string;
          message_id: string;
          product_id: string;
          reason: string;
          matched_constraints: string[];
          tradeoffs: string[];
          rank_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          message_id: string;
          product_id: string;
          reason: string;
          matched_constraints?: string[];
          tradeoffs?: string[];
          rank_order?: number;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["message_recommendations"]["Insert"]>;
        Relationships: [];
      };
      message_evaluations: {
        Row: {
          id: string;
          message_id: string;
          accuracy: number;
          hallucination_risk: number;
          blocked: boolean;
          should_regenerate: boolean;
          components: Json;
          evaluator_model: string | null;
          prompt_version: string;
          decision: "display" | "regenerate" | "block";
          created_at: string;
        };
        Insert: {
          id?: string;
          message_id: string;
          accuracy: number;
          hallucination_risk: number;
          blocked?: boolean;
          should_regenerate?: boolean;
          components: Json;
          evaluator_model?: string | null;
          prompt_version: string;
          decision: "display" | "regenerate" | "block";
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["message_evaluations"]["Insert"]>;
        Relationships: [];
      };
      evaluation_claims: {
        Row: {
          id: string;
          evaluation_id: string;
          product_id: string | null;
          claim_type:
            | "catalogue_fact"
            | "visual_fact"
            | "constraint_match"
            | "subjective_opinion";
          field: string | null;
          claimed_value: Json | null;
          claim_text: string;
          critical: boolean;
          verdict: "supported" | "unsupported" | "contradicted";
          evidence_value: Json | null;
          weight: number;
          reason: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          evaluation_id: string;
          product_id?: string | null;
          claim_type:
            | "catalogue_fact"
            | "visual_fact"
            | "constraint_match"
            | "subjective_opinion";
          field?: string | null;
          claimed_value?: Json | null;
          claim_text: string;
          critical?: boolean;
          verdict: "supported" | "unsupported" | "contradicted";
          evidence_value?: Json | null;
          weight?: number;
          reason: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["evaluation_claims"]["Insert"]>;
        Relationships: [];
      };
      report_links: {
        Row: {
          id: string;
          conversation_id: string;
          token_hash: string;
          is_revoked: boolean;
          expires_at: string | null;
          created_at: string;
          last_accessed_at: string | null;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          token_hash: string;
          is_revoked?: boolean;
          expires_at?: string | null;
          created_at?: string;
          last_accessed_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["report_links"]["Insert"]>;
        Relationships: [];
      };
      feedback: {
        Row: {
          id: string;
          conversation_id: string;
          rating: number | null;
          comment: string | null;
          report_link_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          rating?: number | null;
          comment?: string | null;
          report_link_id?: string | null;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["feedback"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      consume_api_rate_limit: {
        Args: {
          p_key_hash: string;
          p_limit: number;
          p_window_ms: number;
        };
        Returns: Array<{
          allowed: boolean;
          remaining: number;
          reset_ms: number;
        }>;
      };
      get_dashboard_overview: {
        Args: { p_reviewer_only: boolean };
        Returns: Json;
      };
      persist_chat_turn: {
        Args: {
          p_conversation_id: string;
          p_session_id: string;
          p_title: string;
          p_customer_language: string;
          p_user_message: Json;
          p_assistant_message: Json;
          p_recommendations: Json;
          p_evaluation: Json;
          p_claims: Json;
        };
        Returns: string;
      };
      replace_product_image: {
        Args: { p_product_id: string; p_image: Json };
        Returns: Json;
      };
      save_product_variant: {
        Args: { p_product_id: string; p_variant: Json };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type DbProductRow = Database["public"]["Tables"]["products"]["Row"];
export type DbProductInsert = Database["public"]["Tables"]["products"]["Insert"];
export type DbProductUpdate = Database["public"]["Tables"]["products"]["Update"];

export type DbProductImageRow = Database["public"]["Tables"]["product_images"]["Row"];
export type DbProductImageInsert = Database["public"]["Tables"]["product_images"]["Insert"];

export type DbProductVisualAnalysisRow = Database["public"]["Tables"]["product_visual_analysis"]["Row"];
export type DbProductVisualAnalysisInsert = Database["public"]["Tables"]["product_visual_analysis"]["Insert"];

export type DbProductVariantRow = Database["public"]["Tables"]["product_variants"]["Row"];
export type DbAssistantSettingsRow = Database["public"]["Tables"]["assistant_settings"]["Row"];
