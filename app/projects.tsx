import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";

import { TextField } from "@/components/form";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { SectionCard } from "@/components/ui/kit";
import { Brand } from "@/constants/palette";
import { useAppData } from "@/lib/app-data";
import { trpc } from "@/lib/trpc";
import { MEMBER_ROLE_LABELS, type MemberRole } from "@/shared/domain";

export default function ProjectsScreen() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const { projects, selectedProjectId, setSelectedProject } = useAppData();
  const profile = trpc.profile.get.useQuery();
  const [mode, setMode] = useState<"none" | "create" | "join">("none");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [openMembers, setOpenMembers] = useState<number | null>(null);

  const members = trpc.project.members.useQuery(
    { projectId: openMembers ?? 0 },
    { enabled: openMembers != null },
  );

  const refreshAll = async () => {
    await utils.project.list.invalidate();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  };

  const create = trpc.project.create.useMutation({
    onSuccess: async (res) => {
      await refreshAll();
      setSelectedProject(res.id);
      setName("");
      setDescription("");
      setMode("none");
      setNotice("สร้างโครงการแล้ว — แชร์รหัสให้ผู้สำรวจเพื่อเข้าร่วม");
    },
  });
  const join = trpc.project.join.useMutation({
    onSuccess: async (res) => {
      await refreshAll();
      setSelectedProject(res.id);
      setCode("");
      setMode("none");
      setNotice(`เข้าร่วม “${res.name}” แล้ว`);
    },
  });

  const role = projects.find((p) => p.id === selectedProjectId)?.role;

  return (
    <ScreenContainer>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ flex: 1, fontSize: 22, fontWeight: "900", color: Brand.navy }}>โครงการสำรวจ</Text>
            <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
              <IconSymbol size={24} name="xmark" color={Brand.navy} />
            </Pressable>
          </View>
          {notice ? <Text style={{ color: "#2F7A2E", fontWeight: "700" }}>{notice}</Text> : null}

          {projects.length === 0 ? (
            <SectionCard accent={Brand.berry}>
              <Text style={{ fontWeight: "800", color: Brand.navy }}>ยังไม่มีโครงการ</Text>
              <Text style={{ color: Brand.slate, fontSize: 13 }}>
                นักวิจัย: สร้างโครงการใหม่ · ผู้สำรวจ: กรอกรหัส 6 ตัวอักษรจากนักวิจัย
              </Text>
            </SectionCard>
          ) : (
            projects.map((p) => {
              const active = p.id === selectedProjectId;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    setSelectedProject(p.id);
                    setOpenMembers(p.id);
                  }}
                  style={{
                    backgroundColor: active ? Brand.honeySoft : "white",
                    borderWidth: 2,
                    borderColor: active ? Brand.honeyDeep : "#F0E3C2",
                    borderRadius: 18,
                    padding: 14,
                    gap: 6,
                  }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text style={{ flex: 1, fontWeight: "900", color: Brand.navy, fontSize: 16 }}>{p.name}</Text>
                    {active ? <Text style={{ color: Brand.honeyDeep, fontWeight: "800", fontSize: 12 }}>กำลังใช้งาน</Text> : null}
                  </View>
                  {p.description ? <Text style={{ color: Brand.slate, fontSize: 12 }}>{p.description}</Text> : null}
                  <View style={{ flexDirection: "row", gap: 12, flexWrap: "wrap" }}>
                    <Text style={{ fontSize: 12, color: Brand.navy }}>บทบาท: {MEMBER_ROLE_LABELS[p.role as MemberRole]}</Text>
                    <Text style={{ fontSize: 12, color: Brand.navy }}>{p.sampleCount} รายการบนเซิร์ฟเวอร์</Text>
                  </View>
                  {p.role === "owner" ? (
                    <Pressable
                      onPress={async () => {
                        await Clipboard.setStringAsync(p.joinCode);
                        setNotice(`คัดลอกรหัส ${p.joinCode} แล้ว`);
                      }}
                      style={{
                        alignSelf: "flex-start",
                        marginTop: 4,
                        flexDirection: "row",
                        gap: 8,
                        alignItems: "center",
                        backgroundColor: Brand.navy,
                        borderRadius: 12,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                      }}
                    >
                      <Text style={{ color: Brand.honey, fontWeight: "900", letterSpacing: 3 }}>{p.joinCode}</Text>
                      <Text style={{ color: "white", fontSize: 11 }}>แตะเพื่อคัดลอก</Text>
                    </Pressable>
                  ) : null}
                </Pressable>
              );
            })
          )}

          {openMembers != null && members.data ? (
            <SectionCard accent={Brand.lavender}>
              <Text style={{ fontWeight: "800", color: Brand.navy }}>สมาชิกโครงการ</Text>
              {members.data.map((m) => (
                <View key={m.userId} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={{ color: Brand.navy }}>{m.displayName || m.name || "ผู้ใช้"}</Text>
                  <Text style={{ color: Brand.slate, fontSize: 12 }}>{MEMBER_ROLE_LABELS[m.role as MemberRole]}</Text>
                </View>
              ))}
            </SectionCard>
          ) : null}

          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable
              onPress={() => setMode(mode === "create" ? "none" : "create")}
              style={{ flex: 1, backgroundColor: Brand.navy, borderRadius: 16, paddingVertical: 13, alignItems: "center" }}
            >
              <Text style={{ color: Brand.honey, fontWeight: "800" }}>สร้างโครงการ</Text>
            </Pressable>
            <Pressable
              onPress={() => setMode(mode === "join" ? "none" : "join")}
              style={{ flex: 1, backgroundColor: "white", borderWidth: 1, borderColor: Brand.navy, borderRadius: 16, paddingVertical: 13, alignItems: "center" }}
            >
              <Text style={{ color: Brand.navy, fontWeight: "800" }}>เข้าร่วมด้วยรหัส</Text>
            </Pressable>
          </View>
          {profile.data?.role !== "researcher" && mode === "none" ? (
            <Text style={{ fontSize: 12, color: Brand.slate }}>
              บทบาทของคุณคือผู้สำรวจ — ปกติจะเข้าร่วมโครงการด้วยรหัสจากนักวิจัย (ยังสร้างโครงการเองได้)
            </Text>
          ) : null}

          {mode === "create" ? (
            <SectionCard accent={Brand.honey}>
              <TextField label="ชื่อโครงการ" value={name} onChangeText={setName} placeholder="เช่น การสำรวจผึ้งป่าในสวนลำไย จันทบุรี" />
              <TextField label="รายละเอียด (ไม่บังคับ)" value={description} onChangeText={setDescription} placeholder="วัตถุประสงค์ ช่วงเวลา พื้นที่สำรวจ" multiline />
              <Pressable
                disabled={name.trim().length < 2 || create.isPending}
                onPress={() => create.mutate({ name: name.trim(), description: description.trim() || null })}
                style={{ backgroundColor: Brand.honey, borderRadius: 14, paddingVertical: 13, alignItems: "center", opacity: name.trim().length < 2 || create.isPending ? 0.5 : 1 }}
              >
                {create.isPending ? <ActivityIndicator color={Brand.navy} /> : <Text style={{ color: Brand.navy, fontWeight: "900" }}>สร้างและใช้โครงการนี้</Text>}
              </Pressable>
              {create.error ? <Text style={{ color: Brand.berry }}>{create.error.message}</Text> : null}
            </SectionCard>
          ) : null}

          {mode === "join" ? (
            <SectionCard accent={Brand.leaf}>
              <TextField label="รหัสโครงการ" value={code} onChangeText={(t) => setCode(t.toUpperCase())} placeholder="เช่น H7K2QD" autoCapitalize="none" />
              <Pressable
                disabled={code.trim().length < 4 || join.isPending}
                onPress={() => join.mutate({ code: code.trim() })}
                style={{ backgroundColor: Brand.leaf, borderRadius: 14, paddingVertical: 13, alignItems: "center", opacity: code.trim().length < 4 || join.isPending ? 0.5 : 1 }}
              >
                {join.isPending ? <ActivityIndicator color="white" /> : <Text style={{ color: "white", fontWeight: "900" }}>เข้าร่วมโครงการ</Text>}
              </Pressable>
              {join.error ? <Text style={{ color: Brand.berry }}>{join.error.message}</Text> : null}
            </SectionCard>
          ) : null}

          {selectedProjectId && role ? (
            <Pressable
              onPress={() => router.back()}
              style={{ backgroundColor: Brand.honeySoft, borderRadius: 16, paddingVertical: 14, alignItems: "center", borderWidth: 1, borderColor: Brand.honeyDeep }}
            >
              <Text style={{ color: Brand.navy, fontWeight: "900" }}>ใช้โครงการนี้ และกลับไปสำรวจ</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
