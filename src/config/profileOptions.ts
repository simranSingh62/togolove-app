import type { Option } from "../components/ui";
import type { TranslationKey } from "../i18n";

export type OptKey<T extends string> = { value: T; key: TranslationKey };

export const GENDER_KEYS: OptKey<"male" | "female">[] = [
  { value: "male", key: "gender.male" },
  { value: "female", key: "gender.female" },
];

export const MARITAL_KEYS: OptKey<"single" | "divorced" | "widowed">[] = [
  { value: "single", key: "marital.single" },
  { value: "divorced", key: "marital.divorced" },
  { value: "widowed", key: "marital.widowed" },
];

export const LOOKING_KEYS: OptKey<"marriage" | "serious_relationship">[] = [
  { value: "marriage", key: "looking.marriage" },
  { value: "serious_relationship", key: "looking.serious_relationship" },
];

export const CHILDREN_KEYS: OptKey<"none" | "yes" | "no">[] = [
  { value: "none", key: "children.none" },
  { value: "yes", key: "children.yes" },
  { value: "no", key: "children.no" },
];

export function opts<T extends string>(
  list: OptKey<T>[],
  t: (k: TranslationKey) => string,
): Option<T>[] {
  return list.map((o) => ({ value: o.value, label: t(o.key) }));
}

export function labelOf<T extends string>(list: Option<T>[], v: T | null) {
  return list.find((o) => o.value === v)?.label ?? "-";
}

export function ageFrom(iso: string): number {
  const d = new Date(iso + "T00:00:00Z");
  const now = new Date();
  let age = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) age--;
  return age;
}

export type ProfilePayloadData = {
  full_name?: string;
  date_of_birth?: string;
  gender?: "male" | "female";
  nationality?: string;
  country_of_residence?: string;
  city?: string;
  address?: string | null;
  phone?: string;
  profession?: string;
  marital_status?: "single" | "divorced" | "widowed";
  looking_for?: "marriage" | "serious_relationship";
  preferred_age_min?: number;
  preferred_age_max?: number;
  has_children?: boolean | null;
  education_level?: string | null;
  tiktok_username?: string;
};

export const DIAL_CODES: Record<string, string> = {
  TG: "+228", FR: "+33", BE: "+32", CA: "+1", US: "+1", GB: "+44",
  DE: "+49", CH: "+41", IT: "+39", ES: "+34", NL: "+31", CI: "+225",
  BJ: "+229", GH: "+233", NG: "+234", BF: "+226", SN: "+221", GA: "+241",
  CM: "+237", ZA: "+27", AE: "+971", MA: "+212", IN: "+91", AU: "+61",
  BR: "+55", CN: "+86", JP: "+81", KR: "+82", PT: "+351", IE: "+353",
  SE: "+46", NO: "+47", DK: "+45", FI: "+358", LU: "+352", AT: "+43",
  RU: "+7", TR: "+90", SA: "+966", QA: "+974", KW: "+965", EG: "+20",
  KE: "+254", UG: "+256", TZ: "+255", RW: "+250", ET: "+251", DZ: "+213",
  TN: "+216", LY: "+218", ML: "+223", NE: "+227", TD: "+235", CG: "+242",
  CD: "+243", GM: "+220", GN: "+224", SL: "+232", LR: "+231", MU: "+230",
  MX: "+52", AR: "+54", CL: "+56", CO: "+57", PE: "+51", NZ: "+64",
  SG: "+65", MY: "+60", TH: "+66", ID: "+62", PH: "+63", PK: "+92",
  BD: "+880", LK: "+94", NP: "+977", UA: "+380", PL: "+48", GR: "+30",
  IS: "+354", HR: "+385", CZ: "+420", RO: "+40", HU: "+36", IL: "+972",
  JO: "+962", LB: "+961", IR: "+98", IQ: "+964", BH: "+973", OM: "+968",
};
