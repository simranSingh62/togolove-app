export type Consent = "pending" | "accepted" | "declined";
export type MatchStatus =
  | "proposed"
  | "awaiting_consent"
  | "both_accepted"
  | "declined"
  | "expired";
export type LookingFor = "marriage" | "serious_relationship";

export type Partner = {
  first_name: string;
  age: number;
  city: string;
  country_of_residence: string;
  profession: string;
  looking_for: LookingFor;
  photos: { slot: number; url: string; expires_at: string }[];
  contact: { phone: string | null; tiktok_username: string } | null;
};

export type MatchChatMessage = {
  id: number;
  sender: "me" | "partner";
  sender_name: string;
  body: string;
  media_type?: "image" | "video" | null;
  media_mime?: string | null;
  media_url?: string | null;
  media_expires_at?: string | null;
  created_at: string;
};

export type MatchChatThread = {
  match_id: number;
  partner_name: string;
  phone_unlocked: boolean;
  partner_phone: string | null;
  messages_count: number;
  messages: MatchChatMessage[];
};

export type Match = {
  id: number;
  status: MatchStatus;
  my_consent: Consent;
  proposed_at: string;
  expires_at: string | null;
  admin_note: string | null;
  chat_enabled?: boolean;
  phone_unlocked?: boolean;
  messages_count?: number;
  partner?: Partner | null;
};

export const LOOKING_LABEL: Record<LookingFor, string> = {
  marriage: "Mariage",
  serious_relationship: "Relation sérieuse",
};

export function formatDate(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}
