import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditLogs, profiles, projectMembers, projects, samples, users } from "../drizzle/schema";
import { appRouter } from "../server/routers";
import type { TrpcContext } from "../server/_core/context";

/**
 * End-to-end flow through the real tRPC router and managed database:
 * researcher creates a project → field user joins → syncs a sample with photo →
 * VSS search → field user cannot review → researcher approves → audit trail.
 * All rows created here use the QA_TEST_PREFIX and are removed afterwards.
 */
const PREFIX = "qa-itest-";
const hasDb = Boolean(process.env.DATABASE_URL);

function makeCtx(user: TrpcContext["user"]): TrpcContext {
  return {
    user,
    req: { headers: {}, protocol: "http", get: () => undefined } as unknown as TrpcContext["req"],
    res: {
      cookie: () => undefined,
      clearCookie: () => undefined,
    } as unknown as TrpcContext["res"],
  };
}

// 1x1 PNG
const PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe.skipIf(!hasDb)("sample sync, VSS and review flow", () => {
  let db: any;
  let researcher: TrpcContext["user"];
  let fieldUser: TrpcContext["user"];
  let outsider: TrpcContext["user"];
  let projectId: number;
  let joinCode: string;
  let sampleId: number;

  beforeAll(async () => {
    const { getDb } = await import("../server/db");
    db = await getDb();
    expect(db).toBeTruthy();
    const now = new Date();
    for (const openId of [`${PREFIX}researcher`, `${PREFIX}field`, `${PREFIX}outsider`]) {
      await db.insert(users).values({ openId, name: openId, lastSignedIn: now });
    }
    const rows = await db.select().from(users).where(like(users.openId, `${PREFIX}%`));
    researcher = rows.find((r: any) => r.openId === `${PREFIX}researcher`);
    fieldUser = rows.find((r: any) => r.openId === `${PREFIX}field`);
    outsider = rows.find((r: any) => r.openId === `${PREFIX}outsider`);
  });

  afterAll(async () => {
    if (!db) return;
    const userIds = [researcher?.id, fieldUser?.id, outsider?.id].filter(Boolean) as number[];
    const projectRows = await db.select().from(projects).where(like(projects.name, `${PREFIX}%`));
    const projectIds = projectRows.map((p: any) => p.id);
    if (projectIds.length) {
      const sampleRows = await db.select().from(samples).where(inArray(samples.projectId, projectIds));
      const sampleIds = sampleRows.map((s: any) => s.id);
      if (sampleIds.length) await db.delete(auditLogs).where(inArray(auditLogs.sampleId, sampleIds));
      await db.delete(samples).where(inArray(samples.projectId, projectIds));
      await db.delete(projectMembers).where(inArray(projectMembers.projectId, projectIds));
      await db.delete(projects).where(inArray(projects.id, projectIds));
    }
    if (userIds.length) {
      await db.delete(profiles).where(inArray(profiles.userId, userIds));
      await db.delete(users).where(inArray(users.id, userIds));
    }
  });

  it("lets a researcher create a project and a field user join by code", async () => {
    const researcherCaller = appRouter.createCaller(makeCtx(researcher));
    const created = await researcherCaller.project.create({ name: `${PREFIX}สวนลำไย`, description: null });
    projectId = created.id;
    const list = await researcherCaller.project.list();
    const mine = list.find((p: any) => p.id === projectId)!;
    expect(mine.role).toBe("owner");
    joinCode = mine.joinCode;
    expect(joinCode).toMatch(/^[A-Z2-9]{6}$/);

    const fieldCaller = appRouter.createCaller(makeCtx(fieldUser));
    const joined = await fieldCaller.project.join({ code: joinCode.toLowerCase() });
    expect(joined.id).toBe(projectId);
  });

  it("syncs a sample with a photo and returns server review state", async () => {
    const fieldCaller = appRouter.createCaller(makeCtx(fieldUser));
    const res = await fieldCaller.sample.sync({
      projectId,
      localId: "loc-0001",
      plantSpecies: "ลำไย",
      beeSpecies: "Apis dorsata",
      beeCategory: "ผึ้งป่า",
      count: 3,
      behavior: "ดูดน้ำหวาน",
      weather: "แดดจัด",
      habitat: "สวนผลไม้",
      notes: null,
      latitude: 12.6,
      longitude: 102.1,
      accuracy: 8,
      placeName: "จันทบุรี",
      imageHash: "abcdef0123456789",
      inatUrl: null,
      recordedAt: new Date(),
      photoBase64: PNG,
      contentType: "image/png",
    });
    sampleId = res.serverId;
    expect(res.status).toBe("pending");
    expect(res.photoUrl).toContain("/manus-storage/public/samples/");

    // Re-sync is an upsert, not a duplicate.
    const again = await fieldCaller.sample.sync({
      projectId,
      localId: "loc-0001",
      plantSpecies: "ลำไย",
      beeSpecies: "Apis dorsata",
      beeCategory: "ผึ้งป่า",
      count: 4,
      behavior: null,
      weather: null,
      habitat: null,
      notes: null,
      latitude: 12.6,
      longitude: 102.1,
      accuracy: null,
      placeName: null,
      imageHash: "abcdef0123456789",
      inatUrl: null,
      recordedAt: new Date(),
      photoBase64: null,
      contentType: "image/png",
    });
    expect(again.serverId).toBe(sampleId);
    const list = await fieldCaller.sample.list({ projectId });
    expect(list.filter((s: any) => s.localId === "loc-0001")).toHaveLength(1);
  });

  it("finds similar images with VSS ranking", async () => {
    const caller = appRouter.createCaller(makeCtx(fieldUser));
    const hits = await caller.vss.search({ projectId, hash: "abcdef012345678e", limit: 5 });
    expect(hits[0]?.serverId).toBe(sampleId);
    expect(hits[0]?.similarity).toBe(95.3);
  });

  it("blocks non-members and lets only reviewers decide", async () => {
    const outsiderCaller = appRouter.createCaller(makeCtx(outsider));
    await expect(outsiderCaller.sample.list({ projectId })).rejects.toThrow(/ไม่ได้เป็นสมาชิก/);

    const fieldCaller = appRouter.createCaller(makeCtx(fieldUser));
    await expect(fieldCaller.sample.review({ sampleId, decision: "approved", note: null })).rejects.toThrow(/เฉพาะนักวิจัย/);

    const researcherCaller = appRouter.createCaller(makeCtx(researcher));
    await researcherCaller.sample.review({ sampleId, decision: "approved", note: "ตรวจแล้ว" });
    const { sample, audit } = await researcherCaller.sample.get({ id: sampleId });
    expect(sample.status).toBe("approved");
    expect(sample.reviewNote).toBe("ตรวจแล้ว");
    expect(audit.map((a: any) => a.action)).toEqual(["approved", "created"]);

    // After rejection + re-sync the sample goes back to review.
    await researcherCaller.sample.review({ sampleId, decision: "rejected", note: "แก้พิกัด" });
    const res = await fieldCaller.sample.sync({
      projectId,
      localId: "loc-0001",
      plantSpecies: "ลำไย",
      beeSpecies: "Apis dorsata",
      beeCategory: "ผึ้งป่า",
      count: 4,
      behavior: null,
      weather: null,
      habitat: null,
      notes: null,
      latitude: 12.61,
      longitude: 102.11,
      accuracy: null,
      placeName: null,
      imageHash: "abcdef0123456789",
      inatUrl: null,
      recordedAt: new Date(),
      photoBase64: null,
      contentType: "image/png",
    });
    expect(res.status).toBe("pending");
    expect(res.reviewNote).toBeNull();
  });
});
