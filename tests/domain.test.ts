import { describe, expect, it } from "vitest";

import { dHashFromPixels } from "../shared/phash";
import { recordsToCsv } from "../shared/csv";
import { summarize, type SurveyRecord } from "../shared/records";
import { hammingDistance, similarityPercent } from "../shared/domain";

function makeRecord(patch: Partial<SurveyRecord>): SurveyRecord {
  return {
    localId: Math.random().toString(36).slice(2),
    projectId: 1,
    status: "local",
    serverId: null,
    reviewNote: null,
    photoUri: null,
    photoUrl: null,
    imageHash: null,
    plantSpecies: "",
    beeSpecies: "",
    beeCategory: "",
    count: 1,
    behavior: [],
    weather: "",
    habitat: "",
    notes: "",
    latitude: null,
    longitude: null,
    accuracy: null,
    placeName: "",
    inatUrl: "",
    recordedAt: new Date("2026-01-01T08:00:00Z").toISOString(),
    syncError: null,
    ...patch,
  };
}

describe("dHash", () => {
  it("encodes 64 horizontal comparisons as 16 hex chars", () => {
    const width = 9;
    const height = 8;
    const data = new Uint8Array(width * height * 4);
    // Gradient decreasing to the right: every left pixel is brighter than its right neighbour.
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const v = 255 - x * 28;
        const i = (y * width + x) * 4;
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
      }
    }
    expect(dHashFromPixels(data, width, height)).toBe("ffffffffffffffff");

    data.fill(0);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = data[i + 1] = data[i + 2] = 128;
      data[i + 3] = 255;
    }
    expect(dHashFromPixels(data, width, height)).toBe("0000000000000000");
  });
});

describe("similarity", () => {
  it("computes Hamming distance and percentage", () => {
    expect(hammingDistance("0000000000000000", "000000000000000f")).toBe(4);
    expect(similarityPercent("0000000000000000", "000000000000000f")).toBe(93.8);
    expect(similarityPercent("abcdef0123456789", "abcdef0123456789")).toBe(100);
    expect(hammingDistance("short", "abcdef0123456789")).toBe(64);
  });
});

describe("summarize", () => {
  it("counts records, species, sites, photos and review status", () => {
    const records = [
      makeRecord({ beeSpecies: "Apis dorsata", plantSpecies: "ลำไย", latitude: 18.79, longitude: 98.99, photoUri: "a.jpg", status: "approved" }),
      makeRecord({ beeSpecies: "apis dorsata", plantSpecies: "ลำไย", latitude: 18.79001, longitude: 98.99001, status: "pending" }),
      makeRecord({ beeSpecies: "Tetragonula laeviceps", plantSpecies: "กาแฟ", status: "rejected" }),
    ];
    const s = summarize(records);
    expect(s.total).toBe(3);
    expect(s.species).toBe(4); // apis dorsata, tetragonula, p:ลำไย, p:กาแฟ
    expect(s.sites).toBe(1);
    expect(s.photos).toBe(1);
    expect(s.approved).toBe(1);
    expect(s.pending).toBe(1);
    expect(s.rejected).toBe(1);
    expect(s.plantWithGpsPct).toBe(67);
  });
});

describe("CSV export", () => {
  it("writes a BOM, header row and escapes commas and quotes", () => {
    const csv = recordsToCsv([
      makeRecord({ beeSpecies: "Apis, mellifera", notes: 'รัง "ใหญ่"', latitude: 13.75, longitude: 100.5 }),
    ]);
    expect(csv.startsWith("\uFEFFrecord_id,")).toBe(true);
    expect(csv).toContain('"Apis, mellifera"');
    expect(csv).toContain('"รัง ""ใหญ่"""');
    expect(csv).toContain("13.750000,100.500000");
  });
});
