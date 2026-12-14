import { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { fonts, light } from "../config/theme";
import { useIsNarrow } from "./ui";

type Props = {
  label: string;
  value: string; // "AAAA-MM-JJ" or ""
  onChange: (iso: string) => void;
  error?: string;
  footer?: ReactNode;
  half?: boolean;
};

function todayIso() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function DateField(props: Props) {
  const narrow = useIsNarrow();
  return (
    <View style={props.half && !narrow ? s.half : s.full}>
      <Text style={s.label}>{props.label}</Text>
      <input
        type="date"
        value={props.value}
        min="1900-01-01"
        max={todayIso()}
        onChange={(e) => props.onChange(e.target.value)}
        style={{
          width: "100%",
          boxSizing: "border-box",
          padding: "11px 14px",
          fontSize: 15,
          fontFamily: fonts.sans,
          color: light.text,
          backgroundColor: props.error ? light.errorBg : light.white,
          border: `1px solid ${props.error ? light.error : light.border}`,
          borderRadius: 10,
          outline: "none",
        }}
      />
      {props.error ? <Text style={s.error}>{props.error}</Text> : null}
      {props.footer ? <View>{props.footer}</View> : null}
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
  error: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 12,
    marginTop: 4,
  },
});
