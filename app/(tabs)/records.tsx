import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Chip, StatusBadge } from "@/components/ui/kit";
import { Brand } from "@/constants/palette";
import { useAppData } from "@/lib/app-data";
import { shareRecordsCsv } from "@/lib/csv";
import { SAMPLE_STATUSES, STATUS_LABELS, type SampleStatus } from "@/shared/domain";

type Filter = "all" | SampleStatus;

export default function RecordsScreen() {
  const router = useRouter();
  const { recordsForProject, projects, selectedProjectId, syncing, syncAll, refresh, online } = useAppData();
  const [filter, setFilter] = useState<Filter>("all");
  const [message, setMessage] = useState<string | null>(null);

  const project = projects.find((p) => p.id === selectedProjectId);
  const data = useMemo(
    () => (filter === "all" ? recordsForProject : recordsForProject.filter((r) => r.status === filter)),
    [recordsForProject, filter],
  );
  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: recordsForProject.length, local: 0, pending: 0, approved: 0, rejected: 0 };
    recordsForProject.forEach((r) => {
      c[r.status] += 1;
    });
    return c;
  }, [recordsForProject]);

  const doSync = async () => {
    setMessage("กำลังส่งข้อมูล...");
    const outcome = await syncAll();
    await refresh();
    setMessage(
      outcome.failed === 0
        ? `ส่งขึ้นเซิร์ฟเวอร์แล้ว ${outcome.synced} รายการ`
        : `สำเร็จ ${outcome.synced} · ไม่สำเร็จ ${outcome.failed}${outcome.errors[0] ? ` — ${outcome.errors[0]}` : ""}`,
    );
  };

  return (
    <ScreenContainer>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 22, fontWeight: "900", color: Brand.navy }}>คลังภาพสำรวจ</Text>
            <Text style={{ color: Brand.slate, fontSize: 12 }}>
              {project?.name ?? "ยังไม่ได้เลือกโครงการ"} · {counts.all} รายการในเครื่อง
            </Text>
          </View>
          <Pressable
            onPress={() => shareRecordsCsv(recordsForProject, project?.name ?? "beebiodata")}
            style={({ pressed }) => ({ backgroundColor: Brand.lavenderSoft, borderRadius: 12, padding: 10, opacity: pressed ? 0.7 : 1 })}
          >
            <IconSymbol size={20} name="square.and.arrow.up" color="#5B44D6" />
          </Pressable>
          <Pressable
            onPress={doSync}
            disabled={syncing || !online || !selectedProjectId}
            style={({ pressed }) => ({
              backgroundColor: Brand.leafSoft,
              borderRadius: 12,
              padding: 10,
              opacity: syncing || !online || !selectedProjectId ? 0.5 : pressed ? 0.7 : 1,
            })}
          >
            {syncing ? <ActivityIndicator size="small" color="#2F7A2E" /> : <IconSymbol size={20} name="arrow.clockwise" color="#2F7A2E" />}
          </Pressable>
        </View>

        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Chip label={`ทั้งหมด ${counts.all}`} selected={filter === "all"} onPress={() => setFilter("all")} />
          {SAMPLE_STATUSES.map((s) => (
            <Chip key={s} label={`${STATUS_LABELS[s]} ${counts[s]}`} selected={filter === s} onPress={() => setFilter(s)} />
          ))}
        </View>
        {message ? <Text style={{ fontSize: 12, color: Brand.navy }}>{message}</Text> : null}
      </View>

      <FlatList
        data={data}
        keyExtractor={(item) => item.localId}
        contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={async () => { await refresh(); }} />}
        ListEmptyComponent={
          <View style={{ alignItems: "center", gap: 8, paddingVertical: 48 }}>
            <IconSymbol size={40} name="list.bullet.rectangle" color="#D9C9A0" />
            <Text style={{ color: Brand.slate, textAlign: "center" }}>
              ไม่มีรายการในหมวดนี้ — แตะปุ่มกล้องเพื่อบันทึกตัวอย่างใหม่
            </Text>
            <Pressable
              onPress={() => router.push("/(tabs)/record")}
              style={{ marginTop: 6, backgroundColor: Brand.honey, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 11, borderWidth: 2, borderColor: Brand.navy }}
            >
              <Text style={{ color: Brand.navy, fontWeight: "800" }}>เริ่มบันทึก</Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => {
          const uri = item.photoUri ?? item.photoUrl;
          return (
            <Pressable
              onPress={() => router.push({ pathname: "/record/[id]", params: { id: item.localId } })}
              style={({ pressed }) => ({
                flexDirection: "row",
                gap: 12,
                backgroundColor: "white",
                borderRadius: 18,
                padding: 10,
                borderWidth: 1,
                borderColor: "#F0E3C2",
                borderLeftWidth: 6,
                borderLeftColor:
                  item.status === "approved" ? Brand.leaf : item.status === "rejected" ? Brand.berry : item.status === "pending" ? Brand.honey : "#D5D9E2",
                opacity: pressed ? 0.85 : 1,
              })}
            >
              {uri ? (
                <Image source={uri} style={{ width: 74, height: 74, borderRadius: 14, backgroundColor: Brand.cream }} contentFit="cover" />
              ) : (
                <View style={{ width: 74, height: 74, borderRadius: 14, backgroundColor: Brand.cream, alignItems: "center", justifyContent: "center" }}>
                  <IconSymbol size={26} name="photo.on.rectangle" color={Brand.honeyDeep} />
                </View>
              )}
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={{ fontWeight: "800", color: Brand.navy, fontSize: 15 }} numberOfLines={1}>
                  {item.beeSpecies || item.beeCategory || "ไม่ระบุผึ้ง"}
                </Text>
                <Text style={{ fontSize: 12, color: Brand.slate }} numberOfLines={1}>
                  {item.plantSpecies || "ไม่ระบุพืช"} · {item.count} ตัว
                </Text>
                <Text style={{ fontSize: 11, color: Brand.slate }} numberOfLines={1}>
                  {new Date(item.recordedAt).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}
                  {item.placeName ? ` · ${item.placeName}` : ""}
                </Text>
                <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
                  <StatusBadge status={item.status} />
                  {item.imageHash ? (
                    <Text style={{ fontSize: 10, color: "#5B44D6", fontWeight: "700" }}>VSS</Text>
                  ) : null}
                  {item.syncError ? (
                    <Text style={{ fontSize: 10, color: Brand.berry }} numberOfLines={1}>
                      ส่งไม่สำเร็จ
                    </Text>
                  ) : null}
                </View>
              </View>
              <IconSymbol size={20} name="chevron.right" color="#B9BCC6" />
            </Pressable>
          );
        }}
      />
    </ScreenContainer>
  );
}
