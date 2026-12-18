import type {
  Consent,
  LookingFor,
  Match,
  MatchChatMessage,
  MatchStatus,
} from "../types/matches";
import { PLACEHOLDERS } from "./placeholders";

// Mock data in the shape of contract §11.
// Mock rules (demo only):
//  - match 31: if you accept, it becomes both_accepted (the other side already accepted)
//  - match 32: if you accept, it stays awaiting_consent (waiting for the other side)
//  - match 33: already both_accepted
type Item = {
  id: number;
  status: MatchStatus;
  my_consent: Consent;
  proposed_at: string;
  expires_at: string;
  admin_note: string;
  other_accepted: boolean;
  partner: {
    first_name: string;
    age: number;
    city: string;
    country_of_residence: string;
    profession: string;
    looking_for: LookingFor;
    phone: string;
    tiktok_username: string;
  };
};

const items: Item[] = [
  {
    id: 31,
    status: "awaiting_consent",
    my_consent: "pending",
    proposed_at: "2026-12-01T09:00:00Z",
    expires_at: "2026-12-12T09:00:00Z",
    admin_note: "Vous partagez les mêmes valeurs et le même projet de vie.",
    other_accepted: true,
    partner: {
      first_name: "Ama",
      age: 31,
      city: "Lomé",
      country_of_residence: "TG",
      profession: "Enseignante",
      looking_for: "marriage",
      phone: "+22890123456",
      tiktok_username: "ama_k",
    },
  },
  {
    id: 32,
    status: "awaiting_consent",
    my_consent: "pending",
    proposed_at: "2026-12-01T09:30:00Z",
    expires_at: "2026-12-10T09:00:00Z",
    admin_note: "Vous avez des centres d’intérêt et des ambitions proches.",
    other_accepted: false,
    partner: {
      first_name: "Yao",
      age: 32,
      city: "Kpalimé",
      country_of_residence: "TG",
      profession: "Ingénieur",
      looking_for: "serious_relationship",
      phone: "+22890765432",
      tiktok_username: "yao_t",
    },
  },
  {
    id: 33,
    status: "both_accepted",
    my_consent: "accepted",
    proposed_at: "2026-11-20T09:00:00Z",
    expires_at: "2026-11-27T09:00:00Z",
    admin_note: "Deux profils sérieux, avec une vision commune de la famille.",
    other_accepted: true,
    partner: {
      first_name: "Kossi",
      age: 31,
      city: "Accra",
      country_of_residence: "GH",
      profession: "Infirmier",
      looking_for: "marriage",
      phone: "+22891234567",
      tiktok_username: "kossi_a",
    },
  },
];

function view(m: Item): Match {
  const both = m.status === "both_accepted";
  return {
    id: m.id,
    status: m.status,
    my_consent: m.my_consent,
    proposed_at: m.proposed_at,
    expires_at: m.expires_at,
    admin_note: m.admin_note,
    chat_enabled: both,
    phone_unlocked: false,
    messages_count: (mockMessages[m.id] ?? []).length,
    partner: {
      first_name: m.partner.first_name,
      age: m.partner.age,
      city: m.partner.city,
      country_of_residence: m.partner.country_of_residence,
      profession: m.partner.profession,
      looking_for: m.partner.looking_for,
      // Photos and chat after both_accepted; phone hidden until admin unlocks
      photos: both
        ? PLACEHOLDERS.map((url, i) => ({
            slot: i + 1,
            url,
            expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
          }))
        : [],
      contact: both
        ? { phone: null, tiktok_username: m.partner.tiktok_username }
        : null,
    },
  };
}

const mockMessages: Record<number, MatchChatMessage[]> = {
  33: [
    {
      id: 1,
      sender: "partner",
      sender_name: "Kossi",
      body: "Bonjour ! Ravi de faire votre connaissance.",
      created_at: "2026-12-01T10:00:00Z",
    },
  ],
};

export function getMatchMessagesMock(id: number) {
  const m = find(id);
  const list = mockMessages[id] ?? [];
  return {
    data: {
      match_id: m.id,
      partner_name: m.partner.first_name,
      phone_unlocked: false,
      partner_phone: null,
      messages_count: list.length,
      messages: list,
    },
  };
}

export function sendMatchMessageMock(
  id: number,
  body: string,
  media?: { uri: string; kind: "image" | "video"; mimeType: string } | null,
) {
  find(id);
  const list = mockMessages[id] ?? (mockMessages[id] = []);
  const msg: MatchChatMessage = {
    id: list.length + 1,
    sender: "me",
    sender_name: "Moi",
    body: body.trim(),
    ...(media
      ? {
          media_type: media.kind,
          media_mime: media.mimeType,
          media_url: media.uri,
          media_expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        }
      : {}),
    created_at: new Date().toISOString(),
  };
  list.push(msg);
  return { data: msg };
}

export function blockMatchMock(id: number) {
  const m = find(id);
  m.my_consent = "declined";
  m.status = "declined";
  return { data: { blocked: true, match_id: id } };
}

export function exchangeMatchPhoneMock(id: number) {
  const m = find(id);
  return { data: { phone_unlocked: true, phone: m.partner.phone } };
}

function find(id: number) {
  const m = items.find((x) => x.id === id);
  if (!m) {
    throw { status: 404, code: "not_found", message: "Introuvable." };
  }
  return m;
}

export function listMatchesMock() {
  return {
    data: items
      .filter(
        (m) => m.status === "awaiting_consent" || m.status === "both_accepted",
      )
      .map(view),
  };
}

export function getMatchMock(id: number) {
  return { data: view(find(id)) };
}

export function respondMock(id: number, decision: string) {
  const m = find(id);
  if (m.status !== "awaiting_consent" || m.my_consent !== "pending") {
    throw {
      status: 409,
      code: "conflict",
      message:
        "Vous avez déjà répondu ou cette mise en relation n’est plus disponible.",
    };
  }
  if (decision === "declined") {
    m.my_consent = "declined";
    m.status = "declined";
  } else {
    m.my_consent = "accepted";
    if (m.other_accepted) m.status = "both_accepted";
  }
  return { data: view(m) };
}
