import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";

import { FieldLabel, ChipGroup, Stepper, TextField } from "@/components/form";
import { ScreenContainer } from "@/components/screen-container";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { SectionCard } from "@/components/ui/kit";
import { Brand } from "@/constants/palette";
import { useAppData } from "@/lib/app-data";
import { computeImageHash } from "@/lib/hash";
import { trpc } from "@/lib/trpc";
import {
  BEHAVIOR_OPTIONS,
  BEE_CATEGORIES,
  HABITAT_OPTIONS,
  PLANT_SUGGESTIONS,
  WEATHER_OPTIONS,
} from "@/shared/domain";

type Gps = { latitude: number | null; longitude: number | null; accuracy: number | null; placeName: string };

const emptyForm = () => ({
  photoUri: null as string | null,
  plantSpecies: "",
  beeSpecies: "",
  beeCategory: "",
  count: 1,
  behavior: [] as string[],
  weather: "",
  habitat: "",
  notes: "",
  inatUrl: "",
  gps: { latitude: null, longitude: null, accuracy: null, placeName: "" } as Gps,
});

type FormState = ReturnType<typeof emptyForm>;

export default function RecordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const editingId = typeof params.id === "string" ? params.id : null;
  const { selectedProjectId, projects, addRecord, updateRecord, records } = useAppData();
  const utils = trpc.useUtils();

  const [form, setForm] = useState<FormState>(emptyForm);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [hashing, setHashing] = useState(false);
  const [imageHash, setImageHash] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const geocode = trpc.map.reverseGeocode.useQuery(
    {
      latitude: form.gps.latitude ?? 0,
      longitude: form.gps.longitude ?? 0,
    },
    { enabled: false, retry: false },
  );

  // Load an existing record for editing.
  useEffect(() => {
    if (!editingId) return;
    const existing = records.find((r) => r.localId === editingId);
    if (!existing) return;
    setForm({
      photoUri: existing.photoUri,
      plantSpecies: existing.plantSpecies,
      beeSpecies: existing.beeSpecies,
      beeCategory: existing.beeCategory,
      count: existing.count,
      behavior: existing.behavior,
      weather: existing.weather,
      habitat: existing.habitat,
      notes: existing.notes,
      inatUrl: existing.inatUrl,
      gps: {
        latitude: existing.latitude,
        longitude: existing.longitude,
        accuracy: existing.accuracy,
        placeName: existing.placeName,
      },
    });
    setImageHash(existing.imageHash);
  }, [editingId, records]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const resolvePlace = async (latitude: number, longitude: number) => {
    try {
      const res = await geocode.refetch();
      if (res.data?.placeName) setForm((f) => ({ ...f, gps: { ...f.gps, placeName: res.data!.placeName! } }));
    } catch {
      // Keep the coordinates without a place label.
    }
  };

  const captureGps = async (manual?: { latitude: number; longitude: number }) => {
    setGpsBusy(true);
    try {
      if (manual) {
        setForm((f) => ({ ...f, gps: { ...f.gps, latitude: manual.latitude, longitude: manual.longitude, accuracy: null } }));
        await resolvePlace(manual.latitude, manual.longitude);
        return;
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setForm((f) => ({ ...f, gps: { ...f.gps, placeName: "ไม่ได้รับสิทธิ์เข้าถึงตำแหน่ง" } }));
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setForm((f) => ({
        ...f,
        gps: {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy ?? null,
          placeName: f.gps.placeName,
        },
      }));
      await resolvePlace(pos.coords.latitude, pos.coords.longitude);
    } catch {
      Alert.alert("ดึงพิกัดไม่สำเร็จ", "ลองอีกครั้งเมื่อสัญญาณ GPS พร้อม");
    } finally {
      setGpsBusy(false);
    }
  };

  // Grab GPS on first open when creating a new record.
  useEffect(() => {
    if (!editingId) captureGps();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePhoto = async (uri: string) => {
    set("photoUri", uri);
    setImageHash(null);
    setHashing(true);
    try {
      setImageHash(await computeImageHash(uri));
    } catch {
      setImageHash(null);
    } finally {
      setHashing(false);
    }
  };

  const pickImage = async (source: "camera" | "library") => {
    try {
      if (source === "camera") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          if (Platform.OS !== "web") Alert.alert("ต้องอนุญาตกล้อง", "กรุณาอนุญาตการเข้าถึงกล้องในการตั้งค่า");
          return;
        }
        const res = await ImagePicker.launchCameraAsync({ quality: 0.85, mediaTypes: ["images"] });
        if (!res.canceled && res.assets[0]) await handlePhoto(res.assets[0].uri);
      } else {
        const res = await ImagePicker.launchImageLibraryAsync({ quality: 0.85, mediaTypes: ["images"], allowsMultipleSelection: false });
        if (!res.canceled && res.assets[0]) await handlePhoto(res.assets[0].uri);
      }
    } catch {
      Alert.alert("เปิดภาพไม่สำเร็จ", "ลองเลือกภาพใหม่จากคลังภาพ");
    }
  };

  const reset = () => {
    setForm(emptyForm());
    setImageHash(null);
    setTimeout(() => captureGps(), 50);
  };

  const save = async () => {
    if (!selectedProjectId) {
      Alert.alert("ยังไม่ได้เลือกโครงการ", "ตั้งค่าโครงการก่อนบันทึกข้อมูล");
      router.push("/projects");
      return;
    }
    if (!form.photoUri && !form.beeSpecies && !form.plantSpecies) {
      Alert.alert("ข้อมูลยังไม่พอ", "อย่างน้อยควรมีภาพถ่าย หรือระบุชนิดผึ้ง/พืชอาหาร");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        projectId: selectedProjectId,
        photoUri: form.photoUri,
        imageHash,
        plantSpecies: form.plantSpecies.trim(),
        beeSpecies: form.beeSpecies.trim(),
        beeCategory: form.beeCategory,
        count: form.count,
        behavior: form.behavior,
        weather: form.weather,
        habitat: form.habitat,
        notes: form.notes.trim(),
        inatUrl: form.inatUrl.trim(),
        latitude: form.gps.latitude,
        longitude: form.gps.longitude,
        accuracy: form.gps.accuracy,
        placeName: form.gps.placeName,
      };
      if (editingId) {
        await updateRecord(editingId, payload);
        await utils.profile.get.invalidate();
        router.back();
        return;
      }
      await addRecord({ ...payload, recordedAt: new Date().toISOString() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setSavedMsg("บันทึกแล้ว — เก็บไว้ในเครื่อง ส่งขึ้นเซิร์ฟเวอร์ได้จากแท็บสำรวจ");
      reset();
    } finally {
      setSaving(false);
      if (!editingId) router.replace("/(tabs)/records");
    }
  };

  const toggleBehavior = (value: string) =>
    setForm((f) => ({
      ...f,
      behavior: f.behavior.includes(value) ? f.behavior.filter((b) => b !== value) : [...f.behavior, value],
    }));

  if (!selectedProjectId) {
    return (
      <ScreenContainer>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 }}>
          <IconSymbol size={44} name="camera.fill" color={Brand.honeyDeep} />
          <Text style={{ fontSize: 18, fontWeight: "800", color: Brand.navy, textAlign: "center" }}>
            ตั้งค่าโครงการก่อนเริ่มสำรวจ
          </Text>
          <Text style={{ color: Brand.slate, textAlign: "center" }}>
            นักวิจัยสร้างโครงการใหม่ และส่งรหัสให้ผู้สำรวจกรอกเข้าร่วม
          </Text>
          <Pressable
            onPress={() => router.push("/projects")}
            style={{ backgroundColor: Brand.navy, borderRadius: 16, paddingHorizontal: 22, paddingVertical: 13 }}
          >
            <Text style={{ color: Brand.honey, fontWeight: "800" }}>ไปที่ตั้งค่าโครงการ</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  const project = projects.find((p) => p.id === selectedProjectId);
  const hasGps = form.gps.latitude != null && form.gps.longitude != null;

  return (
    <ScreenContainer>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 22, fontWeight: "900", color: Brand.navy }}>
                {editingId ? "แก้ไขตัวอย่าง" : "บันทึกตัวอย่าง"}
              </Text>
              <Text style={{ color: Brand.slate, fontSize: 12 }}>โครงการ: {project?.name ?? "-"}</Text>
            </View>
            {editingId ? (
              <Pressable onPress={() => router.back()}>
                <Text style={{ color: Brand.honeyDeep, fontWeight: "700" }}>ยกเลิก</Text>
              </Pressable>
            ) : null}
          </View>

          {/* Photo */}
          <View
            style={{
              height: 220,
              borderRadius: 22,
              backgroundColor: "#FFF4D6",
              borderWidth: 2,
              borderStyle: "dashed",
              borderColor: "#E6CF8E",
              overflow: "hidden",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {form.photoUri ? (
              <Image source={form.photoUri} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            ) : (
              <View style={{ alignItems: "center", gap: 6 }}>
                <IconSymbol size={40} name="camera.fill" color={Brand.honeyDeep} />
                <Text style={{ color: Brand.slate }}>ถ่ายภาพผึ้ง/พืชอาหารในจุดสำรวจ</Text>
              </View>
            )}
            {hashing ? (
              <View style={{ position: "absolute", bottom: 8, left: 8, backgroundColor: "#14213DCC", borderRadius: 10, padding: 6 }}>
                <Text style={{ color: "white", fontSize: 11 }}>กำลังวิเคราะห์ภาพ...</Text>
              </View>
            ) : imageHash ? (
              <View style={{ position: "absolute", bottom: 8, left: 8, backgroundColor: "#14213DCC", borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ color: Brand.honey, fontSize: 11, fontWeight: "700" }}>พร้อม VSS · #{imageHash.slice(0, 6)}</Text>
              </View>
            ) : null}
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable
              onPress={() => pickImage("camera")}
              style={({ pressed }) => ({
                flex: 1,
                flexDirection: "row",
                gap: 8,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: Brand.navy,
                borderRadius: 16,
                paddingVertical: 13,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <IconSymbol size={20} name="camera.fill" color={Brand.honey} />
              <Text style={{ color: Brand.honey, fontWeight: "800" }}>ถ่ายภาพ</Text>
            </Pressable>
            <Pressable
              onPress={() => pickImage("library")}
              style={({ pressed }) => ({
                flex: 1,
                flexDirection: "row",
                gap: 8,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: "white",
                borderWidth: 1,
                borderColor: "#EADFBF",
                borderRadius: 16,
                paddingVertical: 13,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <IconSymbol size={20} name="photo.on.rectangle" color={Brand.navy} />
              <Text style={{ color: Brand.navy, fontWeight: "800" }}>คลังภาพ</Text>
            </Pressable>
          </View>

          {/* GPS */}
          <SectionCard accent={Brand.leaf}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <IconSymbol size={22} name="location.fill" color={Brand.leaf} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "800", color: Brand.navy }}>พิกัดพื้นที่ (GPS)</Text>
                {gpsBusy ? (
                  <Text style={{ color: Brand.slate, fontSize: 12 }}>กำลังค้นหาตำแหน่ง...</Text>
                ) : hasGps ? (
                  <Text style={{ color: Brand.navy, fontSize: 12 }}>
                    {form.gps.latitude!.toFixed(5)}, {form.gps.longitude!.toFixed(5)}
                    {form.gps.accuracy != null ? ` · ±${Math.round(form.gps.accuracy)} ม.` : ""}
                  </Text>
                ) : (
                  <Text style={{ color: Brand.berry, fontSize: 12 }}>{form.gps.placeName || "ยังไม่มีพิกัด"}</Text>
                )}
                {form.gps.placeName ? <Text style={{ color: Brand.slate, fontSize: 12 }}>{form.gps.placeName}</Text> : null}
              </View>
              <Pressable
                onPress={() => captureGps()}
                style={({ pressed }) => ({ backgroundColor: Brand.leafSoft, borderRadius: 12, padding: 10, opacity: pressed ? 0.7 : 1 })}
              >
                <IconSymbol size={20} name="location.fill" color="#2F7A2E" />
              </Pressable>
            </View>
            {hasGps ? (
              <Text style={{ fontSize: 11, color: Brand.slate }}>
                แตะปุ่มเพื่อรับพิกัดใหม่ หรือแก้ไขพิกัดด้านล่าง
              </Text>
            ) : null}
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="ละติจูด"
                  value={form.gps.latitude != null ? String(form.gps.latitude) : ""}
                  keyboardType="numeric"
                  autoCapitalize="none"
                  onChangeText={(t) => {
                    const n = parseFloat(t);
                    setForm((f) => ({ ...f, gps: { ...f.gps, latitude: Number.isFinite(n) ? n : null } }));
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label="ลองจิจูด"
                  value={form.gps.longitude != null ? String(form.gps.longitude) : ""}
                  keyboardType="numeric"
                  autoCapitalize="none"
                  onChangeText={(t) => {
                    const n = parseFloat(t);
                    setForm((f) => ({ ...f, gps: { ...f.gps, longitude: Number.isFinite(n) ? n : null } }));
                  }}
                />
              </View>
            </View>
            <TextField
              label="จังหวัด / แหล่งที่อยู่"
              value={form.gps.placeName}
              onChangeText={(t) => setForm((f) => ({ ...f, gps: { ...f.gps, placeName: t } }))}
              placeholder="เช่น สวนลำไย จ.จันทบุรี"
            />
          </SectionCard>

          {/* Plant */}
          <SectionCard accent={Brand.honey}>
            <TextField
              label="พืชอาหาร / พืชดอก"
              hint="แตะเพื่อเลือก หรือพิมพ์ชื่อชนิดพืช"
              value={form.plantSpecies}
              onChangeText={(t) => set("plantSpecies", t)}
              placeholder="เช่น ลำไย (Dimocarpus longan)"
            />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {PLANT_SUGGESTIONS.map((p) => (
                <Pressable
                  key={p}
                  onPress={() => set("plantSpecies", form.plantSpecies === p ? "" : p)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: 999,
                    backgroundColor: form.plantSpecies === p ? Brand.leaf : Brand.leafSoft,
                  }}
                >
                  <Text style={{ color: form.plantSpecies === p ? "white" : "#2F7A2E", fontWeight: "600", fontSize: 13 }}>{p}</Text>
                </Pressable>
              ))}
            </View>
          </SectionCard>

          {/* Bee */}
          <SectionCard accent={Brand.navy}>
            <ChipGroup
              label="ชนิดผึ้ง / หมวดหมู่"
              options={BEE_CATEGORIES}
              selected={form.beeCategory ? [form.beeCategory] : []}
              onToggle={(v) => set("beeCategory", form.beeCategory === v ? "" : v)}
            />
            <TextField
              label="ชื่อวิทยาศาสตร์ / ชื่อสามัญ (ถ้าทราบ)"
              value={form.beeSpecies}
              onChangeText={(t) => set("beeSpecies", t)}
              placeholder="เช่น Tetragonula laeviceps"
              autoCapitalize="words"
            />
            <FieldLabel label="จำนวนที่พบ (ตัว/รัง)" />
            <Stepper value={form.count} onChange={(n) => set("count", n)} />
          </SectionCard>

          {/* Context */}
          <SectionCard accent={Brand.lavender}>
            <ChipGroup label="พฤติกรรม" hint="เลือกได้หลายอย่าง" options={BEHAVIOR_OPTIONS} selected={form.behavior} onToggle={toggleBehavior} multiple />
            <ChipGroup
              label="สภาพอากาศ"
              options={WEATHER_OPTIONS}
              selected={form.weather ? [form.weather] : []}
              onToggle={(v) => set("weather", form.weather === v ? "" : v)}
            />
            <ChipGroup
              label="แหล่งที่อยู่ / แปลง"
              options={HABITAT_OPTIONS}
              selected={form.habitat ? [form.habitat] : []}
              onToggle={(v) => set("habitat", form.habitat === v ? "" : v)}
            />
            <TextField label="หมายเหตุ" value={form.notes} onChangeText={(t) => set("notes", t)} multiline placeholder="สภาพรัง ดอกพืช ช่วงเวลาที่พบ ฯลฯ" />
            <TextField
              label="ลิงก์ iNaturalist (ถ้ามี)"
              value={form.inatUrl}
              onChangeText={(t) => set("inatUrl", t)}
              placeholder="https://www.inaturalist.org/observations/..."
              keyboardType="url"
              autoCapitalize="none"
            />
          </SectionCard>

          {savedMsg ? <Text style={{ color: "#2F7A2E", textAlign: "center", fontWeight: "700" }}>{savedMsg}</Text> : null}

          <Pressable
            onPress={save}
            disabled={saving}
            style={({ pressed }) => ({
              backgroundColor: Brand.honey,
              borderRadius: 18,
              paddingVertical: 16,
              alignItems: "center",
              opacity: saving ? 0.6 : pressed ? 0.85 : 1,
              borderWidth: 2,
              borderColor: Brand.navy,
            })}
          >
            {saving ? (
              <ActivityIndicator color={Brand.navy} />
            ) : (
              <Text style={{ color: Brand.navy, fontWeight: "900", fontSize: 16 }}>
                {editingId ? "บันทึกการแก้ไข" : "บันทึกข้อมูล (ทำงานได้แม้ไม่มีเน็ต)"}
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}
