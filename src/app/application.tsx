import { Link, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, Image, StyleSheet, Text, View } from "react-native";
import { apiRequest, asApiError } from "../api/client";
import DateField from "../components/DateField";
import PhotoStep from "../components/PhotoStep";
import SelectField from "../components/SelectField";
import TikTokButton from "../components/TikTokButton";
import TikTokField from "../components/TikTokField";
import {
  ButtonRow,
  Card,
  Field,
  FixedField,
  Grid,
  PageTitle,
  PrimaryButton,
  Row,
  Screen,
  SecondaryButton,
  Stepper,
  useIsNarrow,
} from "../components/ui";
import {
  ageFrom,
  CHILDREN_KEYS,
  DIAL_CODES,
  EDUCATION_KEYS,
  GENDER_KEYS,
  labelOf,
  LANGUAGE_KEYS,
  languagesLabel,
  LOOKING_KEYS,
  MARITAL_KEYS,
  optionLabelWithFallback,
  opts,
  RELIGION_KEYS,
  type ProfilePayloadData,
} from "../config/profileOptions";
import { MIN_AGE } from "../config/rules";
import { countryOptions } from "../config/countries";
import { fonts, light } from "../config/theme";
import { useLocale, useT } from "../i18n";

type SubmitResponse = { data: { status: string; submitted_at: string } };
type MeAddressResponse = { data: { address?: string | null } };
type ApplicationResponse = {
  data: {
    status: string;
    profile: ProfilePayloadData | null;
    photos?: { slot: number; url: string }[];
  };
};

// Two boxes under the date field: the one of the selected gender is highlighted
function AgeRules(props: { gender: "male" | "female" | null }) {
  const t = useT();
  const male = props.gender === "male";
  const female = props.gender === "female";
  return (
    <View style={styles.rules}>
      <View style={[styles.rule, male && styles.ruleOn]}>
        <Text style={[styles.ruleText, male && styles.ruleTextOn]}>
          {t("app.ageRule.men").replace("{n}", String(MIN_AGE.male))}
        </Text>
      </View>
      <View style={[styles.rule, female && styles.ruleOn]}>
        <Text style={[styles.ruleText, female && styles.ruleTextOn]}>
          {t("app.ageRule.women").replace("{n}", String(MIN_AGE.female))}
        </Text>
      </View>
    </View>
  );
}

export default function Application() {
  const router = useRouter();
  const t = useT();
  const locale = useLocale();
  const narrow = useIsNarrow();
  const [step, setStep] = useState(1);

  const GENDERS = opts(GENDER_KEYS, t);
  const COUNTRIES = countryOptions(locale);
  const MARITAL = opts(MARITAL_KEYS, t);
  const LOOKING = opts(LOOKING_KEYS, t);
  const CHILDREN = opts(CHILDREN_KEYS, t);
  const BASE_EDUCATION = opts(EDUCATION_KEYS, t);
  const RELIGIONS = opts(RELIGION_KEYS, t);
  const LANGUAGES = opts(LANGUAGE_KEYS, t);

  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState(""); // "AAAA-MM-JJ"
  const [gender, setGender] = useState<"male" | "female" | null>(null);
  const [country, setCountry] = useState("TG");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("+228");
  const [profession, setProfession] = useState("");
  const [marital, setMarital] = useState<
    "single" | "divorced" | "widowed" | null
  >(null);
  const [looking, setLooking] = useState<
    "marriage" | "serious_relationship" | null
  >(null);
  const [ageMin, setAgeMin] = useState("");
  const [ageMax, setAgeMax] = useState("");
  const [children, setChildren] = useState<"yes" | "no" | null>(null);
  const [education, setEducation] = useState<string | null>(null);
  const [religion, setReligion] = useState<string | null>(null);
  const [languages, setLanguages] = useState<string[]>([]);
  const [bio, setBio] = useState("");
  const [tiktok, setTiktok] = useState("");

  const EDUCATION =
    education && !BASE_EDUCATION.some((o) => o.value === education)
      ? [...BASE_EDUCATION, { value: education, label: education }]
      : BASE_EDUCATION;
  const [tiktokVerifyEnabled, setTiktokVerifyEnabled] = useState(false);
  const [tiktokVerifiedHandle, setTiktokVerifiedHandle] = useState("");
  const normalizedTiktok = tiktok.trim().replace(/^@/, "").toLowerCase();
  const tiktokVerified =
    !tiktokVerifyEnabled ||
    (normalizedTiktok !== "" && tiktokVerifiedHandle === normalizedTiktok);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [photos, setPhotos] = useState<string[]>([]);
  const [initialPhotos, setInitialPhotos] = useState<{ slot: number; url: string }[]>([]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Pre-fill saved draft profile & photos from the shared backend DB
  useEffect(() => {
    Promise.all([
      apiRequest<ApplicationResponse>("GET", "/application"),
      apiRequest<MeAddressResponse>("GET", "/auth/me").catch(() => null),
      apiRequest<{ data: { tiktok_verification_enabled?: boolean } }>(
        "GET",
        "/config",
      ).catch(() => null),
    ])
      .then(([res, me, cfg]) => {
        if (cfg?.data?.tiktok_verification_enabled) {
          setTiktokVerifyEnabled(true);
        }
        const p = res.data.profile;
        if (p) {
          if (p.full_name) setFullName(p.full_name);
          if (p.date_of_birth) setDob(p.date_of_birth);
          if (p.gender) setGender(p.gender);
          if (p.country_of_residence) setCountry(p.country_of_residence);
          if (p.city) setCity(p.city);
          if (p.address) setAddress(p.address);
          else if (me?.data?.address) setAddress(me.data.address);
          if (p.phone) setPhone(p.phone);
          if (p.profession) setProfession(p.profession);
          if (p.marital_status) setMarital(p.marital_status);
          if (p.looking_for) setLooking(p.looking_for);
          if (p.preferred_age_min) setAgeMin(String(p.preferred_age_min));
          if (p.preferred_age_max) setAgeMax(String(p.preferred_age_max));
          setChildren(
            p.has_children === true ? "yes" : p.has_children === false ? "no" : null,
          );
          if (p.education_level) setEducation(p.education_level);
          if (p.religion) setReligion(p.religion);
          if (Array.isArray(p.languages)) setLanguages(p.languages);
          if (p.bio) setBio(p.bio);
          if (p.tiktok_username) setTiktok(p.tiktok_username);
        } else if (me?.data?.address) {
          setAddress(me.data.address);
        }
        if (res.data.photos?.length) {
          setInitialPhotos(res.data.photos);
          setPhotos(res.data.photos.map((ph) => ph.url));
        }
      })
      .catch(() => {});
  }, []);

  function tooYoungMessage(g: "male" | "female") {
    return g === "female"
      ? t("app.err.tooYoungWomen").replace("{n}", String(MIN_AGE.female))
      : t("app.err.tooYoungMen").replace("{n}", String(MIN_AGE.male));
  }

  function clearError(key: string) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  // Live date check (invalid date, or too young for the selected gender)
  const age = dob ? ageFrom(dob) : null;
  const badDate = age !== null && (age < 0 || age > 100);
  const tooYoung =
    age !== null && !badDate && !!gender && age < MIN_AGE[gender];
  const dobError =
    errors.date_of_birth ??
    (badDate
      ? t("app.err.invalidDate")
      : tooYoung && gender
        ? tooYoungMessage(gender)
        : undefined);

  function validate() {
    const e: Record<string, string> = {};
    const req = t("common.required");

    if (!fullName.trim()) e.full_name = req;

    if (!dob) e.date_of_birth = req;
    else if (badDate) e.date_of_birth = t("app.err.invalidDate");
    else if (gender && age !== null && age < MIN_AGE[gender])
      e.date_of_birth = tooYoungMessage(gender);

    if (!gender) e.gender = req;
    if (!city.trim()) e.city = req;
    if (address.trim().length < 3) e.address = t("app.err.addressMin");
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) e.phone = t("app.f.phoneHint");
    if (!profession.trim()) e.profession = req;
    if (!marital) e.marital_status = req;
    if (!looking) e.looking_for = req;

    const min = Number(ageMin);
    const max = Number(ageMax);
    if (!ageMin || !Number.isInteger(min) || min < 18)
      e.preferred_age_min = t("app.err.min18");
    if (!ageMax || !Number.isInteger(max) || max > 99 || max < min)
      e.preferred_age_max = t("app.err.maxAge");

    if (!children) e.has_children = req;
    if (!education) e.education_level = req;
    if (!religion) e.religion = req;
    if (languages.length === 0) e.languages = t("app.err.languages");
    if (bio.trim().length < 30) e.bio = t("app.err.bioMin");

    const tt = tiktok.replace(/^@/, "");
    if (!/^[A-Za-z0-9_.]{2,50}$/.test(tt))
      e.tiktok_username = t("app.err.tiktok");

    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function toggleLanguage(code: string) {
    setLanguages((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
    clearError("languages");
  }

  async function onContinue() {
    if (!validate()) return;
    const payload = {
      full_name: fullName.trim(),
      date_of_birth: dob,
      gender,
      nationality: "TG",
      country_of_residence: country,
      city: city.trim(),
      address: address.trim(),
      phone,
      profession: profession.trim(),
      marital_status: marital,
      looking_for: looking,
      preferred_age_min: Number(ageMin),
      preferred_age_max: Number(ageMax),
      has_children: children === "yes",
      education_level: education,
      religion,
      languages,
      bio: bio.trim(),
      tiktok_username: tiktok,
    };

    setSavingProfile(true);
    setSubmitError(null);
    try {
      await apiRequest("PUT", "/application/profile", payload);
      setStep(2);
    } catch (err) {
      const api = asApiError(err);
      if (api.status === 422 && api.errors) {
        const next: Record<string, string> = {};
        for (const [k, msgs] of Object.entries(api.errors)) {
          if (msgs?.[0]) next[k] = msgs[0];
        }
        setErrors(next);
      } else {
        setSubmitError(api.message);
      }
    } finally {
      setSavingProfile(false);
    }
  }

  async function onSubmit() {
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<SubmitResponse>(
        "POST",
        "/application/submit",
      );
      console.log("SUBMIT RESPONSE", JSON.stringify(res));
      router.replace("/status");
    } catch (e) {
      console.log("SUBMIT ERROR", e);
      setSubmitError(t("app.err.submit"));
    } finally {
      setSubmitting(false);
    }
  }

  const reviewRows: [string, string][] = [
    [t("app.f.fullName"), fullName.trim()],
    [t("app.f.dob"), dob ? dob.split("-").reverse().join("/") : ""],
    [t("app.f.gender"), labelOf(GENDERS, gender)],
    [t("app.f.nationality"), t("app.f.nationalityValue")],
    [
      t("app.review.residence"),
      `${city.trim()}, ${labelOf(COUNTRIES, country)}`,
    ],
    [t("app.f.address"), address.trim() || "-"],
    [t("app.f.phone"), phone],
    [t("app.f.profession"), profession.trim()],
    [t("app.review.situation"), labelOf(MARITAL, marital)],
    [t("app.f.looking"), labelOf(LOOKING, looking)],
    [t("app.review.prefAge"), `${ageMin} – ${ageMax} ${t("common.years")}`],
    [t("app.f.children"), labelOf(CHILDREN, children)],
    [t("app.f.education"), optionLabelWithFallback(EDUCATION, education)],
    [t("app.f.religion"), optionLabelWithFallback(RELIGIONS, religion)],
    [t("app.f.languages"), languagesLabel(LANGUAGES, languages)],
    [t("app.f.bio"), bio.trim() || "-"],
    ["TikTok", tiktok.startsWith("@") ? tiktok : `@${tiktok}`],
  ];

  return (
    <Screen>
      <Link href="/" replace style={styles.back}>
        {t("common.home")}
      </Link>

      <PageTitle>{t("app.title")}</PageTitle>

      <Stepper
        step={step}
        labels={[
          t("app.step.profile"),
          t("app.step.photos"),
          t("app.step.review"),
        ]}
        onStepPress={setStep}
      />

      <Card>
        {step === 1 && (
          <View>
            <Text style={styles.heading}>{t("app.profile.title")}</Text>
            <Text style={styles.sub}>{t("app.profile.sub")}</Text>

            <Grid>
              <Field
                label={t("app.f.fullName")}
                value={fullName}
                onChangeText={setFullName}
                error={errors.full_name}
              />

              <Row>
                <DateField
                  half
                  label={t("app.f.dob")}
                  value={dob}
                  onChange={(v) => {
                    setDob(v);
                    clearError("date_of_birth");
                  }}
                  error={dobError}
                  footer={<AgeRules gender={gender} />}
                />
                <SelectField
                  half
                  label={t("app.f.gender")}
                  options={GENDERS}
                  value={gender}
                  onChange={(v) => {
                    setGender(v);
                    clearError("gender");
                    clearError("date_of_birth");
                  }}
                  error={errors.gender}
                />
              </Row>

              <Row>
                <FixedField
                  half
                  label={t("app.f.nationality")}
                  value={t("app.f.nationalityValue")}
                />
                <SelectField
                  half
                  label={t("app.f.country")}
                  options={COUNTRIES}
                  value={country}
                  onChange={(v) => {
                    setCountry(v);
                    const dial = DIAL_CODES[v];
                    if (dial && (!phone.trim() || phone.trim() === DIAL_CODES[country])) setPhone(dial);
                  }}
                  searchable
                  showCountryFlags
                  searchPlaceholder={locale === "fr" ? "Rechercher un pays…" : "Search countries…"}
                />
              </Row>

              <Field
                label={t("app.f.address")}
                value={address}
                onChangeText={setAddress}
                placeholder={t("register.addressPlaceholder")}
                error={errors.address}
              />

              <Row>
                <Field
                  half
                  label={t("app.f.city")}
                  value={city}
                  onChangeText={setCity}
                  error={errors.city}
                />
                <Field
                  half
                  label={t("app.f.phone")}
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  placeholder="+22890123456"
                  hint={t("app.f.phoneHint")}
                  error={errors.phone}
                />
              </Row>

              <Row>
                <Field
                  half
                  label={t("app.f.profession")}
                  value={profession}
                  onChangeText={setProfession}
                  error={errors.profession}
                />
                <SelectField
                  half
                  label={t("app.f.marital")}
                  options={MARITAL}
                  value={marital}
                  onChange={setMarital}
                  error={errors.marital_status}
                />
              </Row>

              <Row>
                <SelectField
                  half
                  label={t("app.f.looking")}
                  options={LOOKING}
                  value={looking}
                  onChange={setLooking}
                  error={errors.looking_for}
                />
                <Field
                  half
                  label={t("app.f.ageMin")}
                  value={ageMin}
                  onChangeText={setAgeMin}
                  keyboardType="number-pad"
                  maxLength={2}
                  error={errors.preferred_age_min}
                />
              </Row>

              <Row>
                <Field
                  half
                  label={t("app.f.ageMax")}
                  value={ageMax}
                  onChangeText={setAgeMax}
                  keyboardType="number-pad"
                  maxLength={2}
                  error={errors.preferred_age_max}
                />
                <SelectField
                  half
                  label={t("app.f.children")}
                  options={CHILDREN}
                  value={children}
                  onChange={(v) => {
                    setChildren(v);
                    clearError("has_children");
                  }}
                  error={errors.has_children}
                />
              </Row>

              <Row>
                <SelectField
                  half
                  label={t("app.f.education")}
                  options={EDUCATION}
                  value={education}
                  onChange={(v) => {
                    setEducation(v);
                    clearError("education_level");
                  }}
                  error={errors.education_level}
                />
                <SelectField
                  half
                  label={t("app.f.religion")}
                  options={RELIGIONS}
                  value={religion}
                  onChange={(v) => {
                    setReligion(v);
                    clearError("religion");
                  }}
                  error={errors.religion}
                />
              </Row>

              <View>
                <Text style={styles.fieldLabel}>{t("app.f.languages")}</Text>
                <View style={styles.langRow}>
                  {LANGUAGES.map((o) => {
                    const active = languages.includes(o.value);
                    return (
                      <Pressable
                        key={o.value}
                        onPress={() => toggleLanguage(o.value)}
                        style={[styles.langPill, active && styles.langPillActive]}
                        accessibilityRole="button"
                      >
                        <Text
                          style={[
                            styles.langPillText,
                            active && styles.langPillTextActive,
                          ]}
                        >
                          {o.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {errors.languages ? (
                  <Text style={styles.langError}>{errors.languages}</Text>
                ) : null}
              </View>

              <Field
                label={t("app.f.bio")}
                value={bio}
                onChangeText={(val) => {
                  setBio(val);
                  clearError("bio");
                }}
                placeholder={t("app.f.bioPlaceholder")}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                maxLength={1000}
                style={styles.bioInput}
                hint={t("app.f.bioHint").replace("{n}", String(bio.trim().length))}
                error={errors.bio}
              />

              <TikTokField
                label={t("app.f.tiktok")}
                value={tiktok}
                onChangeText={(val) => {
                  setTiktok(val);
                  clearError("tiktok_username");
                }}
                error={errors.tiktok_username}
                hint={t("app.f.tiktokHint")}
                verificationEnabled={tiktokVerifyEnabled}
                onVerifiedHandle={setTiktokVerifiedHandle}
                onError={(msg) => {
                  if (msg) setErrors((prev) => ({ ...prev, tiktok_username: msg }));
                  else clearError("tiktok_username");
                }}
              />
              <TikTokButton variant="light" />
            </Grid>

            {Object.keys(errors).length > 0 && (
              <Text style={styles.summaryError}>{t("app.err.fix")}</Text>
            )}

            {submitError && step === 1 && (
              <Text style={styles.summaryError}>{submitError}</Text>
            )}

            <View style={styles.continueWrap}>
              <PrimaryButton
                title={savingProfile ? "..." : t("common.continue")}
                disabled={savingProfile || (tiktokVerifyEnabled && !tiktokVerified)}
                onPress={onContinue}
              />
            </View>
          </View>
        )}

        <View style={{ display: step === 2 ? "flex" : "none" }}>
          <PhotoStep
            key={initialPhotos.length > 0 ? "prefilled" : "fresh"}
            initialPhotos={initialPhotos}
            onBack={() => setStep(1)}
            onNext={(uris) => {
              setPhotos(uris);
              setStep(3);
            }}
          />
        </View>

        {step === 3 && (
          <View>
            <Text style={styles.heading}>{t("app.review.title")}</Text>

            <View style={styles.reviewBox}>
              {reviewRows.map(([k, v]) => (
                <View key={k} style={styles.reviewRow}>
                  <Text style={styles.reviewKey}>{k}</Text>
                  <Text style={styles.reviewVal}>{v}</Text>
                </View>
              ))}
            </View>

            <Text style={styles.photosLabel}>{t("app.review.photos")}</Text>
            <View style={styles.thumbs}>
              {photos.map((uri, i) => (
                <Image
                  key={i}
                  source={{ uri }}
                  style={[styles.thumb, narrow && styles.thumbNarrow]}
                />
              ))}
            </View>

            <Text style={styles.notice}>{t("app.review.notice")}</Text>

            {submitError && (
              <Text style={styles.summaryError}>{submitError}</Text>
            )}

            <ButtonRow>
              <SecondaryButton
                title={t("common.backBtn")}
                onPress={() => setStep(2)}
              />
              <PrimaryButton
                title={
                  submitting ? t("app.review.sending") : t("app.review.send")
                }
                disabled={submitting || (tiktokVerifyEnabled && !tiktokVerified)}
                onPress={onSubmit}
              />
            </ButtonRow>
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
  heading: { fontFamily: fonts.serif, fontSize: 22, color: light.text },
  sub: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 13,
    marginTop: 6,
    lineHeight: 19,
  },
  spacer: { flex: 1 },
  fieldLabel: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 13,
    marginBottom: 8,
  },
  langRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  langPill: {
    borderWidth: 1,
    borderColor: light.border,
    backgroundColor: light.white,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  langPillActive: {
    borderColor: light.gold,
    backgroundColor: light.gold,
  },
  langPillText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: light.text,
  },
  langPillTextActive: {
    fontFamily: fonts.sansSemiBold,
    color: "#12090D",
  },
  langError: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 12,
    marginTop: 6,
  },
  bioInput: {
    minHeight: 104,
    paddingTop: 12,
  },
  continueWrap: { alignItems: "flex-end", marginTop: 24 },
  summaryError: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 12,
    marginTop: 14,
  },

  rules: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  rule: {
    borderWidth: 1,
    borderColor: light.border,
    backgroundColor: light.background,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  ruleOn: { borderColor: light.gold, backgroundColor: light.goldSoft },
  ruleText: { fontFamily: fonts.sans, color: light.textMuted, fontSize: 11 },
  ruleTextOn: { fontFamily: fonts.sansBold, color: light.goldDark },

  reviewBox: {
    backgroundColor: light.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginTop: 14,
  },
  reviewRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingVertical: 8,
    gap: 8,
  },
  reviewKey: { fontFamily: fonts.sans, color: light.textMuted, fontSize: 13 },
  reviewVal: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 13,
    flexShrink: 1,
    textAlign: "right",
  },
  photosLabel: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 13,
    marginTop: 16,
  },
  thumbs: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  thumb: { width: "18%", aspectRatio: 3 / 4, borderRadius: 8 },
  thumbNarrow: { width: "31%" },
  notice: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 12,
    marginTop: 14,
    lineHeight: 18,
  },
});
