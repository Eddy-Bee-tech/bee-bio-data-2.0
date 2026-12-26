import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";

import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Pill, SectionCard } from "@/components/ui/kit";
import { Brand } from "@/constants/palette";
import { useAuth } from "@/hooks/use-auth";
import { useAppData } from "@/lib/app-data";
import { shareRecordsCsv } from "@/lib/csv";
import { trpc } from "@/lib/trpc";
import { ROLE_LABELS } from "@/shared/domain";

type IconName = Parameters<typeof IconSymbol>[0]["name"];

function Row({
  icon,
  title,
  subtitle,
  onPress,
  tint = Brand.navy,
  soft = Brand.cream,
  right,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  tint?: string;
  soft?: string;
  right?: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 10,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: soft, alignItems: "center", justifyContent: "center" }}>
        <IconSymbol size={22} name={icon} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: "800", color: Brand.navy }}>{title}</Text>
        {subtitle ? <Text style={{ fontSize: 12, color: Brand.slate }}>{subtitle}</Text> : null}
      </View>
      {right ?? (onPress ? <IconSymbol size={20} name="chevron.right" color="#B9BCC6" /> : null)}
    </Pressable>
  );
}

export default function MoreScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const profile = trpc.profile.get.useQuery();
  const { projects, selectedProjectId, canReview, online, syncing, syncAll, refresh, recordsForProject, records } = useAppData();
  const [message, setMessage] = useState<string | null>(null);
  const project = projects.find((p) => p.id === selectedProjectId);
  const pendingSync = records.filter((r) => r.projectId === selectedProjectId && !r.serverId).length;

  const doLogout = async () => {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && !window.confirm("ออกจากระบบ?")) return;
    }
    await logout();
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
        <Text style={{ fontSize: 22, fontWeight: "900", color: Brand.navy }}>อื่นๆ</Text>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: Brand.navy, borderRadius: 20, padding: 16 }}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: Brand.honey, alignItems: "center", justifyContent: "center" }}>
            <IconSymbol size={28} name="person.fill" color={Brand.navy} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: "white", fontWeight: "800", fontSize: 16 }}>{profile.data?.displayName ?? user?.name}</Text>
            <Text style={{ color: "#C9D2EA", fontSize: 12 }}>
              {profile.data ? ROLE_LABELS[profile.data.role] : ""}
              {profile.data?.organization ? ` · ${profile.data.organization}` : ""}
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: 6 }}>
            <Pill icon={<IconSymbol size={13} name={online ? "antenna.radiowaves.left.and.right" : "wifi.slash"} color={online ? "#2F7A2E" : Brand.berry} />} label={online ? "ออนไลน์" : "ออฟไลน์"} tone={online ? "ok" : "bad"} />
          </View>
        </View>

        <SectionCard accent={Brand.honey}>
          <Row
            icon="list.bullet.rectangle"
            title="โครงการสำรวจ"
            subtitle={project ? `${project.name} · ${project.role === "owner" ? "เจ้าของ" : project.role === "researcher" ? "นักวิจัย" : "ผู้สำรวจ"}` : "ยังไม่ได้เลือกโครงการ"}
            onPress={() => router.push("/projects")}
          />
          <Row
            icon="sparkle.magnifyingglass"
            title="ค้นหาความคล้ายด้วยภาพ (VSS)"
            subtitle="เทียบภาพกับรายการที่บันทึกไว้"
            tint={Brand.lavender}
            soft={Brand.lavenderSoft}
            onPress={() => router.push("/vss")}
          />
          <Row
            icon="checkmark.seal.fill"
            title="ตรวจสอบคุณภาพ (QC)"
            subtitle={canReview ? "อนุมัติ / ส่งกลับแก้ไขข้อมูล" : "สำหรับนักวิจัยและเจ้าของโครงการ"}
            tint="#2F7A2E"
            soft={Brand.leafSoft}
            onPress={() => router.push("/review")}
          />
          <Row
            icon="globe"
            title="iNaturalist"
            subtitle="เชื่อมโยง Observation ภายนอก"
            tint="#2F7A2E"
            soft={Brand.leafSoft}
            onPress={() => WebBrowser.openBrowserAsync(`https://www.inaturalist.org/taxa/${encodeURIComponent("Apis")}`)}
          />
        </SectionCard>

        <SectionCard accent={Brand.leaf}>
          <Row
            icon="arrow.clockwise"
            title="ส่งข้อมูลทั้งหมด (Sync)"
            subtitle={pendingSync > 0 ? `รอส่ง ${pendingSync} รายการ` : "ไม่มีรายการค้าง"}
            tint="#2F7A2E"
            soft={Brand.leafSoft}
            onPress={async () => {
              setMessage("กำลังส่งข้อมูล...");
              const outcome = await syncAll();
              await refresh();
              setMessage(outcome.failed ? `สำเร็จ ${outcome.synced} · ล้มเหลว ${outcome.failed}` : `ส่งแล้ว ${outcome.synced} รายการ`);
            }}
            right={syncing ? <Text style={{ color: Brand.slate, fontSize: 12 }}>กำลังส่ง...</Text> : undefined}
          />
          <Row
            icon="square.and.arrow.up"
            title="ส่งออกข้อมูล (CSV / Excel)"
            subtitle={`${recordsForProject.length} รายการ · เปิดได้ใน Excel`}
            tint="#5B44D6"
            soft={Brand.lavenderSoft}
            onPress={async () => {
              const file = await shareRecordsCsv(recordsForProject, project?.name ?? "beebiodata");
              setMessage(`เตรียมไฟล์ ${file} แล้ว`);
            }}
          />
          {message ? <Text style={{ fontSize: 12, color: Brand.navy }}>{message}</Text> : null}
        </SectionCard>

        <SectionCard accent={Brand.berry}>
          <Row
            icon="xmark"
            title="ออกจากระบบ"
            subtitle={profile.data?.organization ?? ""}
            tint={Brand.berry}
            soft={Brand.berrySoft}
            onPress={doLogout}
          />
        </SectionCard>

        <Text style={{ fontSize: 11, color: Brand.slate, textAlign: "center" }}>
          BEE BIO-DATA 2.0 (Phase I) · เก็บ รวบรวม ตรวจสอบ วิเคราะห์ และใช้ประโยชน์
        </Text>
      </ScrollView>
    </ScreenContainer>
  );
}
