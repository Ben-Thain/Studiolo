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
};
