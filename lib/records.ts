import AsyncStorage from "@react-native-async-storage/async-storage";


export { summarize, type RecordsSummary, type SurveyRecord } from "@/shared/records";
import type { SurveyRecord } from "@/shared/records";

const RECORDS_KEY = "beebiodata:records:v1";
const PROJECT_KEY = "beebiodata:selectedProject:v1";

export async function loadRecords(): Promise<SurveyRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SurveyRecord[]) : [];
  } catch {
    return [];
  }
}

export async function saveRecords(records: SurveyRecord[]): Promise<void> {
  await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

export async function loadSelectedProject(): Promise<number | null> {
  const raw = await AsyncStorage.getItem(PROJECT_KEY);
  return raw ? Number(raw) : null;
}

export async function saveSelectedProject(id: number | null): Promise<void> {
  if (id == null) await AsyncStorage.removeItem(PROJECT_KEY);
  else await AsyncStorage.setItem(PROJECT_KEY, String(id));
}

export function createLocalId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

