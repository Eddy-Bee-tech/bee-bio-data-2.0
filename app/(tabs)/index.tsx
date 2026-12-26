import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { ProgressBar, SectionCard, SectionTitle, StatTile, StatusBadge } from "@/components/ui/kit";
import { BEE_ICON_URL } from "@/components/auth-gates";
import { Brand } from "@/constants/palette";
import { useAuth } from "@/hooks/use-auth";
import { useAppData } from "@/lib/app-data";
import { summarize } from "@/lib/records";
import { trpc } from "@/lib/trpc";

export default function DashboardScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const profile = trpc.profile.get.useQuery();
  const {
    records,
    recordsForProject,
    selectedProjectId,
    projects,
    online,
    syncing,
    syncAll,
    refresh,
  } = useAppData();

  const project = projects.find((p) => p.id === selectedProjectId);
  const summary = useMemo(() => summarize(recordsForProject), [recordsForProject]);
  const notSynced = records.filter((r) => r.projectId === selectedProjectId && !r.serverId).length;
  const recent = recordsForProject.slice(0, 3);
  const reviewed = summary.approved + summary.pending + summary.rejected;
  const reviewPct = reviewed === 0 ? 0 : Math.round((summary.approved / reviewed) * 100);

  const displayName = profile.data?.displayName ?? user?.name ?? "ผู้สำรวจ";

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={() => refresh()} />}
      >
        {/* Header */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Image source={BEE_ICON_URL} style={{ width: 46, height: 46 }} contentFit="contain" />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 20, fontWeight: "900", color: Brand.navy }}>BEE BIO-DATA 2.0</Text>
            <Text style={{ fontSize: 12, color: Brand.slate }} numberOfLines={1}>
              Dashboard · {project ? project.name : "ยังไม่ได้เลือกโครงการ"}
            </Text>
          </View>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 5,
              backgroundColor: online ? Brand.leafSoft : Brand.berrySoft,
              borderRadius: 999,
              paddingHorizontal: 10,
              paddingVertical: 6,
            }}
          >
            <IconSymbol size={14} name={online ? "antenna.radiowaves.left.and.right" : "wifi.slash"} color={online ? "#2F7A2E" : Brand.berry} />
            <Text style={{ fontSize: 11, fontWeight: "700", color: online ? "#2F7A2E" : Brand.berry }}>
              {online ? "ออนไลน์" : "ออฟไลน์"}
            </Text>
          </View>
        </View>

        {/* Greeting card */}
        <View
          style={{
            backgroundColor: Brand.navy,
            borderRadius: 22,
            padding: 18,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
          }}
        >
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: Brand.honey,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <IconSymbol size={28} name="person.fill" color={Brand.navy} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "white", fontSize: 18, fontWeight: "800" }}>{displayName}</Text>
            <Text style={{ color: "#C9D2EA", fontSize: 12 }}>{profile.data?.organization ?? "ผู้ใช้งานภาคสนาม"}</Text>
          </View>
          <Pressable
            onPress={() => router.push("/(tabs)/record")}
            style={({ pressed }) => ({
              backgroundColor: Brand.honey,
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 10,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ color: Brand.navy, fontWeight: "800", fontSize: 13 }}>+ บันทึก</Text>
          </Pressable>
        </View>

        {projects.length === 0 ? (
          <SectionCard accent={Brand.berry}>
            <SectionTitle title="ยังไม่มีโครงการ" hint="สร้างโครงการใหม่ หรือกรอกรหัสเข้าร่วมจากนักวิจัย" />
            <Pressable
              onPress={() => router.push("/projects")}
              style={{ backgroundColor: Brand.navy, borderRadius: 14, paddingVertical: 12, alignItems: "center" }}
            >
              <Text style={{ color: Brand.honey, fontWeight: "800" }}>ตั้งค่าโครงการ</Text>
            </Pressable>
          </SectionCard>
        ) : null}

        {/* Stats */}
        <View style={{ flexDirection: "row", gap: 8 }}>
          <StatTile value={summary.total} label="รายการบันทึก" color={Brand.honeyDeep} soft={Brand.honeySoft} />
          <StatTile value={summary.species} label="ชนิดพืช/ผึ้ง" color="#2F7A2E" soft={Brand.leafSoft} />
          <StatTile value={summary.sites} label="จุดสำรวจ" color={Brand.navy} soft="#E8EDF7" />
          <StatTile value={summary.photos} label="ภาพถ่าย" color="#5B44D6" soft={Brand.lavenderSoft} />
        </View>

        <SectionCard>
          <SectionTitle title="สถานะข้อมูล" hint={`ตรวจสอบแล้ว ${reviewPct}% ของรายการที่ส่งขึ้นเซิร์ฟเวอร์`} />
          <ProgressBar value={reviewPct} color={Brand.leaf} />
          <View style={{ gap: 8, marginTop: 4 }}>
            {[
              { label: "ตรวจสอบแล้ว", value: summary.approved, color: Brand.leaf },
              { label: "รอตรวจสอบ", value: summary.pending, color: Brand.honey },
              { label: "ต้องแก้ไข", value: summary.rejected, color: Brand.berry },
              { label: "ยังไม่ส่ง (ในเครื่อง)", value: summary.local, color: "#A9B0C2" },
            ].map((row) => (
              <View key={row.label} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: row.color }} />
                <Text style={{ flex: 1, color: Brand.navy }}>{row.label}</Text>
                <Text style={{ fontWeight: "800", color: Brand.navy }}>{row.value}</Text>
              </View>
            ))}
          </View>
        </SectionCard>

        <SectionCard accent={Brand.leaf}>
          <SectionTitle title="คุณภาพข้อมูล" hint="พืชอาหารที่มีพิกัด GPS และสถานะภาพถ่าย" />
          <Text style={{ fontSize: 13, color: Brand.navy }}>
            พืชอาหารที่มี GPS: <Text style={{ fontWeight: "800" }}>{summary.plantWithGpsPct}%</Text>
          </Text>
          <ProgressBar value={summary.plantWithGpsPct} color={Brand.leaf} />
          <Text style={{ fontSize: 13, color: Brand.navy }}>
            พิกัดครบทุกจุด: <Text style={{ fontWeight: "800" }}>{summary.withGps}/{summary.total}</Text>
          </Text>
        </SectionCard>

        {/* Sync */}
        <SectionCard accent={Brand.lavender}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontWeight: "800", color: Brand.navy }}>ซิงก์ข้อมูล</Text>
              <Text style={{ fontSize: 12, color: Brand.slate }}>
                {notSynced > 0 ? `มี ${notSynced} รายการรอส่งขึ้นเซิร์ฟเวอร์` : "ข้อมูลในเครื่องส่งขึ้นเซิร์ฟเวอร์ครบแล้ว"}
              </Text>
            </View>
            <Pressable
              disabled={!online || syncing || !selectedProjectId}
              onPress={async () => {
                await syncAll();
                await refresh();
              }}
              style={({ pressed }) => ({
                backgroundColor: Brand.lavenderSoft,
                borderRadius: 14,
                padding: 12,
                opacity: !online || syncing || !selectedProjectId ? 0.5 : pressed ? 0.7 : 1,
              })}
            >
              <IconSymbol size={22} name="arrow.clockwise" color="#5B44D6" />
            </Pressable>
          </View>
        </SectionCard>

        {/* Quick actions */}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable
            onPress={() => router.push("/vss")}
            style={({ pressed }) => ({
              flex: 1,
              backgroundColor: "white",
              borderWidth: 1,
              borderColor: "#F0E3C2",
              borderRadius: 18,
              padding: 14,
              gap: 6,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <IconSymbol size={24} name="sparkle.magnifyingglass" color={Brand.lavender} />
            <Text style={{ fontWeight: "800", color: Brand.navy }}>ค้นหาด้วยภาพ</Text>
            <Text style={{ fontSize: 11, color: Brand.slate }}>VSS เทียบภาพคล้ายที่สุด</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/(tabs)/map")}
            style={({ pressed }) => ({
              flex: 1,
              backgroundColor: "white",
              borderWidth: 1,
              borderColor: "#F0E3C2",
              borderRadius: 18,
              padding: 14,
              gap: 6,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <IconSymbol size={24} name="map.fill" color={Brand.leaf} />
            <Text style={{ fontWeight: "800", color: Brand.navy }}>แผนที่รวม</Text>
            <Text style={{ fontSize: 11, color: Brand.slate }}>{summary.sites} จุดสำรวจ</Text>
          </Pressable>
        </View>

        {/* Recent */}
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontSize: 17, fontWeight: "800", color: Brand.navy }}>บันทึกล่าสุด</Text>
            <Pressable onPress={() => router.push("/(tabs)/records")}>
              <Text style={{ color: Brand.honeyDeep, fontWeight: "700" }}>ดูทั้งหมด</Text>
            </Pressable>
          </View>
          {recent.length === 0 ? (
            <View style={{ backgroundColor: "white", borderRadius: 18, padding: 20, alignItems: "center", gap: 6, borderWidth: 1, borderColor: "#F0E3C2" }}>
              <IconSymbol size={30} name="camera.fill" color="#D9C9A0" />
              <Text style={{ color: Brand.slate }}>ยังไม่มีรายการ — เริ่มสำรวจและบันทึกตัวอย่างแรก</Text>
            </View>
          ) : (
            recent.map((r) => (
              <Pressable
                key={r.localId}
                onPress={() => router.push({ pathname: "/record/[id]", params: { id: r.localId } })}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  gap: 12,
                  alignItems: "center",
                  backgroundColor: "white",
                  borderRadius: 16,
                  padding: 10,
                  borderWidth: 1,
                  borderColor: "#F0E3C2",
                  opacity: pressed ? 0.8 : 1,
                })}
              >
                {r.photoUri ? (
                  <Image source={r.photoUri} style={{ width: 52, height: 52, borderRadius: 12 }} contentFit="cover" />
                ) : (
                  <View style={{ width: 52, height: 52, borderRadius: 12, backgroundColor: Brand.cream, alignItems: "center", justifyContent: "center" }}>
                    <IconSymbol size={22} name="photo.on.rectangle" color={Brand.honeyDeep} />
                  </View>
                )}
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontWeight: "800", color: Brand.navy }} numberOfLines={1}>
                    {r.beeSpecies || r.beeCategory || "ตัวอย่าง"}
                  </Text>
                  <Text style={{ fontSize: 12, color: Brand.slate }} numberOfLines={1}>
                    {r.plantSpecies || "ไม่ระบุพืช"} · {new Date(r.recordedAt).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}
                  </Text>
                  <StatusBadge status={r.status} />
                </View>
              </Pressable>
            ))
          )}
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
