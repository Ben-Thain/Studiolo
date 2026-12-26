export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          notification_email: string | null;
          trial_started_at: string;
          plan: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string;
          notification_email?: string | null;
          trial_started_at?: string;
          plan?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          notification_email?: string | null;
          trial_started_at?: string;
          plan?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      reserved_slugs: {
        Row: {
          slug: string;
        };
        Insert: {
          slug: string;
        };
        Update: {
          slug?: string;
        };
        Relationships: [];
      };
      sites: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          slug: string;
          slug_locked_at: string | null;
          draft_revision: number;
          draft_updated_at: string;
          live_publish_id: string | null;
          first_published_at: string | null;
          last_published_at: string | null;
          password_enabled: boolean;
          password_hash: string | null;
          gate_version: number;
          seo_title: string | null;
          seo_description: string | null;
          og_asset_id: string | null;
          favicon_asset_id: string | null;
          custom_questions: unknown;
          desktop_layout_seen_at: string | null;
          mobile_layout_seen_at: string | null;
          template_id: string | null;
          template_version: number | null;
          deleted_at: string | null;
          purge_after: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          slug: string;
          slug_locked_at?: string | null;
          draft_revision?: number;
          draft_updated_at?: string;
          live_publish_id?: string | null;
          first_published_at?: string | null;
          last_published_at?: string | null;
          password_enabled?: boolean;
          password_hash?: string | null;
          gate_version?: number;
          seo_title?: string | null;
          seo_description?: string | null;
          og_asset_id?: string | null;
          favicon_asset_id?: string | null;
          custom_questions?: unknown;
          desktop_layout_seen_at?: string | null;
          mobile_layout_seen_at?: string | null;
          template_id?: string | null;
          template_version?: number | null;
          deleted_at?: string | null;
          purge_after?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          owner_id?: string;
          name?: string;
          slug?: string;
          slug_locked_at?: string | null;
          draft_revision?: number;
          draft_updated_at?: string;
          live_publish_id?: string | null;
          first_published_at?: string | null;
          last_published_at?: string | null;
          password_enabled?: boolean;
          password_hash?: string | null;
          gate_version?: number;
          seo_title?: string | null;
          seo_description?: string | null;
          og_asset_id?: string | null;
          favicon_asset_id?: string | null;
          custom_questions?: unknown;
          desktop_layout_seen_at?: string | null;
          mobile_layout_seen_at?: string | null;
          template_id?: string | null;
          template_version?: number | null;
          deleted_at?: string | null;
          purge_after?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sites_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sites_live_publish_id_fkey";
            columns: ["live_publish_id"];
            isOneToOne: false;
            referencedRelation: "site_publishes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sites_og_asset_id_fkey";
            columns: ["og_asset_id"];
            isOneToOne: false;
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sites_favicon_asset_id_fkey";
            columns: ["favicon_asset_id"];
            isOneToOne: false;
            referencedRelation: "assets";
            referencedColumns: ["id"];
          },
        ];
      };
      site_publishes: {
        Row: {
          id: string;
          site_id: string;
          snapshot: Json;
          published_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          site_id: string;
          snapshot: Json;
          published_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          site_id?: string;
          snapshot?: Json;
          published_by?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "site_publishes_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "site_publishes_published_by_fkey";
            columns: ["published_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      ask_usage: {
        Row: {
          user_id: string;
          day: string;
          used: number;
        };
        Insert: {
          user_id: string;
          day: string;
          used?: number;
        };
        Update: {
          user_id?: string;
          day?: string;
          used?: number;
        };
        Relationships: [
          {
            foreignKeyName: "ask_usage_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      assets: {
        Row: {
          id: string;
          site_id: string;
          path: string;
          width: number | null;
          height: number | null;
          mime: string;
          bytes: number;
          blur_data_url: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          site_id: string;
          path: string;
          width?: number | null;
          height?: number | null;
          mime: string;
          bytes: number;
          blur_data_url?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          site_id?: string;
          path?: string;
          width?: number | null;
          height?: number | null;
          mime?: string;
          bytes?: number;
          blur_data_url?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "assets_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      pages: {
        Row: {
          id: string;
          site_id: string;
          title: string;
          slug: string;
          sort_order: number;
          in_nav: boolean;
          is_home: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          site_id: string;
          title: string;
          slug: string;
          sort_order: number;
          in_nav?: boolean;
          is_home?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          site_id?: string;
          title?: string;
          slug?: string;
          sort_order?: number;
          in_nav?: boolean;
          is_home?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "pages_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      sections: {
        Row: {
          id: string;
          site_id: string;
          page_id: string | null;
          name: string;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          site_id: string;
          page_id?: string | null;
          name: string;
          sort_order: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          site_id?: string;
          page_id?: string | null;
          name?: string;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sections_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sections_page_site_fkey";
            columns: ["page_id", "site_id"];
            isOneToOne: false;
            referencedRelation: "pages";
            referencedColumns: ["id", "site_id"];
          },
        ];
      };
      elements: {
        Row: {
          id: string;
          site_id: string;
          page_id: string | null;
          section_id: string;
          type: string;
          name: string;
          content: Json;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          site_id: string;
          page_id?: string | null;
          section_id: string;
          type: string;
          name: string;
          content: Json;
          sort_order: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          site_id?: string;
          page_id?: string | null;
          section_id?: string;
          type?: string;
          name?: string;
          content?: Json;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "elements_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "elements_page_site_fkey";
            columns: ["page_id", "site_id"];
            isOneToOne: false;
            referencedRelation: "pages";
            referencedColumns: ["id", "site_id"];
          },
          {
            foreignKeyName: "elements_section_site_fkey";
            columns: ["section_id", "site_id"];
            isOneToOne: false;
            referencedRelation: "sections";
            referencedColumns: ["id", "site_id"];
          },
        ];
      };
      element_layouts: {
        Row: {
          id: string;
          element_id: string;
          breakpoint: string;
          col_start: number;
          col_span: number;
          row_start: number;
          row_span: number;
          hidden: boolean;
          placement_source: string;
          z_index: number;
        };
        Insert: {
          id?: string;
          element_id: string;
          breakpoint: string;
          col_start: number;
          col_span: number;
          row_start: number;
          row_span: number;
          hidden?: boolean;
          placement_source?: string;
          z_index?: number;
        };
        Update: {
          id?: string;
          element_id?: string;
          breakpoint?: string;
          col_start?: number;
          col_span?: number;
          row_start?: number;
          row_span?: number;
          hidden?: boolean;
          placement_source?: string;
          z_index?: number;
        };
        Relationships: [
          {
            foreignKeyName: "element_layouts_element_id_fkey";
            columns: ["element_id"];
            isOneToOne: false;
            referencedRelation: "elements";
            referencedColumns: ["id"];
          },
        ];
      };
      submissions: {
        Row: {
          id: string;
          site_id: string;
          page_id: string | null;
          name: string;
          email: string;
          message: string;
          created_at: string;
          read_at: string | null;
          client_link_id: string | null;
          client_link_label: string | null;
          replied_at: string | null;
          answers: unknown;
        };
        Insert: {
          id?: string;
          site_id: string;
          page_id?: string | null;
          name: string;
          email: string;
          message: string;
          created_at?: string;
          read_at?: string | null;
          client_link_id?: string | null;
          client_link_label?: string | null;
          replied_at?: string | null;
          answers?: unknown;
        };
        Update: {
          id?: string;
          site_id?: string;
          page_id?: string | null;
          name?: string;
          email?: string;
          message?: string;
          created_at?: string;
          read_at?: string | null;
          client_link_id?: string | null;
          client_link_label?: string | null;
          replied_at?: string | null;
          answers?: unknown;
        };
        Relationships: [
          {
            foreignKeyName: "submissions_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "submissions_page_id_fkey";
            columns: ["page_id"];
            isOneToOne: false;
            referencedRelation: "pages";
            referencedColumns: ["id"];
          },
        ];
      };
      page_views_daily: {
        Row: {
          site_id: string;
          day: string;
          views: number;
        };
        Insert: {
          site_id: string;
          day: string;
          views?: number;
        };
        Update: {
          site_id?: string;
          day?: string;
          views?: number;
        };
        Relationships: [
          {
            foreignKeyName: "page_views_daily_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      rate_limits: {
        Row: {
          bucket: string;
          window_start: string;
          count: number;
        };
        Insert: {
          bucket: string;
          window_start: string;
          count?: number;
        };
        Update: {
          bucket?: string;
          window_start?: string;
          count?: number;
        };
        Relationships: [];
      };
      client_links: {
        Row: {
          id: string;
          site_id: string;
          token: string;
          name: string;
          note: string | null;
          pinned_element_id: string | null;
          pinned_label: string | null;
          show_prices: boolean;
          services: Json;
          currency: string;
          hold_text: string | null;
          hold_until: string | null;
          active: boolean;
          opens_count: number;
          last_opened_at: string | null;
          created_at: string;
          updated_at: string;
          stage: string;
          project_label: string | null;
          client_email: string | null;
          proposal_summary: string | null;
          price_text: string | null;
          accepted_at: string | null;
          stripe_url: string | null;
          booking_url: string | null;
          phone: string | null;
          whatsapp: string | null;
          reference_notes: string | null;
          submission_id: string | null;
          done_at: string | null;
          handover_downloaded_at: string | null;
          reply_code: string;
          messages_seen_at: string | null;
        };
        Insert: {
          id?: string;
          site_id: string;
          token: string;
          name: string;
          reply_code?: string;
          note?: string | null;
          pinned_element_id?: string | null;
          pinned_label?: string | null;
          show_prices?: boolean;
          services?: Json;
          currency?: string;
          hold_text?: string | null;
          hold_until?: string | null;
          active?: boolean;
          opens_count?: number;
          last_opened_at?: string | null;
          created_at?: string;
          updated_at?: string;
          stage?: string;
          project_label?: string | null;
          client_email?: string | null;
          proposal_summary?: string | null;
          price_text?: string | null;
          accepted_at?: string | null;
          stripe_url?: string | null;
          booking_url?: string | null;
          phone?: string | null;
          whatsapp?: string | null;
          reference_notes?: string | null;
          submission_id?: string | null;
          done_at?: string | null;
          handover_downloaded_at?: string | null;
          messages_seen_at?: string | null;
        };
        Update: {
          id?: string;
          site_id?: string;
          token?: string;
          name?: string;
          note?: string | null;
          pinned_element_id?: string | null;
          pinned_label?: string | null;
          show_prices?: boolean;
          services?: Json;
          currency?: string;
          hold_text?: string | null;
          hold_until?: string | null;
          active?: boolean;
          opens_count?: number;
          last_opened_at?: string | null;
          created_at?: string;
          updated_at?: string;
          stage?: string;
          project_label?: string | null;
          client_email?: string | null;
          proposal_summary?: string | null;
          price_text?: string | null;
          accepted_at?: string | null;
          stripe_url?: string | null;
          booking_url?: string | null;
          phone?: string | null;
          whatsapp?: string | null;
          reference_notes?: string | null;
          submission_id?: string | null;
          done_at?: string | null;
          handover_downloaded_at?: string | null;
          reply_code?: string;
          messages_seen_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "client_links_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      client_room_todos: {
        Row: {
          id: string;
          link_id: string;
          label: string;
          done: boolean;
          position: number;
          created_at: string;
          done_at: string | null;
        };
        Insert: {
          id?: string;
          link_id: string;
          label: string;
          done?: boolean;
          position?: number;
          created_at?: string;
          done_at?: string | null;
        };
        Update: {
          id?: string;
          link_id?: string;
          label?: string;
          done?: boolean;
          position?: number;
          created_at?: string;
          done_at?: string | null;
        };
        Relationships: [];
      };
      client_room_deliverables: {
        Row: {
          id: string;
          link_id: string;
          title: string;
          note: string | null;
          status: string;
          client_note: string | null;
          is_current: boolean;
          created_at: string;
          responded_at: string | null;
        };
        Insert: {
          id?: string;
          link_id: string;
          title: string;
          note?: string | null;
          status?: string;
          client_note?: string | null;
          is_current?: boolean;
          created_at?: string;
          responded_at?: string | null;
        };
        Update: {
          id?: string;
          link_id?: string;
          title?: string;
          note?: string | null;
          status?: string;
          client_note?: string | null;
          is_current?: boolean;
          created_at?: string;
          responded_at?: string | null;
        };
        Relationships: [];
      };
      client_room_files: {
        Row: {
          id: string;
          link_id: string;
          kind: string;
          deliverable_id: string | null;
          storage_path: string;
          file_name: string;
          mime: string | null;
          size_bytes: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          link_id: string;
          kind: string;
          deliverable_id?: string | null;
          storage_path: string;
          file_name: string;
          mime?: string | null;
          size_bytes?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          link_id?: string;
          kind?: string;
          deliverable_id?: string | null;
          storage_path?: string;
          file_name?: string;
          mime?: string | null;
          size_bytes?: number | null;
          created_at?: string;
        };
        Relationships: [];
      };
      client_room_testimonials: {
        Row: {
          id: string;
          link_id: string;
          body: string;
          name: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          link_id: string;
          body: string;
          name: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          link_id?: string;
          body?: string;
          name?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      client_room_messages: {
        Row: {
          id: string;
          link_id: string;
          author: string;
          source: string;
          body: string;
          sender_email: string | null;
          email_message_id: string | null;
          in_reply_to: string | null;
          verified: boolean;
          delivery_status: string;
          created_at: string;
          read_by_pro_at: string | null;
        };
        Insert: {
          id?: string;
          link_id: string;
          author: string;
          source: string;
          body: string;
          sender_email?: string | null;
          email_message_id?: string | null;
          in_reply_to?: string | null;
          verified?: boolean;
          delivery_status?: string;
          created_at?: string;
          read_by_pro_at?: string | null;
        };
        Update: {
          id?: string;
          link_id?: string;
          author?: string;
          source?: string;
          body?: string;
          sender_email?: string | null;
          email_message_id?: string | null;
          in_reply_to?: string | null;
          verified?: boolean;
          delivery_status?: string;
          created_at?: string;
          read_by_pro_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "client_room_messages_link_id_fkey";
            columns: ["link_id"];
            isOneToOne: false;
            referencedRelation: "client_links";
            referencedColumns: ["id"];
          },
        ];
      };
      client_link_opens: {
        Row: {
          link_id: string;
          day: string;
          visitor_hash: string;
        };
        Insert: {
          link_id: string;
          day: string;
          visitor_hash: string;
        };
        Update: {
          link_id?: string;
          day?: string;
          visitor_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "client_link_opens_link_id_fkey";
            columns: ["link_id"];
            isOneToOne: false;
            referencedRelation: "client_links";
            referencedColumns: ["id"];
          },
        ];
      };
      domain_detachments: {
        Row: {
          id: string;
          site_id: string | null;
          hostname: string;
          reason: string;
          status: string;
          attempts: number;
          last_error: string | null;
          next_attempt_at: string;
          created_at: string;
          done_at: string | null;
        };
        Insert: {
          id?: string;
          site_id?: string | null;
          hostname: string;
          reason: string;
          status?: string;
          attempts?: number;
          last_error?: string | null;
          next_attempt_at?: string;
          created_at?: string;
          done_at?: string | null;
        };
        Update: {
          id?: string;
          site_id?: string | null;
          hostname?: string;
          reason?: string;
          status?: string;
          attempts?: number;
          last_error?: string | null;
          next_attempt_at?: string;
          created_at?: string;
          done_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "domain_detachments_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      domains: {
        Row: {
          id: string;
          site_id: string;
          hostname: string;
          alias_hostname: string | null;
          status: string;
          verification: Json | null;
          dns_records: Json | null;
          misconfigured: boolean | null;
          error_code: string | null;
          error_message: string | null;
          last_checked_at: string | null;
          verified_at: string | null;
          connected_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          site_id: string;
          hostname: string;
          alias_hostname?: string | null;
          status?: string;
          verification?: Json | null;
          dns_records?: Json | null;
          misconfigured?: boolean | null;
          error_code?: string | null;
          error_message?: string | null;
          last_checked_at?: string | null;
          verified_at?: string | null;
          connected_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          site_id?: string;
          hostname?: string;
          alias_hostname?: string | null;
          status?: string;
          verification?: Json | null;
          dns_records?: Json | null;
          misconfigured?: boolean | null;
          error_code?: string | null;
          error_message?: string | null;
          last_checked_at?: string | null;
          verified_at?: string | null;
          connected_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "domains_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: true;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      slug_is_free: {
        Args: {
          s: string;
          for_owner: string;
        };
        Returns: boolean;
      };
      is_site_owner: {
        Args: {
          site: string;
        };
        Returns: boolean;
      };
      is_site_public: {
        Args: {
          site: string;
        };
        Returns: boolean;
      };
      increment_page_views: {
        Args: {
          site: string;
          d: string;
        };
        Returns: undefined;
      };
      resolve_host: {
        Args: {
          h: string;
        };
        Returns: {
          site_id: string;
          slug: string;
          password_enabled: boolean;
          gate_version: number;
          canonical_host: string | null;
        }[];
      };
      rate_limit_hit: {
        Args: {
          b: string;
          window_seconds: number;
          max: number;
        };
        Returns: boolean;
      };
      ask_usage_refund: {
        Args: {
          p_user: string;
        };
        Returns: undefined;
      };
      ask_usage_take: {
        Args: {
          p_user: string;
          p_limit: number;
        };
        Returns: {
          ok: boolean;
          n_used: number;
        }[];
      };
      ask_usage_today: {
        Args: {
          p_user: string;
        };
        Returns: number;
      };
      restore_site: {
        Args: {
          p_site: string;
          p_owner: string;
        };
        Returns: {
          slug: string;
          slug_changed: boolean;
        }[];
      };
      detach_site_domain: {
        Args: {
          p_site: string;
          p_reason: string;
        };
        Returns: {
          hostname: string;
        }[];
      };
      soft_delete_site: {
        Args: {
          p_site: string;
          p_owner: string;
        };
        Returns: {
          site_name: string;
        }[];
      };
      is_site_restorable: {
        Args: {
          p_site: string;
          p_owner: string;
        };
        Returns: boolean;
      };
      record_client_link_open: {
        Args: {
          link: string;
          visitor: string;
        };
        Returns: boolean;
      };
      duplicate_site: {
        Args: {
          p_site: string;
          p_owner: string;
        };
        Returns: {
          id: string;
          name: string;
          slug: string;
          asset_paths: Json;
        }[];
      };
      create_site: {
        Args: {
          p_owner: string;
          p_site: string;
          p_name: string;
          p_slug: string;
          p_template_id: string;
          p_template_version: number;
          p_assets: Json;
          p_changes: Json;
        };
        Returns: string;
      };
      first_free_slug: {
        Args: {
          s: string;
          for_owner: string;
        };
        Returns: string | null;
      };
      save_draft: {
        Args: {
          site: string;
          expected_revision: number;
          changes: Json;
        };
        Returns: number;
      };
      bump_draft_revision: {
        Args: {
          site: string;
          expected_revision: number;
        };
        Returns: number | null;
      };
      crosses_site_draft: {
        Args: {
          site: string;
          payload: Json;
        };
        Returns: boolean;
      };
      storage_object_site_id: {
        Args: {
          object_name: string;
        };
        Returns: string | null;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export const SITE_ROW_KEYS = [
  "id",
  "owner_id",
  "name",
  "slug",
  "slug_locked_at",
  "draft_revision",
  "draft_updated_at",
  "live_publish_id",
  "first_published_at",
  "last_published_at",
  "password_enabled",
  "password_hash",
  "gate_version",
  "seo_title",
  "seo_description",
  "og_asset_id",
  "favicon_asset_id",
  "desktop_layout_seen_at",
  "mobile_layout_seen_at",
  "deleted_at",
  "purge_after",
  "created_at",
  "updated_at",
  "template_id",
  "template_version",
  "custom_questions",
] as const satisfies readonly (keyof Database["public"]["Tables"]["sites"]["Row"])[];

type SiteColumn = keyof Database["public"]["Tables"]["sites"]["Row"];

/**
 * Columns a signed-in owner may select on public.sites (02c column grants).
 * password_hash is server-only, so `select("*")` fails for the owner: list
 * these columns instead, for example `.select(SITE_OWNER_SELECT)`.
 */
export const SITE_OWNER_SELECT_COLUMNS = SITE_ROW_KEYS.filter(
  (key): key is Exclude<SiteColumn, "password_hash"> => key !== "password_hash",
);

export const SITE_OWNER_SELECT = SITE_OWNER_SELECT_COLUMNS.join(",");

/**
 * Columns a signed-in owner may update on public.sites. Draft columns change
 * through save_draft; publish, password, lock and delete columns are written
 * by server actions with the service role after an ownership check.
 */
export const SITE_OWNER_UPDATE_COLUMNS = [
  "name",
  "slug",
  "seo_title",
  "seo_description",
  "og_asset_id",
  "favicon_asset_id",
  "desktop_layout_seen_at",
  "mobile_layout_seen_at",
  "custom_questions",
] as const satisfies readonly SiteColumn[];
