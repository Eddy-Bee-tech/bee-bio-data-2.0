import type { SampleStatus } from "./domain";

export type SurveyRecord = {
  localId: string;
  projectId: number;
  /** Status relative to the server: local = not synced yet. */
  status: SampleStatus;
  serverId: number | null;
  reviewNote: string | null;
  photoUri: string | null;
  photoUrl: string | null;
  imageHash: string | null;
  plantSpecies: string;
  beeSpecies: string;
  beeCategory: string;
  count: number;
  behavior: string[];
  weather: string;
  habitat: string;
  notes: string;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  placeName: string;
  inatUrl: string;
  recordedAt: string;
  syncError: string | null;
};

export type RecordsSummary = {
  total: number;
  species: number;
  sites: number;
  photos: number;
  approved: number;
  pending: number;
  rejected: number;
  local: number;
  withGps: number;
  plantWithGpsPct: number;
};

export function summarize(records: SurveyRecord[]): RecordsSummary {
  const species = new Set<string>();
  const sites = new Set<string>();
  let approved = 0;
  let pending = 0;
  let rejected = 0;
  let local = 0;
  let photos = 0;
  let withGps = 0;
  let plantTotal = 0;
  let plantWithGps = 0;
  for (const r of records) {
    if (r.beeSpecies.trim()) species.add(r.beeSpecies.trim().toLowerCase());
    if (r.plantSpecies.trim()) species.add(`p:${r.plantSpecies.trim().toLowerCase()}`);
    if (r.latitude != null && r.longitude != null) {
      sites.add(`${r.latitude.toFixed(3)},${r.longitude.toFixed(3)}`);
      withGps += 1;
    }
    if (r.photoUri || r.photoUrl) photos += 1;
    if (r.plantSpecies.trim()) {
      plantTotal += 1;
      if (r.latitude != null && r.longitude != null) plantWithGps += 1;
    }
    if (r.status === "approved") approved += 1;
    else if (r.status === "rejected") rejected += 1;
    else if (r.status === "pending") pending += 1;
    else local += 1;
  }
  return {
    total: records.length,
    species: species.size,
    sites: sites.size,
    photos,
    approved,
    pending,
    rejected,
    local,
    withGps,
    plantWithGpsPct: plantTotal === 0 ? 0 : Math.round((plantWithGps / plantTotal) * 100),
  };
}
