import { useMemo, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { fonts, light } from "../config/theme";
import { useIsNarrow } from "./ui";
import type { Option } from "./ui";

// Use flag images instead of emoji: Windows browsers often render flag emoji
// as two-letter country codes or monochrome symbols.
function CountryFlag({ code }: { code: string }) {
  const normalized = code.toLowerCase();
  return (
    <Image
      source={{ uri: `https://flagcdn.com/w40/${normalized}.png` }}
      style={s.flag}
      resizeMode="cover"
      accessibilityLabel={`${code.toUpperCase()} flag`}
    />
  );
}

// Accents and capitals are ignored ("cote" finds "Côte d’Ivoire")
function plain(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export default function SelectField<T extends string>(props: {
  label: string;
  options: Option<T>[];
  value: T | null;
  onChange: (v: T) => void;
  placeholder?: string;
  error?: string;
  half?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  showCountryFlags?: boolean;
}) {
  const narrow = useIsNarrow();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = props.options.find((o) => o.value === props.value);

  const shown = useMemo(() => {
    const q = plain(query.trim());
    if (!props.searchable || !q) return props.options;
    return props.options.filter((o) => plain(o.label).includes(q));
  }, [props.options, props.searchable, query]);

  function close() {
    setOpen(false);
    setQuery("");
  }

  return (
    <View style={props.half && !narrow ? s.half : s.full}>
      <Text style={s.label}>{props.label}</Text>

      <Pressable
        style={[s.box, !!props.error && s.boxError]}
        onPress={() => setOpen(true)}
      >
        {selected ? (
          <View style={s.selectedValue}>
            {props.showCountryFlags ? <CountryFlag code={selected.value} /> : null}
            <Text style={s.value} numberOfLines={1}>{selected.label}</Text>
          </View>
        ) : (
          <Text style={s.value} numberOfLines={1}>{props.placeholder ?? "Choisir…"}</Text>
        )}
        <Text style={s.chevron}>▾</Text>
      </Pressable>

      {props.error ? <Text style={s.error}>{props.error}</Text> : null}

      <Modal
        transparent
        animationType="fade"
        visible={open}
        onRequestClose={close}
      >
        <Pressable
          style={[s.overlay, props.searchable && s.overlayTop]}
          onPress={close}
        >
          <Pressable style={s.sheet} onPress={() => {}}>
            <Text style={s.sheetTitle}>{props.label}</Text>

            {props.searchable && (
              <TextInput
                style={s.search}
                value={query}
                onChangeText={setQuery}
                placeholder={props.searchPlaceholder ?? "Rechercher…"}
                placeholderTextColor={light.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
              />
            )}

            <ScrollView style={s.list} keyboardShouldPersistTaps="handled">
              {shown.length === 0 && (
                <Text style={s.empty}>
                  {props.emptyText ?? "Aucun résultat."}
                </Text>
              )}
              {shown.map((o) => {
                const on = o.value === props.value;
                return (
                  <Pressable
                    key={o.value}
                    style={[s.option, on && s.optionOn]}
                    onPress={() => {
                      props.onChange(o.value);
                      close();
                    }}
                  >
                    <View style={s.optionContent}>
                      {props.showCountryFlags ? <CountryFlag code={o.value} /> : null}
                      <Text style={[s.optionText, on && s.optionTextOn]}>{o.label}</Text>
                    </View>
                    {on && <Text style={s.check}>✓</Text>}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  full: { width: "100%" },
  half: { flex: 1, minWidth: 0 },
  label: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 13,
    marginBottom: 6,
  },
  box: {
    backgroundColor: light.white,
    borderWidth: 1,
    borderColor: light.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  boxError: { borderColor: light.error, backgroundColor: light.errorBg },
  selectedValue: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 9 },
  flag: { width: 25, height: 18, borderRadius: 3, backgroundColor: "#F1F1F1" },
  value: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 15,
    flexShrink: 1,
  },
  chevron: { color: light.text, fontSize: 14 },
  error: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 12,
    marginTop: 4,
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 24,
  },
  overlayTop: { justifyContent: "flex-start", paddingTop: 60 },
  sheet: {
    backgroundColor: light.white,
    borderRadius: 16,
    padding: 16,
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  sheetTitle: {
    fontFamily: fonts.sansBold,
    color: light.text,
    fontSize: 15,
    marginBottom: 8,
  },
  search: {
    fontFamily: fonts.sans,
    backgroundColor: light.white,
    borderWidth: 1,
    borderColor: light.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: light.text,
    fontSize: 15,
    marginBottom: 8,
  },
  list: { maxHeight: 340 },
  empty: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 16,
  },
  option: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  optionOn: { backgroundColor: light.goldSoft },
  optionContent: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  optionText: { fontFamily: fonts.sans, color: light.text, fontSize: 15 },
  optionTextOn: { fontFamily: fonts.sansBold },
  check: { color: light.goldDark, fontWeight: "800" },
});
