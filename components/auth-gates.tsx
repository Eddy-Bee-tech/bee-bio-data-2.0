import { Image } from "expo-image";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Brand } from "@/constants/palette";
import { startOAuthLogin } from "@/constants/oauth";
import { trpc } from "@/lib/trpc";
import { ROLE_LABELS, type UserRole } from "@/shared/domain";

export const BEE_ICON_URL = "/manus-storage/public/async-images/m96cc3pT5Dx7HtxTvipR62/image-2.webp";

function ActionButton({
  label,
  onPress,
  disabled,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "primary" | "ghost";
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => ({
        backgroundColor: variant === "primary" ? Brand.navy : "transparent",
        borderRadius: 16,
        paddingVertical: 15,
        alignItems: "center",
        opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        borderWidth: variant === "ghost" ? 1 : 0,
        borderColor: Brand.navy,
      })}
    >
      <Text style={{ color: variant === "primary" ? Brand.honey : Brand.navy, fontWeight: "800", fontSize: 16 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function LoginScreen() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const login = async () => {
    try {
      setBusy(true);
      setError(null);
      await startOAuthLogin();
    } catch (e) {
      setError(e instanceof Error ? e.message : "เปิดหน้าล็อกอินไม่สำเร็จ");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: Brand.navy }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 24, justifyContent: "space-between" }}>
        <View style={{ gap: 8, marginTop: 24 }}>
          <Text style={{ color: Brand.honey, fontSize: 13, fontWeight: "700", letterSpacing: 2 }}>
            THAI BIODIVERSITY FIELD WORKSPACE
          </Text>
          <Text style={{ color: "white", fontSize: 34, fontWeight: "900", lineHeight: 42 }}>
            BEE BIO-DATA 2.0
          </Text>
          <Text style={{ color: "#C9D2EA", fontSize: 15, lineHeight: 22 }}>
            เก็บ รวบรวม ตรวจสอบ วิเคราะห์ และใช้ประโยชน์ข้อมูลความหลากหลายทางชีวภาพของผึ้ง แมลงผสมเกสร และพืชอาหาร
          </Text>
        </View>

        <View style={{ alignItems: "center", marginVertical: 24 }}>
          <View
            style={{
              width: 220,
              height: 220,
              borderRadius: 110,
              backgroundColor: "#1D2D55",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Image source={BEE_ICON_URL} style={{ width: 170, height: 170 }} contentFit="contain" />
          </View>
        </View>

        <View style={{ gap: 12 }}>
          <ActionButton label="เข้าสู่ระบบ" onPress={login} disabled={busy} />
          {error ? <Text style={{ color: "#FCA5A5", textAlign: "center" }}>{error}</Text> : null}
          <Text style={{ color: "#8E9AB8", fontSize: 12, textAlign: "center" }}>
            ต้องเข้าสู่ระบบเพื่อบันทึกและซิงก์ข้อมูลกับโครงการ
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function ProfileSetup({ initialName }: { initialName?: string | null }) {
  const utils = trpc.useUtils();
  const [displayName, setDisplayName] = useState(initialName ?? "");
  const [organization, setOrganization] = useState("");
  const [role, setRole] = useState<UserRole>("field_user");
  const mutation = trpc.profile.upsert.useMutation({
    onSuccess: () => utils.profile.get.invalidate(),
  });

  const field = {
    borderWidth: 1,
    borderColor: "#EADFBF",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    backgroundColor: "white",
    color: Brand.navy,
  } as const;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#FFF9EE" }}>
        <ScrollView contentContainerStyle={{ padding: 24, gap: 18 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Image source={BEE_ICON_URL} style={{ width: 52, height: 52 }} contentFit="contain" />
            <View>
              <Text style={{ fontSize: 22, fontWeight: "900", color: Brand.navy }}>ตั้งค่าโปรไฟล์</Text>
              <Text style={{ color: Brand.slate, fontSize: 13 }}>เลือกบทบาทการทำงานในภาคสนาม</Text>
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={{ fontWeight: "700", color: Brand.navy }}>ชื่อ-นามสกุล / ชื่อเล่น</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="เช่น สมชาย ใจดี"
              placeholderTextColor="#9AA1AE"
              style={field}
            />
          </View>
          <View style={{ gap: 6 }}>
            <Text style={{ fontWeight: "700", color: Brand.navy }}>หน่วยงาน / มหาวิทยาลัย (ไม่บังคับ)</Text>
            <TextInput
              value={organization}
              onChangeText={setOrganization}
              placeholder="เช่น ม.เกษตรศาสตร์ คณะเกษตร"
              placeholderTextColor="#9AA1AE"
              style={field}
            />
          </View>

          <View style={{ gap: 10 }}>
            <Text style={{ fontWeight: "700", color: Brand.navy }}>บทบาท</Text>
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => {
              const selected = role === r;
              return (
                <Pressable
                  key={r}
                  onPress={() => setRole(r)}
                  style={{
                    borderWidth: 2,
                    borderColor: selected ? Brand.honeyDeep : "#EADFBF",
                    backgroundColor: selected ? Brand.honeySoft : "white",
                    borderRadius: 16,
                    padding: 14,
                    gap: 4,
                  }}
                >
                  <Text style={{ fontWeight: "800", color: Brand.navy }}>{ROLE_LABELS[r]}</Text>
                  <Text style={{ color: Brand.slate, fontSize: 12 }}>
                    {r === "researcher"
                      ? "สร้างโครงการ ตรวจสอบคุณภาพข้อมูล (QC) และส่งออกข้อมูล"
                      : "สำรวจและบันทึกข้อมูลภาคสนาม ค้นหาความคล้ายด้วยภาพ"}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <ActionButton
            label={mutation.isPending ? "กำลังบันทึก..." : "เริ่มใช้งาน"}
            disabled={!displayName.trim() || mutation.isPending}
            onPress={() => mutation.mutate({ displayName: displayName.trim(), organization: organization.trim() || null, role })}
          />
          {mutation.error ? <Text style={{ color: Brand.berry, textAlign: "center" }}>{mutation.error.message}</Text> : null}
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export function Splash() {
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: Brand.navy }}>
      <ActivityIndicator color={Brand.honey} size="large" />
    </View>
  );
}
