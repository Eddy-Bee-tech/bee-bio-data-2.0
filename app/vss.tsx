import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { StatusBadge } from "@/components/ui/kit";
import { Brand } from "@/constants/palette";
import { useAppData } from "@/lib/app-data";
import { computeImageHash } from "@/lib/hash";
import { trpc } from "@/lib/trpc";
import { similarityPercent, type SampleStatus } from "@/shared/domain";

type Match = {
  key: string;
  source: "เครื่อง" | "เซิร์ฟเวอร์";
  localId?: string;
  photo?: string | null;
  beeSpecies: string;
  beeCategory: string;
  plantSpecies: string;
  status: SampleStatus;
  similarity: number;
};

export default function VssScreen() {
  const router = useRouter();
  const { records, selectedProjectId, online } = useAppData();
  const [queryUri, setQueryUri] = useState<string | null>(null);
  const [queryHash, setQueryHash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [serverMatches, setServerMatches] = useState<Match[]>([]);
  const [error, setError] = useState<string | null>(null);

  const serverSearch = trpc.vss.search.useQuery(
    { projectId: selectedProjectId ?? 0, hash: queryHash ?? "0000000000000000", limit: 10 },
    { enabled: false, retry: false },
  );

  const localMatches: Match[] = useMemo(() => {
    if (!queryHash) return [];
    return records
      .filter((r) => r.imageHash && r.projectId === selectedProjectId && r.imageHash !== queryHash)
      .map((r) => ({
        key: `l-${r.localId}`,
        source: "เครื่อง" as const,
        localId: r.localId,
        photo: r.photoUri ?? r.photoUrl,
        beeSpecies: r.beeSpecies,
        beeCategory: r.beeCategory,
        plantSpecies: r.plantSpecies,
        status: r.status,
        similarity: similarityPercent(queryHash, r.imageHash!),
      }));
  }, [records, queryHash, selectedProjectId]);

  const matches = useMemo(() => {
    const localHashes = new Set(localMatches.map((m) => m.localId));
    const localServerIds = new Set(records.filter((r) => r.serverId && localHashes.has(r.localId)).map((r) => r.serverId));
    const merged = [
      ...localMatches,
      ...serverMatches
        .filter((m) => !localServerIds.has((m as Match & { serverId?: number }).serverId ?? -1))
        .map((m) => m),
    ];
    return merged.sort((a, b) => b.similarity - a.similarity).slice(0, 6);
  }, [localMatches, serverMatches, records]);

  const runSearch = async (uri: string) => {
    setBusy(true);
    setError(null);
    setServerMatches([]);
    setQueryUri(uri);
    try {
      const hash = await computeImageHash(uri);
      setQueryHash(hash);
      if (online && selectedProjectId) {
        try {
          const res = await serverSearch.refetch();
          const rows = (res.data ?? []) as (Match & { serverId: number; photoUrl: string | null; localId: string })[];
          setServerMatches(
            rows.map((r) => ({
              key: `s-${r.serverId}`,
              source: "เซิร์ฟเวอร์",
              photo: r.photoUrl,
              beeSpecies: r.beeSpecies ?? "",
              beeCategory: r.beeCategory ?? "",
              plantSpecies: r.plantSpecies ?? "",
              status: r.status,
              similarity: r.similarity,
              ...({ serverId: r.serverId } as object),
            })),
          );
        } catch (e) {
          setError(e instanceof Error ? e.message : "ค้นหาในเซิร์ฟเวอร์ไม่สำเร็จ");
        }
      }
    } catch {
      Alert.alert("วิเคราะห์ภาพไม่สำเร็จ", "ลองเลือกภาพใหม่อีกครั้ง");
      setQueryHash(null);
    } finally {
      setBusy(false);
    }
  };

  const pick = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.85, mediaTypes: ["images"] });
    if (!res.canceled && res.assets[0]) await runSearch(res.assets[0].uri);
  };
  const shoot = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const res = await ImagePicker.launchCameraAsync({ quality: 0.85, mediaTypes: ["images"] });
    if (!res.canceled && res.assets[0]) await runSearch(res.assets[0].uri);
  };

  const top = matches[0];

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
            <IconSymbol size={26} name="chevron.left" color={Brand.navy} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 22, fontWeight: "900", color: Brand.navy }}>ค้นหาด้วยภาพ (VSS)</Text>
            <Text style={{ color: Brand.slate, fontSize: 12 }}>เปรียบเทียบภาพกับรายการที่บันทึกไว้</Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1, aspectRatio: 1, borderRadius: 20, backgroundColor: Brand.lavenderSoft, overflow: "hidden", alignItems: "center", justifyContent: "center" }}>
            {queryUri ? (
              <Image source={queryUri} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            ) : (
              <View style={{ alignItems: "center", gap: 6, padding: 12 }}>
                <IconSymbol size={34} name="sparkle.magnifyingglass" color={Brand.lavender} />
                <Text style={{ color: "#5B44D6", fontSize: 12, textAlign: "center" }}>ภาพที่ต้องการค้นหา</Text>
              </View>
            )}
          </View>
          {top ? (
            <View style={{ flex: 1, borderRadius: 20, backgroundColor: Brand.honeySoft, overflow: "hidden" }}>
              {top.photo ? (
                <Image source={top.photo} style={{ width: "100%", flex: 1 }} contentFit="cover" />
              ) : null}
              <View style={{ backgroundColor: Brand.honey, padding: 8 }}>
                <Text style={{ fontWeight: "900", color: Brand.navy }}>คล้าย {top.similarity}%</Text>
                <Text style={{ fontSize: 11, color: Brand.navy }} numberOfLines={1}>
                  {top.beeSpecies || top.beeCategory || top.plantSpecies || "ไม่ระบุชนิด"}
                </Text>
              </View>
            </View>
          ) : (
            <View style={{ flex: 1, borderRadius: 20, backgroundColor: "#F3F4F6", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: Brand.slate, fontSize: 12, textAlign: "center", padding: 12 }}>
                {busy ? "กำลังวิเคราะห์..." : "ผลลัพธ์จะแสดงที่นี่"}
              </Text>
            </View>
          )}
        </View>

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable onPress={shoot} style={{ flex: 1, backgroundColor: Brand.navy, borderRadius: 16, paddingVertical: 13, alignItems: "center" }}>
            <Text style={{ color: Brand.honey, fontWeight: "800" }}>ถ่ายภาพ</Text>
          </Pressable>
          <Pressable onPress={pick} style={{ flex: 1, backgroundColor: "white", borderWidth: 1, borderColor: Brand.navy, borderRadius: 16, paddingVertical: 13, alignItems: "center" }}>
            <Text style={{ color: Brand.navy, fontWeight: "800" }}>เลือกจากคลัง</Text>
          </Pressable>
        </View>

        {busy ? <ActivityIndicator color={Brand.lavender} /> : null}
        {error ? <Text style={{ color: Brand.berry, fontSize: 12 }}>{error}</Text> : null}
        {queryHash ? (
          <Text style={{ fontSize: 11, color: Brand.slate }}>
            dHash #{queryHash} · {localMatches.length} รายการในเครื่อง
            {online ? ` · ${serverMatches.length} รายการจากเซิร์ฟเวอร์` : " · ออฟไลน์ (ใช้ข้อมูลในเครื่อง)"}
          </Text>
        ) : null}

        {matches.map((m, idx) => (
          <Pressable
            key={m.key}
            disabled={!m.localId}
            onPress={() => m.localId && router.push({ pathname: "/record/[id]", params: { id: m.localId } })}
            style={{
              flexDirection: "row",
              gap: 12,
              alignItems: "center",
              backgroundColor: "white",
              borderRadius: 16,
              padding: 10,
              borderWidth: idx === 0 ? 2 : 1,
              borderColor: idx === 0 ? Brand.honeyDeep : "#F0E3C2",
            }}
          >
            <Text style={{ width: 22, fontWeight: "900", color: Brand.navy, textAlign: "center" }}>{idx + 1}</Text>
            {m.photo ? (
              <Image source={m.photo} style={{ width: 56, height: 56, borderRadius: 12 }} contentFit="cover" />
            ) : (
              <View style={{ width: 56, height: 56, borderRadius: 12, backgroundColor: Brand.cream }} />
            )}
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={{ fontWeight: "800", color: Brand.navy }} numberOfLines={1}>
                {m.beeSpecies || m.beeCategory || "ไม่ระบุผึ้ง"}
              </Text>
              <Text style={{ fontSize: 12, color: Brand.slate }} numberOfLines={1}>
                {m.plantSpecies || "ไม่ระบุพืช"} · {m.source}
              </Text>
              <StatusBadge status={m.status} />
            </View>
            <Text style={{ fontSize: 18, fontWeight: "900", color: Brand.honeyDeep }}>{m.similarity}%</Text>
          </Pressable>
        ))}

        {queryHash && matches.length === 0 && !busy ? (
          <Text style={{ color: Brand.slate, textAlign: "center" }}>ยังไม่พบภาพที่คล้ายในโครงการนี้</Text>
        ) : null}
        <Text style={{ fontSize: 11, color: Brand.slate, textAlign: "center" }}>
          VSS ระยะที่ 1 ใช้ perceptual hash (dHash) เปรียบเทียบโครงสร้างภาพ — ทำงานได้แม้ไม่มีอินเทอร์เน็ต
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}
