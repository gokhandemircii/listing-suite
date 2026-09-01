/**
 * GENERATED FILE — DO NOT EDIT BY HAND (section 8).
 *
 * Regenerate after every migration.
 */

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
      agent_disclosures: {
        Row: {
          agent_id: string
          fields: Json
          free_text: string | null
          rendered_block: string
          template_country: string | null
          updated_at: string
        }
        Insert: {
          agent_id: string
          fields?: Json
          free_text?: string | null
          rendered_block: string
          template_country?: string | null
          updated_at?: string
        }
        Update: {
          agent_id?: string
          fields?: Json
          free_text?: string | null
          rendered_block?: string
          template_country?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_disclosures_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: true
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      agents: {
        Row: {
          country_code: string
          created_at: string
          currency_code: string
          default_description_limit: number
          full_name: string
          id: string
          phone: string | null
          unit_preference: string
          updated_at: string
        }
        Insert: {
          country_code: string
          created_at?: string
          currency_code: string
          default_description_limit?: number
          full_name: string
          id: string
          phone?: string | null
          unit_preference?: string
          updated_at?: string
        }
        Update: {
          country_code?: string
          created_at?: string
          currency_code?: string
          default_description_limit?: number
          full_name?: string
          id?: string
          phone?: string | null
          unit_preference?: string
          updated_at?: string
        }
        Relationships: []
      }
      assets: {
        Row: {
          content: Json
          created_at: string
          id: string
          listing_id: string
          needs_attention: boolean
          review_id: string
          source: string
          type: string
          version: number
        }
        Insert: {
          content: Json
          created_at?: string
          id?: string
          listing_id: string
          needs_attention?: boolean
          review_id: string
          source: string
          type: string
          version: number
        }
        Update: {
          content?: Json
          created_at?: string
          id?: string
          listing_id?: string
          needs_attention?: boolean
          review_id?: string
          source?: string
          type?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "assets_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assets_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "standards_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_kits: {
        Row: {
          agent_id: string
          created_at: string
          font_choice: string
          headshot_path: string | null
          id: string
          logo_path: string | null
          primary_color: string | null
          secondary_color: string | null
          updated_at: string
        }
        Insert: {
          agent_id: string
          created_at?: string
          font_choice?: string
          headshot_path?: string | null
          id?: string
          logo_path?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          updated_at?: string
        }
        Update: {
          agent_id?: string
          created_at?: string
          font_choice?: string
          headshot_path?: string | null
          id?: string
          logo_path?: string | null
          primary_color?: string | null
          secondary_color?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_kits_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: true
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_catalog: {
        Row: {
          active: boolean
          category: string
          id: string
          label: string
          slug: string
          value_options: string[] | null
          value_type: string
          value_unit: string | null
        }
        Insert: {
          active?: boolean
          category: string
          id?: string
          label: string
          slug: string
          value_options?: string[] | null
          value_type?: string
          value_unit?: string | null
        }
        Update: {
          active?: boolean
          category?: string
          id?: string
          label?: string
          slug?: string
          value_options?: string[] | null
          value_type?: string
          value_unit?: string | null
        }
        Relationships: []
      }
      listing_features: {
        Row: {
          feature_id: string
          listing_id: string
          value_numeric: number | null
          value_option: string | null
        }
        Insert: {
          feature_id: string
          listing_id: string
          value_numeric?: number | null
          value_option?: string | null
        }
        Update: {
          feature_id?: string
          listing_id?: string
          value_numeric?: number | null
          value_option?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "listing_features_feature_id_fkey"
            columns: ["feature_id"]
            isOneToOne: false
            referencedRelation: "feature_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_features_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_photos: {
        Row: {
          created_at: string
          id: string
          is_front_exterior: boolean
          listing_id: string
          room_label: string | null
          sort_order: number
          storage_path: string
          third_party_virtually_staged: boolean
        }
        Insert: {
          created_at?: string
          id?: string
          is_front_exterior?: boolean
          listing_id: string
          room_label?: string | null
          sort_order: number
          storage_path: string
          third_party_virtually_staged: boolean
        }
        Update: {
          created_at?: string
          id?: string
          is_front_exterior?: boolean
          listing_id?: string
          room_label?: string | null
          sort_order?: number
          storage_path?: string
          third_party_virtually_staged?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "listing_photos_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          address_line: string
          admin_area: string | null
          agent_id: string
          area_sqm: number | null
          baths: number | null
          beds: number | null
          country_code: string
          created_at: string
          currency_code: string
          id: string
          locality: string
          lot_sqm: number | null
          portal_reference: string | null
          postal_code: string | null
          price_minor_units: number | null
          property_type: string
          rooms: number | null
          slug: string
          status: string
          updated_at: string
          year_built: number | null
        }
        Insert: {
          address_line: string
          admin_area?: string | null
          agent_id: string
          area_sqm?: number | null
          baths?: number | null
          beds?: number | null
          country_code: string
          created_at?: string
          currency_code: string
          id?: string
          locality: string
          lot_sqm?: number | null
          portal_reference?: string | null
          postal_code?: string | null
          price_minor_units?: number | null
          property_type: string
          rooms?: number | null
          slug: string
          status?: string
          updated_at?: string
          year_built?: number | null
        }
        Update: {
          address_line?: string
          admin_area?: string | null
          agent_id?: string
          area_sqm?: number | null
          baths?: number | null
          beds?: number | null
          country_code?: string
          created_at?: string
          currency_code?: string
          id?: string
          locality?: string
          lot_sqm?: number | null
          portal_reference?: string | null
          postal_code?: string | null
          price_minor_units?: number | null
          property_type?: string
          rooms?: number | null
          slug?: string
          status?: string
          updated_at?: string
          year_built?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "listings_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "agents"
            referencedColumns: ["id"]
          },
        ]
      }
      standards_findings: {
        Row: {
          category: string
          excerpt: string
          explanation: string
          id: string
          review_id: string
          severity: string
          suggestion: string | null
        }
        Insert: {
          category: string
          excerpt: string
          explanation: string
          id?: string
          review_id: string
          severity: string
          suggestion?: string | null
        }
        Update: {
          category?: string
          excerpt?: string
          explanation?: string
          id?: string
          review_id?: string
          severity?: string
          suggestion?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "standards_findings_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "standards_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      standards_reviews: {
        Row: {
          asset_type: string
          country_code: string
          id: string
          input_text: string
          listing_id: string
          model_id: string
          reviewed_at: string
          round: number
          standard_version: string
          status: string
        }
        Insert: {
          asset_type: string
          country_code: string
          id?: string
          input_text: string
          listing_id: string
          model_id: string
          reviewed_at?: string
          round: number
          standard_version: string
          status: string
        }
        Update: {
          asset_type?: string
          country_code?: string
          id?: string
          input_text?: string
          listing_id?: string
          model_id?: string
          reviewed_at?: string
          round?: number
          standard_version?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "standards_reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      record_standards_review: {
        Args: {
          p_asset_type: string
          p_country_code: string
          p_findings: Json
          p_input_text: string
          p_listing_id: string
          p_model_id: string
          p_round: number
          p_standard_version: string
          p_status: string
        }
        Returns: string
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
    Enums: {},
  },
} as const
