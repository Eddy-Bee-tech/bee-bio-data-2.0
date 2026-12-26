import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { PointsMap, type MapPoint } from "@/components/map-view";
import { ScreenContainer } from "@/components/screen-container";
import { Brand } from "@/constants/palette";
import { useAppData } from "@/lib/app-data";

export default function MapScreen() {
  const router = useRouter();
  const { recordsForProject } = useAppData();
  const [selected, setSelected] = useState<string | null>(null);

  const sites = useMemo(() => {
    const map = new Map<string, { id: string; latitude: number; longitude: number; title: string; count: number; firstRecord: string }>();
    recordsForProject.forEach((r) => {
      if (r.latitude == null || r.longitude == null) return;
      const key = `${r.latitude.toFixed(4)},${r.longitude.toFixed(4)}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          id: key,
          latitude: r.latitude,
          longitude: r.longitude,
          title: r.placeName || key,
          count: 1,
          firstRecord: r.localId,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }, [recordsForProject]);

  const points: MapPoint[] = sites;
  const withGps = recordsForProject.filter((r) => r.latitude != null && r.longitude != null).length;
  const missing = recordsForProject.length - withGps;

  return (
    <ScreenContainer>
      <View style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 }}>
        <Text style={{ fontSize: 22, fontWeight: "900", color: Brand.navy }}>แผนที่รวม (Unified Map)</Text>
        <Text style={{ color: Brand.slate, fontSize: 12 }}>
          {sites.length} จุดสำรวจ · {withGps} รายการมีพิกัด{missing > 0 ? ` · ${missing} รายการไม่มีพิกัด` : ""}
        </Text>
      </View>
      <View style={{ flex: 1, paddingHorizontal: 16 }}>
        <PointsMap points={points} onSelect={(id) => setSelected(id)} />
      </View>
      <ScrollView horizontal style={{ maxHeight: 110, marginTop: 10 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 10 }}>
        {sites.length === 0 ? (
          <View style={{ padding: 16, backgroundColor: "white", borderRadius: 16, borderWidth: 1, borderColor: "#F0E3C2" }}>
            <Text style={{ color: Brand.slate }}>ยังไม่มีจุดสำรวจที่มีพิกัด GPS</Text>
          </View>
        ) : (
          sites.map((s) => (
            <Pressable
              key={s.id}
              onPress={() => {
                setSelected(s.id);
                router.push({ pathname: "/record/[id]", params: { id: s.firstRecord } });
              }}
              style={{
                width: 170,
                backgroundColor: selected === s.id ? Brand.honeySoft : "white",
                borderRadius: 16,
                borderWidth: 1,
                borderColor: selected === s.id ? Brand.honeyDeep : "#F0E3C2",
                padding: 12,
                gap: 4,
              }}
            >
              <Text style={{ fontWeight: "800", color: Brand.navy }} numberOfLines={1}>
                {s.title}
              </Text>
              <Text style={{ fontSize: 12, color: Brand.slate }}>{s.count} รายการ</Text>
              <Text style={{ fontSize: 11, color: Brand.slate }}>
                {s.latitude.toFixed(4)}, {s.longitude.toFixed(4)}
              </Text>
            </Pressable>
          ))
        )}
      </ScrollView>
      <View style={{ height: 12 }} />
    </ScreenContainer>
  );
}
