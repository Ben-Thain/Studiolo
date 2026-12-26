export type ClientRoomStage = "pitch" | "active" | "done";

export type ClientRoomDeliverableStatus =
  "waiting" | "approved" | "changes_requested";

export type ClientRoomFileKind = "deliverable" | "shared" | "handover";

export type ClientRoomMessageRow = {
  id: string;
  link_id: string;
  author: "pro" | "client";
  source: "app" | "email" | "page";
  body: string;
  sender_email: string | null;
  email_message_id: string | null;
  in_reply_to: string | null;
  verified: boolean;
  delivery_status: "sent" | "failed" | "received" | "not_sent";
  created_at: string;
  read_by_pro_at: string | null;
};

export type ClientRoomListRow = {
  id: string;
  name: string;
  token: string;
  url: string;
  stage: ClientRoomStage;
  project_label: string | null;
  client_email: string | null;
  active: boolean;
  submission_id: string | null;
  accepted_at: string | null;
  done_at: string | null;
  created_at: string;
  updated_at: string;
  unread_count?: number;
  last_email_reply_at?: string | null;
};

export type ClientRoomTodoRow = {
  id: string;
  link_id: string;
  label: string;
  done: boolean;
  position: number;
  created_at: string;
  done_at: string | null;
};

export type ClientRoomDeliverableRow = {
  id: string;
  link_id: string;
  title: string;
  note: string | null;
  status: ClientRoomDeliverableStatus;
  client_note: string | null;
  is_current: boolean;
  created_at: string;
  responded_at: string | null;
};

export type ClientRoomFileRow = {
  id: string;
  link_id: string;
  kind: ClientRoomFileKind;
  deliverable_id: string | null;
  storage_path: string;
  file_name: string;
  mime: string | null;
  size_bytes: number | null;
  created_at: string;
};

export type ClientRoomTestimonialRow = {
  id: string;
  link_id: string;
  body: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type ClientRoomLinkRow = {
  id: string;
  site_id: string;
  token: string;
  name: string;
  stage: ClientRoomStage;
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
  note: string | null;
  hold_text: string | null;
  hold_until: string | null;
  active: boolean;
  show_prices: boolean;
  services: { name: string; line?: string; price: number }[];
  pinned_label: string | null;
  reply_code: string;
};

export type ClientRoomWorkspace = {
  link: ClientRoomLinkRow;
  todos: ClientRoomTodoRow[];
  deliverables: ClientRoomDeliverableRow[];
  files: ClientRoomFileRow[];
  testimonial: ClientRoomTestimonialRow | null;
  messages: ClientRoomMessageRow[];
  url: string;
};
