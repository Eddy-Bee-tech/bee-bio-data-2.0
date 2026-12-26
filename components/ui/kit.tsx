import { Text, View, type ViewProps } from "react-native";

import { Brand } from "@/constants/palette";
import { STATUS_LABELS, type SampleStatus } from "@/shared/domain";

export function SectionCard({ children, accent = Brand.honey, ...props }: ViewProps & { accent?: string }) {
  return (
    <View
      {...props}
      style={[
        {
          backgroundColor: "white",
          borderRadius: 20,
          borderWidth: 1,
          borderColor: "#F0E3C2",
          borderLeftWidth: 6,
          borderLeftColor: accent,
          padding: 16,
          gap: 10,
          shadowColor: "#14213D",
          shadowOpacity: 0.05,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
        },
        props.style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontSize: 17, fontWeight: "800", color: Brand.navy }}>{title}</Text>
      {hint ? <Text style={{ fontSize: 12, color: Brand.slate }}>{hint}</Text> : null}
    </View>
  );
}

export function StatTile({ value, label, color = Brand.navy, soft = Brand.cream }: { value: number | string; label: string; color?: string; soft?: string }) {
  return (
    <View
      style={{
        flex: 1,
        minWidth: 72,
        backgroundColor: soft,
        borderRadius: 16,
        paddingVertical: 10,
        paddingHorizontal: 8,
        alignItems: "center",
        gap: 2,
      }}
    >
      <Text style={{ fontSize: 24, fontWeight: "900", color }}>{value}</Text>
      <Text style={{ fontSize: 11, color: Brand.navy, opacity: 0.75, textAlign: "center" }}>{label}</Text>
    </View>
  );
}

const STATUS_STYLE: Record<SampleStatus, { bg: string; fg: string }> = {
  local: { bg: "#EEF0F4", fg: Brand.slate },
  pending: { bg: Brand.honeySoft, fg: "#8A5B00" },
  approved: { bg: Brand.leafSoft, fg: "#2F7A2E" },
  rejected: { bg: Brand.berrySoft, fg: Brand.berry },
};

export function StatusBadge({ status }: { status: SampleStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <View style={{ backgroundColor: s.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" }}>
      <Text style={{ color: s.fg, fontSize: 11, fontWeight: "700" }}>{STATUS_LABELS[status]}</Text>
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const { Pressable } = require("react-native") as typeof import("react-native");
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: selected ? Brand.honeyDeep : "#EADFBF",
        backgroundColor: selected ? Brand.honey : "white",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ fontSize: 13, fontWeight: "600", color: Brand.navy }}>{label}</Text>
    </Pressable>
  );
}

export function Pill({ icon, label, tone = "neutral" }: { icon?: React.ReactNode; label: string; tone?: "neutral" | "ok" | "bad" | "info" }) {
  const tones = {
    neutral: { bg: "#F3F4F6", fg: Brand.navy },
    ok: { bg: Brand.leafSoft, fg: "#2F7A2E" },
    bad: { bg: Brand.berrySoft, fg: Brand.berry },
    info: { bg: Brand.lavenderSoft, fg: "#5B44D6" },
  }[tone];
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: tones.bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
      {icon}
      <Text style={{ fontSize: 12, fontWeight: "600", color: tones.fg }}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, color = Brand.honey }: { value: number; color?: string }) {
  return (
    <View style={{ height: 8, borderRadius: 999, backgroundColor: "#F1EBDD", overflow: "hidden" }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height: "100%", backgroundColor: color, borderRadius: 999 }} />
    </View>
  );
}
