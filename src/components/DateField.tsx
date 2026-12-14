import DateTimePicker from "@react-native-community/datetimepicker";
import { ReactNode, useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { fonts, light } from "../config/theme";
import { useT } from "../i18n";
import { useIsNarrow } from "./ui";

type Props = {
  label: string;
  value: string; // "AAAA-MM-JJ" or ""
  onChange: (iso: string) => void;
  error?: string;
  footer?: ReactNode;
  half?: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");
const toIso = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const display = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
};

export default function DateField(props: Props) {
  const narrow = useIsNarrow();
  const t = useT();
  const [open, setOpen] = useState(false);
  const [temp, setTemp] = useState<Date>(new Date(2000, 0, 1));
  const today = new Date();
  const oldest = new Date(1900, 0, 1);

  function openPicker() {
    setTemp(props.value ? fromIso(props.value) : new Date(2000, 0, 1));
    setOpen(true);
  }

  return (
    <View style={props.half && !narrow ? s.half : s.full}>
      <Text style={s.label}>{props.label}</Text>

      <Pressable
        style={[s.box, !!props.error && s.boxError]}
        onPress={openPicker}
      >
        <Text style={[s.value, !props.value && s.placeholder]}>
          {props.value ? display(props.value) : t("date.placeholder")}
        </Text>
        <Text style={s.icon}>📅</Text>
      </Pressable>

      {props.error ? <Text style={s.error}>{props.error}</Text> : null}
      {props.footer ? <View>{props.footer}</View> : null}

      {open && Platform.OS === "android" && (
        <DateTimePicker
          value={temp}
          mode="date"
          minimumDate={oldest}
          maximumDate={today}
          onChange={(event, date) => {
            setOpen(false);
            if (event.type === "set" && date) props.onChange(toIso(date));
          }}
        />
      )}

      {Platform.OS === "ios" && (
        <Modal
          transparent
          animationType="fade"
          visible={open}
          onRequestClose={() => setOpen(false)}
        >
          <Pressable style={s.overlay} onPress={() => setOpen(false)}>
            <Pressable style={s.sheet} onPress={() => {}}>
              <DateTimePicker
                value={temp}
                mode="date"
                display="spinner"
                themeVariant="light"
                minimumDate={oldest}
                maximumDate={today}
                onChange={(_, date) => date && setTemp(date)}
              />
              <Pressable
                style={s.ok}
                onPress={() => {
                  props.onChange(toIso(temp));
                  setOpen(false);
                }}
              >
                <Text style={s.okText}>OK</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      )}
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
  value: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 15,
    flexShrink: 1,
  },
  placeholder: { color: light.textMuted },
  icon: { fontSize: 14 },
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
  sheet: {
    backgroundColor: light.white,
    borderRadius: 16,
    padding: 16,
    width: "100%",
    maxWidth: 420,
    alignSelf: "center",
  },
  ok: {
    backgroundColor: light.gold,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 8,
  },
  okText: { fontFamily: fonts.sansBold, color: light.onGold, fontSize: 15 },
});
