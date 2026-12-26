import { STATUS_LABELS } from "./domain";
import type { SurveyRecord } from "./records";

const HEADERS = [
  "record_id",
  "recorded_at",
  "status",
  "plant_species",
  "bee_species",
  "bee_category",
  "count",
  "behavior",
  "weather",
  "habitat",
  "latitude",
  "longitude",
  "accuracy_m",
  "place",
  "notes",
  "photo_url",
  "image_hash",
  "inaturalist_url",
  "review_note",
];

function escapeCell(value: unknown): string {
  if (value == null) return "";
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

/** CSV with a UTF-8 BOM so Excel reads Thai correctly. */
export function recordsToCsv(records: SurveyRecord[]): string {
  const lines = [HEADERS.join(",")];
  for (const r of records) {
    lines.push(
      [
        r.serverId ?? r.localId,
        new Date(r.recordedAt).toISOString(),
        STATUS_LABELS[r.status],
        r.plantSpecies,
        r.beeSpecies,
        r.beeCategory,
        r.count,
        r.behavior.join("; "),
        r.weather,
        r.habitat,
        r.latitude?.toFixed(6) ?? "",
        r.longitude?.toFixed(6) ?? "",
        r.accuracy != null ? Math.round(r.accuracy) : "",
        r.placeName,
        r.notes,
        r.photoUrl ?? "",
        r.imageHash ?? "",
        r.inatUrl,
        r.reviewNote ?? "",
      ]
        .map(escapeCell)
        .join(","),
    );
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
