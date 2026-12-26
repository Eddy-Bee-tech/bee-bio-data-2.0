import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Chip, StatusBadge } from "@/components/ui/kit";
import { Brand } from "@/constants/palette";
import { useAppData } from "@/lib/app-data";
import { trpc } from "@/lib/trpc";

type Decision = "approved" | "rejected";

export default function ReviewScreen() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const { selectedProjectId, projects, canReview, online, refresh } = useAppData();
  const [filter, setFilter] = useState<Decision | "pending">("pending");
  const [note, setNote] = useState<Record<number, string>>({});

  const project = projects.find((p) => p.id === selectedProjectId);
  const list = trpc.sample.list.useQuery(
    { projectId: selectedProjectId ?? 0 },
    { enabled: !!selectedProjectId && online },
  );
  const review = trpc.sample.review.useMutation({
    onSuccess: async () => {
      await utils.sample.list.invalidate();
      await refresh();
    },
  });

  const rows = (list.data ?? []).filter((r) => (filter === "pending" ? r.status === "pending" : r.status === filter));

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Pressable onPress={() => router.back()} style={{ padding: 6 }}>
            <IconSymbol size={26} name="chevron.left" color={Brand.navy} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 22, fontWeight: "900", color: Brand.navy }}>ตรวจสอบคุณภาพ (QC)</Text>
            <Text style={{ color: Brand.slate, fontSize: 12 }}>{project?.name ?? "-"}</Text>
          </View>
        </View>

        {!canReview ? (
          <Text style={{ color: Brand.berry }}>เฉพาะเจ้าของโครงการหรือนักวิจัยเท่านั้นที่ตรวจสอบได้</Text>
        ) : !online ? (
          <Text style={{ color: Brand.berry }}>ต้องเชื่อมต่ออินเทอร์เน็ตเพื่อตรวจสอบข้อมูลบนเซิร์ฟเวอร์</Text>
        ) : null}

        <View style={{ flexDirection: "row", gap: 8 }}>
          <Chip label="รอตรวจสอบ" selected={filter === "pending"} onPress={() => setFilter("pending")} />
          <Chip label="ตรวจแล้ว" selected={filter === "approved"} onPress={() => setFilter("approved")} />
          <Chip label="ส่งกลับแก้ไข" selected={filter === "rejected"} onPress={() => setFilter("rejected")} />
        </View>

        {list.isLoading ? <ActivityIndicator color={Brand.honeyDeep} /> : null}
        {rows.length === 0 && !list.isLoading ? <Text style={{ color: Brand.slate }}>ไม่มีรายการในหมวดนี้</Text> : null}

        {rows.map((r) => (
          <View
            key={r.id}
            style={{ backgroundColor: "white", borderRadius: 18, borderWidth: 1, borderColor: "#F0E3C2", padding: 12, gap: 8 }}
          >
            <View style={{ flexDirection: "row", gap: 12 }}>
              {r.photoUrl ? (
                <Image source={r.photoUrl} style={{ width: 80, height: 80, borderRadius: 14 }} contentFit="cover" />
              ) : (
                <View style={{ width: 80, height: 80, borderRadius: 14, backgroundColor: Brand.cream, alignItems: "center", justifyContent: "center" }}>
                  <IconSymbol size={26} name="photo.on.rectangle" color={Brand.honeyDeep} />
                </View>
              )}
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontWeight: "800", color: Brand.navy }}>{r.beeSpecies || r.beeCategory || "ไม่ระบุผึ้ง"}</Text>
                <Text style={{ fontSize: 12, color: Brand.slate }}>
                  {r.plantSpecies || "ไม่ระบุพืช"} · {r.count} ตัว · {r.weather || "อากาศไม่ระบุ"}
                </Text>
                <Text style={{ fontSize: 11, color: Brand.slate }}>
                  #{r.id} · {new Date(r.recordedAt).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}
                </Text>
                <StatusBadge status={r.status} />
              </View>
            </View>
            {r.reviewNote ? <Text style={{ fontSize: 12, color: Brand.berry }}>หมายเหตุเดิม: {r.reviewNote}</Text> : null}
            <TextInput
              value={note[r.id] ?? ""}
              onChangeText={(t) => setNote((n) => ({ ...n, [r.id]: t }))}
              placeholder="หมายเหตุการตรวจสอบ (ถ้ามี)"
              placeholderTextColor="#9AA1AE"
              style={{ borderWidth: 1, borderColor: "#EADFBF", borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, color: Brand.navy }}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Pressable
                disabled={review.isPending || !canReview}
                onPress={() => review.mutate({ sampleId: r.id, decision: "approved", note: note[r.id]?.trim() || null })}
                style={{ flex: 1, backgroundColor: Brand.leaf, borderRadius: 14, paddingVertical: 11, alignItems: "center", opacity: canReview ? 1 : 0.5 }}
              >
                <Text style={{ color: "white", fontWeight: "800" }}>อนุมัติ</Text>
              </Pressable>
              <Pressable
                disabled={review.isPending || !canReview}
                onPress={() => review.mutate({ sampleId: r.id, decision: "rejected", note: note[r.id]?.trim() || "ข้อมูลไม่ครบ โปรดแก้ไข" })}
                style={{ flex: 1, backgroundColor: Brand.berrySoft, borderRadius: 14, paddingVertical: 11, alignItems: "center", opacity: canReview ? 1 : 0.5 }}
              >
                <Text style={{ color: Brand.berry, fontWeight: "800" }}>ส่งกลับแก้ไข</Text>
              </Pressable>
            </View>
          </View>
        ))}
        {review.error ? <Text style={{ color: Brand.berry }}>{review.error.message}</Text> : null}
        <Text style={{ fontSize: 11, color: Brand.slate, textAlign: "center" }}>
          ทุกการตัดสินใจถูกบันทึกใน Audit trail พร้อมผู้ตรวจและเวลา
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}
