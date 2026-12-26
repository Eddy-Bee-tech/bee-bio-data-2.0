/**
 * Domain vocabulary shared by client and server for BEE BIO-DATA 2.0.
 */

export const BEE_CATEGORIES = [
  "ผึ้งพันธุ์",
  "ผึ้งโพรง",
  "ผึ้งมิ้ม",
  "ผึ้งหลวง",
  "ผึ้งชันโรง",
  "ผึ้งป่า",
  "แมลงผสมเกสรอื่น ๆ",
] as const;
export type BeeCategory = (typeof BEE_CATEGORIES)[number];

export const PLANT_SUGGESTIONS = [
  "ลำไย",
  "ลิ้นจี่",
  "เงาะ",
  "มะพร้าว",
  "ทานตะวัน",
  "ฟักทอง",
  "แดงโม",
  "กาแฟ",
  "สะเดา",
  "ชมพู่",
  "ฝรั่ง",
  "ทุเรียน",
] as const;

export const BEHAVIOR_OPTIONS = [
  "ดูดน้ำหวาน",
  "เก็บละอองเกสร",
  "เข้าดอก",
  "บินวน",
  "พักผ่อน",
  "กลับรัง",
  "ผสมพันธุ์",
] as const;

export const WEATHER_OPTIONS = ["แดดจัด", "แดดรำไร", "เมฆมาก", "ฝนตกปรอย ๆ", "ฝนตก", "หลังฝน"] as const;

export const HABITAT_OPTIONS = [
  "สวนผลไม้",
  "ไร่/แปลงเกษตร",
  "ทุ่งหญ้า",
  "ป่าธรรมชาติ",
  "ริมน้ำ",
  "ชุมชน/เมือง",
] as const;

export const USER_ROLES = ["field_user", "researcher"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  field_user: "ผู้สำรวจ / นักศึกษา",
  researcher: "นักวิจัย / ผู้ดูแล",
};

export const SAMPLE_STATUSES = ["local", "pending", "approved", "rejected"] as const;
export type SampleStatus = (typeof SAMPLE_STATUSES)[number];

export const STATUS_LABELS: Record<SampleStatus, string> = {
  local: "ฉบับร่างในเครื่อง",
  pending: "รอตรวจสอบ",
  approved: "ตรวจสอบแล้ว",
  rejected: "ต้องแก้ไข",
};

export type MemberRole = "owner" | "researcher" | "field_user";

export const MEMBER_ROLE_LABELS: Record<MemberRole, string> = {
  owner: "เจ้าของโครงการ",
  researcher: "นักวิจัย",
  field_user: "ผู้สำรวจ",
};

/** Convert a 64-bit hex hash to bigint-safe Hamming distance. */
export function hammingDistance(a: string, b: string): number {
  if (a.length !== 16 || b.length !== 16) return 64;
  let dist = 0;
  for (let i = 0; i < 16; i += 1) {
    let x = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (x) {
      dist += x & 1;
      x >>= 1;
    }
  }
  return dist;
}

export function similarityPercent(a: string, b: string): number {
  return Math.round(((64 - hammingDistance(a, b)) / 64) * 1000) / 10;
}

/** Approximate Thai province lookup is not bundled; use nearest known site instead. */
export function generateJoinCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i += 1) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}
