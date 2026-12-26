export type ClientLinkServiceRow = {
  name: string;
  line?: string;
  price: number;
};

export type ClientLinkRow = {
  id: string;
  site_id: string;
  token: string;
  name: string;
  note: string | null;
  pinned_element_id: string | null;
  pinned_label: string | null;
  show_prices: boolean;
  services: ClientLinkServiceRow[];
  currency: string;
  hold_text: string | null;
  hold_until: string | null;
  active: boolean;
  opens_count: number;
  last_opened_at: string | null;
  created_at: string;
  updated_at: string;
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
};
