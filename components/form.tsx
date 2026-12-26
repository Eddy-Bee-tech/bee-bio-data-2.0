import { Pressable, Text, TextInput, View } from "react-native";

import { Brand } from "@/constants/palette";
import { Chip } from "@/components/ui/kit";

export function FieldLabel({ label, hint }: { label: string; hint?: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontWeight: "800", color: Brand.navy, fontSize: 14 }}>{label}</Text>
      {hint ? <Text style={{ fontSize: 11, color: Brand.slate }}>{hint}</Text> : null}
    </View>
  );
}

export const inputStyle = {
  borderWidth: 1,
  borderColor: "#EADFBF",
  borderRadius: 14,
  paddingHorizontal: 14,
  paddingVertical: 11,
  fontSize: 15,
  backgroundColor: "white",
  color: Brand.navy,
} as const;

export function TextField({
  label,
  hint,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
  autoCapitalize = "sentences",
}: {
  label: string;
  hint?: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: "default" | "numeric" | "url";
  autoCapitalize?: "none" | "sentences" | "words";
}) {
  return (
    <View style={{ gap: 6 }}>
      <FieldLabel label={label} hint={hint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9AA1AE"
        multiline={multiline}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        style={[inputStyle, multiline ? { minHeight: 90, textAlignVertical: "top" } : null]}
      />
    </View>
  );
}

export function ChipGroup({
  label,
  hint,
  options,
  selected,
  onToggle,
  multiple,
}: {
  label: string;
  hint?: string;
  options: readonly string[];
  selected: string[];
  onToggle: (value: string) => void;
  multiple?: boolean;
}) {
  return (
    <View style={{ gap: 8 }}>
      <FieldLabel label={label} hint={hint} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {options.map((o) => (
          <Chip
            key={o}
            label={o}
            selected={selected.includes(o)}
            onPress={() => onToggle(o)}
          />
        ))}
        {!multiple && selected.length === 1 ? null : null}
      </View>
    </View>
  );
}

export function Stepper({ value, onChange, min = 0 }: { value: number; onChange: (n: number) => void; min?: number }) {
  const btn = (label: string, delta: number) => (
    <Pressable
      onPress={() => onChange(Math.max(min, value + delta))}
      style={({ pressed }) => ({
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: pressed ? Brand.honey : Brand.honeySoft,
        alignItems: "center",
        justifyContent: "center",
      })}
    >
      <Text style={{ fontSize: 22, fontWeight: "800", color: Brand.navy }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
      {btn("−", -1)}
      <TextInput
        value={String(value)}
        onChangeText={(t) => {
          const n = parseInt(t.replace(/[^0-9]/g, ""), 10);
          onChange(Number.isFinite(n) ? n : 0);
        }}
        keyboardType="numeric"
        style={[inputStyle, { width: 84, textAlign: "center", fontSize: 18, fontWeight: "800" }]}
      />
      {btn("+", 1)}
    </View>
  );
}
