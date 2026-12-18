import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { apiRequest, asApiError } from "../api/client";
import { uploadMemberPhoto } from "../api/photos";
import DateField from "../components/DateField";
import SelectField from "../components/SelectField";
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
} from "../components/ui";
import { countryOptions } from "../config/countries";
import {
  ageFrom,
  CHILDREN_KEYS,
  DIAL_CODES,
  EDUCATION_KEYS,
  GENDER_KEYS,
  LANGUAGE_KEYS,
  LOOKING_KEYS,
  MARITAL_KEYS,
  normalizeEducationLevel,
  normalizeLanguages,
  opts,
  RELIGION_KEYS,
  type ProfilePayloadData,
} from "../config/profileOptions";
import { MIN_AGE } from "../config/rules";
import { fonts, light } from "../config/theme";
import { useLocale, useT } from "../i18n";
import { compressImage } from "../utils/compressImage";

type ApplicationResponse = {
  data: {
    status: string;
    profile: ProfilePayloadData | null;
    photos?: { slot: number; url: string }[];
  };
};

type PhotoSlots = Record<number, { uri: string | null; busy: boolean }>;
const PHOTO_SLOTS = [1, 2, 3, 4, 5];

type MeResponse = {
  data: {
    email?: string | null;
    address?: string | null;
  };
};

export default function EditProfile() {
  const router = useRouter();
  const t = useT();
  const locale = useLocale();

  const GENDERS = opts(GENDER_KEYS, t);
  const COUNTRIES = countryOptions(locale);
  const MARITAL = opts(MARITAL_KEYS, t);
  const LOOKING = opts(LOOKING_KEYS, t);
  const CHILDREN = opts(CHILDREN_KEYS, t);
  const BASE_EDUCATION = opts(EDUCATION_KEYS, t);
  const RELIGIONS = opts(RELIGION_KEYS, t);
  const LANGUAGES = opts(LANGUAGE_KEYS, t);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasProfile, setHasProfile] = useState(false);
  const [accountEmail, setAccountEmail] = useState("");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [photoSavedMsg, setPhotoSavedMsg] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<PhotoSlots>({
    1: { uri: null, busy: false },
    2: { uri: null, busy: false },
    3: { uri: null, busy: false },
    4: { uri: null, busy: false },
    5: { uri: null, busy: false },
  });
  const { width } = useWindowDimensions();
  const twoCols = width < 480;

  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<"male" | "female" | null>(null);
  const [country, setCountry] = useState("TG");
  const [city, setCity] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("+228");
  const [profession, setProfession] = useState("");
  const [marital, setMarital] = useState<"single" | "divorced" | "widowed" | null>(null);
  const [looking, setLooking] = useState<"marriage" | "serious_relationship" | null>(null);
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

  useEffect(() => {
    Promise.all([
      apiRequest<ApplicationResponse>("GET", "/application"),
      apiRequest<MeResponse>("GET", "/auth/me").catch(() => null),
      apiRequest<{ data: { tiktok_verification_enabled?: boolean } }>(
        "GET",
        "/config",
      ).catch(() => null),
    ])
      .then(([res, me, cfg]) => {
        if (cfg?.data?.tiktok_verification_enabled) {
          setTiktokVerifyEnabled(true);
        }
        if (me?.data?.email) setAccountEmail(me.data.email);
        const p = res.data.profile;
        if (p) {
          setHasProfile(true);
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
          if (p.education_level) setEducation(normalizeEducationLevel(p.education_level));
          if (p.religion) setReligion(p.religion);
          if (Array.isArray(p.languages)) setLanguages(normalizeLanguages(p.languages));
          if (p.bio) setBio(p.bio);
          if (p.tiktok_username) setTiktok(p.tiktok_username);
        } else if (me?.data?.address) {
          setAddress(me.data.address);
        }
        const loadedPhotos: PhotoSlots = {
          1: { uri: null, busy: false },
          2: { uri: null, busy: false },
          3: { uri: null, busy: false },
          4: { uri: null, busy: false },
          5: { uri: null, busy: false },
        };
        for (const ph of res.data.photos ?? []) {
          if (loadedPhotos[ph.slot]) {
            loadedPhotos[ph.slot] = { uri: ph.url, busy: false };
          }
        }
        setPhotos(loadedPhotos);
      })
      .catch(() => setFormError(t("status.loadError")))
      .finally(() => setLoading(false));
  }, [t]);

  function validate() {
    const e: Record<string, string> = {};
    const req = t("common.required");

    if (!fullName.trim()) e.full_name = req;
    if (!hasProfile) {
      if (!dob) e.date_of_birth = req;
      else {
        const age = ageFrom(dob);
        if (age < 0 || age > 100) e.date_of_birth = t("app.err.invalidDate");
        else if (gender && age < MIN_AGE[gender]) {
          e.date_of_birth =
            gender === "female"
              ? t("app.err.tooYoungWomen").replace("{n}", String(MIN_AGE.female))
              : t("app.err.tooYoungMen").replace("{n}", String(MIN_AGE.male));
        }
      }
      if (!gender) e.gender = req;
    }

    if (!city.trim()) e.city = req;
    if (address.trim().length < 3) e.address = t("app.err.addressMin");
    if (!/^\+[1-9]\d{6,14}$/.test(phone.trim())) e.phone = t("app.f.phoneHint");
    if (!profession.trim()) e.profession = req;
    if (!marital) e.marital_status = req;
    if (!looking) e.looking_for = req;

    const min = Number(ageMin);
    const max = Number(ageMax);
    if (!ageMin || !Number.isInteger(min) || min < 18) e.preferred_age_min = t("app.err.min18");
    if (!ageMax || !Number.isInteger(max) || max > 99 || max < min) {
      e.preferred_age_max = t("app.err.maxAge");
    }

    if (!children) e.has_children = req;
    if (!education) e.education_level = req;
    if (!religion) e.religion = req;
    if (languages.length === 0) e.languages = t("app.err.languages");
    if (bio.trim().length < 30) e.bio = t("app.err.bioMin");

    const tt = tiktok.replace(/^@/, "").trim();
    if (!/^[A-Za-z0-9_.]{2,50}$/.test(tt)) e.tiktok_username = t("app.err.tiktok");

    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function clearError(key: string) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function toggleLanguage(code: string) {
    setLanguages((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
    clearError("languages");
  }

  async function pickPhoto(slot: number) {
    setPhotoSavedMsg(null);
    setPhotoError(null);
    try {
      if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setPhotoError(t("photos.permDenied"));
          return;
        }
      }

      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 1,
      });
      if (res.canceled || !res.assets?.length) return;

      const asset = res.assets[0];
      setPhotos((prev) => ({ ...prev, [slot]: { ...prev[slot], busy: true } }));
      const out = await compressImage(asset.uri, asset.width ?? 0, asset.height ?? 0);
      if (Math.min(out.width, out.height) < 600) {
        setPhotos((prev) => ({ ...prev, [slot]: { ...prev[slot], busy: false } }));
        setPhotoError(t("photos.tooSmall"));
        return;
      }

      const uploaded = await uploadMemberPhoto(slot, out.uri);
      setPhotos((prev) => ({
        ...prev,
        [slot]: { uri: uploaded.data.url || out.uri, busy: false },
      }));
      setPhotoSavedMsg(t("editProfile.photoSaved"));
    } catch (e) {
      setPhotos((prev) => ({ ...prev, [slot]: { ...prev[slot], busy: false } }));
      setPhotoError(e instanceof Error ? e.message : t("photos.fail"));
    }
  }

  async function onSave() {
    setSavedMsg(null);
    setFormError(null);
    if (!validate()) return;

    const payload: Record<string, unknown> = {
      full_name: fullName.trim(),
      country_of_residence: country,
      city: city.trim(),
      address: address.trim(),
      phone: phone.trim(),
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
      tiktok_username: tiktok.trim(),
    };

    if (!hasProfile) {
      payload.date_of_birth = dob;
      payload.gender = gender;
      payload.nationality = "TG";
    }

    setSaving(true);
    try {
      await apiRequest("PUT", "/me/profile", payload);
      setHasProfile(true);
      setSavedMsg(t("editProfile.saved"));
    } catch (err) {
      const api = asApiError(err);
      if (api.status === 422 && api.errors) {
        const next: Record<string, string> = {};
        for (const [k, msgs] of Object.entries(api.errors)) {
          if (msgs?.[0]) next[k] = msgs[0];
        }
        setErrors(next);
      } else {
        setFormError(api.message);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen tab="settings">
      <Pressable
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/settings"))}
        accessibilityRole="button"
      >
        <Text style={styles.back}>{t("language.back")}</Text>
      </Pressable>

      <PageTitle subtitle={t("editProfile.sub")}>{t("editProfile.title")}</PageTitle>

      <Card>
        {loading ? (
          <Text style={styles.muted}>{t("common.loading")}</Text>
        ) : (
          <View>
            {savedMsg ? (
              <View style={styles.successBox}>
                <Text style={styles.successText}>{savedMsg}</Text>
              </View>
            ) : null}

            {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

            <Grid>
              {accountEmail ? (
                <FixedField
                  label={t("login.email")}
                  value={accountEmail}
                />
              ) : null}
              <Field
                label={t("app.f.fullName")}
                value={fullName}
                onChangeText={setFullName}
                error={errors.full_name}
              />

              {hasProfile ? (
                <View>
                  <Row>
                    <FixedField
                      half
                      label={t("app.f.dob")}
                      value={dob ? dob.split("-").reverse().join("/") : "-"}
                    />
                    <FixedField
                      half
                      label={t("app.f.gender")}
                      value={gender ? t(`gender.${gender}`) : "-"}
                    />
                  </Row>
                  <Text style={styles.note}>{t("editProfile.identityNote")}</Text>
                </View>
              ) : (
                <Row>
                  <DateField
                    half
                    label={t("app.f.dob")}
                    value={dob}
                    onChange={setDob}
                    error={errors.date_of_birth}
                  />
                  <SelectField
                    half
                    label={t("app.f.gender")}
                    options={GENDERS}
                    value={gender}
                    onChange={setGender}
                    error={errors.gender}
                  />
                </Row>
              )}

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
                    if (dial && (!phone.trim() || phone.trim() === DIAL_CODES[country])) {
                      setPhone(dial);
                    }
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
                  setErrors((prev) => {
                    if (!prev.tiktok_username) return prev;
                    const next = { ...prev };
                    delete next.tiktok_username;
                    return next;
                  });
                }}
                error={errors.tiktok_username}
                verificationEnabled={tiktokVerifyEnabled}
                onVerifiedHandle={setTiktokVerifiedHandle}
                onError={(msg) =>
                  setErrors((prev) => {
                    if (msg) return { ...prev, tiktok_username: msg };
                    const next = { ...prev };
                    delete next.tiktok_username;
                    return next;
                  })
                }
              />
            </Grid>

            <ButtonRow>
              <PrimaryButton
                title={saving ? t("editProfile.saving") : t("editProfile.save")}
                disabled={saving || (tiktokVerifyEnabled && !tiktokVerified)}
                onPress={onSave}
              />
            </ButtonRow>
          </View>
        )}
      </Card>

      {!loading && (
        <Card>
          <Text style={styles.sectionTitle}>{t("editProfile.photosTitle")}</Text>
          <Text style={styles.sectionSub}>{t("editProfile.photosSub")}</Text>

          {photoSavedMsg ? (
            <View style={styles.successBox}>
              <Text style={styles.successText}>{photoSavedMsg}</Text>
            </View>
          ) : null}

          {photoError ? <Text style={styles.errorText}>{photoError}</Text> : null}

          <View style={styles.photoGrid}>
            {PHOTO_SLOTS.map((slot) => {
              const s = photos[slot];
              return (
                <Pressable
                  key={slot}
                  accessibilityRole="button"
                  style={[styles.photoSlot, twoCols && styles.photoSlotTwoCols]}
                  onPress={() => !s.busy && pickPhoto(slot)}
                >
                  {s.uri ? (
                    <>
                      <Image source={{ uri: s.uri }} style={styles.photoImg} />
                      <View style={styles.changePill}>
                        <Text style={styles.changePillText}>
                          {t("editProfile.changePhoto")}
                        </Text>
                      </View>
                    </>
                  ) : (
                    <View style={styles.photoEmpty}>
                      <Text style={styles.photoPlus}>+</Text>
                      <Text style={styles.photoAdd}>{t("photos.add")}</Text>
                    </View>
                  )}

                  {s.busy && (
                    <View style={styles.photoOverlay}>
                      <ActivityIndicator color={light.white} />
                    </View>
                  )}

                  <View style={styles.slotPill}>
                    <Text style={styles.slotPillText}>{slot}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
  muted: { fontFamily: fonts.sans, color: light.textMuted, fontSize: 14 },
  note: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 12,
    marginTop: 6,
  },
  successBox: {
    backgroundColor: "#EBF7EE",
    borderWidth: 1,
    borderColor: "#3B8B57",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  successText: {
    fontFamily: fonts.sansSemiBold,
    color: "#1F6337",
    fontSize: 13,
  },
  errorText: {
    fontFamily: fonts.sansSemiBold,
    color: light.error,
    fontSize: 13,
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 19,
    color: light.text,
    marginBottom: 4,
  },
  sectionSub: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 13,
    marginBottom: 14,
  },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  photoSlot: {
    width: "31%",
    aspectRatio: 3 / 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: light.gold,
    backgroundColor: "#FAF6EF",
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  photoSlotTwoCols: {
    width: "48%",
  },
  photoImg: { width: "100%", height: "100%" },
  photoEmpty: { alignItems: "center", justifyContent: "center" },
  photoPlus: { fontSize: 24, color: light.goldDark, lineHeight: 28 },
  photoAdd: { fontFamily: fonts.sans, fontSize: 12, color: light.textMuted },
  changePill: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: "rgba(18, 9, 13, 0.85)",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  changePillText: {
    fontFamily: fonts.sansSemiBold,
    color: light.white,
    fontSize: 10,
  },
  slotPill: {
    position: "absolute",
    bottom: 6,
    left: 6,
    backgroundColor: "rgba(18, 9, 13, 0.8)",
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  slotPillText: {
    fontFamily: fonts.sansSemiBold,
    color: light.white,
    fontSize: 10,
  },
  photoOverlay: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0, 0, 0, 0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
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
});
