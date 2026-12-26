import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Alert, Platform, Pressable, ScrollView, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { SectionCard, StatusBadge } from "@/components/ui/kit";
import { Brand } from "@/constants/palette";
import { useAppData } from "@/lib/app-data";

function confirmDelete(onConfirm: () => void) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.confirm("ลบรายการนี้ออกจากเครื่อง?")) onConfirm();
    return;
  }
  Alert.alert("ลบรายการนี้?", "ข้อมูลจะถูกลบออกจากเครื่อง (ข้อมูลที่ส่งขึ้นเซิร์ฟเวอร์แล้วยังคงอยู่)", [
    { text: "ยกเลิก", style: "cancel" },
    { text: "ลบ", style: "destructive", onPress: onConfirm },
  ]);
}

export default function RecordDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { records, deleteRecord, online, syncing, syncAll } = useAppData();
  const record = records.find((r) => r.localId === id);

  if (!record) {
    return (
      <ScreenContainer>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10, padding: 24 }}>
          <Text style={{ color: Brand.slate }}>ไม่พบรายการนี้</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={{ color: Brand.honeyDeep, fontWeight: "700" }}>ย้อนกลับ</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  const photo = record.photoUri ?? record.photoUrl;
  const rows: { label: string; value: string }[] = [
    { label: "พืชอาหาร", value: record.plantSpecies || "-" },
    { label: "หมวดหมู่ผึ้ง", value: record.beeCategory || "-" },
    { label: "ชนิดผึ้ง", value: record.beeSpecies || "-" },
    { label: "จำนวน", value: `${record.count}` },
    { label: "พฤติกรรม", value: record.behavior.join(", ") || "-" },
    { label: "สภาพอากาศ", value: record.weather || "-" },
    { label: "แหล่งที่อยู่", value: record.habitat || "-" },
    { label: "พิกัด", value: record.latitude != null ? `${record.latitude.toFixed(5)}, ${record.longitude!.toFixed(5)}` : "ไม่มี" },
    { label: "ความแม่นยำ", value: record.accuracy != null ? `±${Math.round(record.accuracy)} ม.` : "-" },
    { label: "เวลา", value: new Date(record.recordedAt).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) },
    { label: "รหัสภาพ (VSS)", value: record.imageHash ?? "-" },
    { label: "รหัสเซิร์ฟเวอร์", value: record.serverId ? `#${record.serverId}` : "ยังไม่ส่ง" },
  ];

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
            <IconSymbol size={26} name="chevron.left" color={Brand.navy} />
          </Pressable>
          <Text style={{ flex: 1, fontSize: 20, fontWeight: "900", color: Brand.navy }}>รายละเอียดตัวอย่าง</Text>
          <Pressable
            onPress={() =>
              confirmDelete(async () => {
                await deleteRecord(record.localId);
                router.back();
              })
            }
            style={{ padding: 6 }}
          >
            <IconSymbol size={24} name="trash" color={Brand.berry} />
          </Pressable>
        </View>

        {photo ? (
          <Image source={photo} style={{ width: "100%", height: 260, borderRadius: 22, backgroundColor: Brand.cream }} contentFit="cover" />
        ) : null}

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <StatusBadge status={record.status} />
          {record.reviewNote ? (
            <Text style={{ color: Brand.berry, fontSize: 12, flex: 1 }}>หมายเหตุผู้ตรวจ: {record.reviewNote}</Text>
          ) : null}
          {record.syncError ? <Text style={{ color: Brand.berry, fontSize: 12, flex: 1 }}>ส่งไม่สำเร็จ: {record.syncError}</Text> : null}
        </View>

        <SectionCard>
          {rows.map((r) => (
            <View key={r.label} style={{ flexDirection: "row", gap: 10 }}>
              <Text style={{ width: 110, color: Brand.slate, fontSize: 13 }}>{r.label}</Text>
              <Text style={{ flex: 1, color: Brand.navy, fontWeight: "600", fontSize: 13 }}>{r.value}</Text>
            </View>
          ))}
        </SectionCard>

        {record.notes ? (
          <SectionCard accent={Brand.lavender}>
            <Text style={{ fontWeight: "800", color: Brand.navy }}>หมายเหตุ</Text>
            <Text style={{ color: Brand.navy }}>{record.notes}</Text>
          </SectionCard>
        ) : null}

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable
            onPress={() => router.push({ pathname: "/(tabs)/record", params: { id: record.localId } })}
            style={({ pressed }) => ({
              flex: 1,
              backgroundColor: "white",
              borderWidth: 1,
              borderColor: Brand.navy,
              borderRadius: 16,
              paddingVertical: 13,
              alignItems: "center",
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ color: Brand.navy, fontWeight: "800" }}>แก้ไข</Text>
          </Pressable>
          <Pressable
            onPress={async () => {
              if (!online) return;
              await syncAll();
            }}
            disabled={!online || syncing || !!record.serverId}
            style={({ pressed }) => ({
              flex: 1,
              backgroundColor: record.serverId ? "#E5E7EB" : Brand.navy,
              borderRadius: 16,
              paddingVertical: 13,
              alignItems: "center",
              opacity: !online || syncing ? 0.5 : pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ color: record.serverId ? Brand.slate : Brand.honey, fontWeight: "800" }}>
              {record.serverId ? "ส่งแล้ว" : syncing ? "กำลังส่ง..." : "ส่งขึ้นเซิร์ฟเวอร์"}
            </Text>
          </Pressable>
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable
            onPress={() => router.push("/vss")}
            style={({ pressed }) => ({
              flex: 1,
              backgroundColor: Brand.lavenderSoft,
              borderRadius: 16,
              paddingVertical: 13,
              alignItems: "center",
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ color: "#5B44D6", fontWeight: "800" }}>ค้นภาพคล้าย</Text>
          </Pressable>
          <Pressable
            onPress={async () => {
              const url = record.inatUrl || `https://www.inaturalist.org/observations?taxon_name=${encodeURIComponent(record.beeSpecies || "Apis")}`;
              await WebBrowser.openBrowserAsync(url);
            }}
            style={({ pressed }) => ({
              flex: 1,
              backgroundColor: Brand.leafSoft,
              borderRadius: 16,
              paddingVertical: 13,
              alignItems: "center",
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Text style={{ color: "#2F7A2E", fontWeight: "800" }}>
              {record.inatUrl ? "เปิด iNaturalist" : "ค้นหาใน iNaturalist"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}
