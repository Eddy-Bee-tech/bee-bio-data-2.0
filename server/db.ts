import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  auditLogs,
  InsertSample,
  InsertUser,
  profiles,
  projectMembers,
  projects,
  samples,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch {
      console.warn("[Database] Failed to connect");
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user");
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}


/* ------------------------------------------------------------------ */
/* BEE BIO-DATA domain queries                                         */
/* ------------------------------------------------------------------ */

async function requireDb() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db;
}

export async function getProfile(userId: number) {
  const db = await requireDb();
  const rows = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
  return rows[0] ?? null;
}

export async function upsertProfile(input: {
  userId: number;
  displayName: string;
  organization: string | null;
  role: "field_user" | "researcher";
}) {
  const db = await requireDb();
  await db
    .insert(profiles)
    .values(input)
    .onDuplicateKeyUpdate({
      set: {
        displayName: input.displayName,
        organization: input.organization,
        role: input.role,
      },
    });
  return getProfile(input.userId);
}

export async function listProjectsForUser(userId: number) {
  const db = await requireDb();
  const memberships = await db.select().from(projectMembers).where(eq(projectMembers.userId, userId));
  if (memberships.length === 0) return [];
  const ids = memberships.map((m) => m.projectId);
  const rows = await db.select().from(projects).where(inArray(projects.id, ids));
  const counts = await db
    .select({ projectId: samples.projectId, total: sql<number>`count(*)` })
    .from(samples)
    .where(inArray(samples.projectId, ids))
    .groupBy(samples.projectId);
  const countMap = new Map(counts.map((c) => [c.projectId, Number(c.total)]));
  return rows.map((p) => ({
    ...p,
    role: memberships.find((m) => m.projectId === p.id)!.role,
    sampleCount: countMap.get(p.id) ?? 0,
  }));
}

export async function createProject(input: {
  name: string;
  description: string | null;
  joinCode: string;
  ownerId: number;
}) {
  const db = await requireDb();
  const result = await db.insert(projects).values(input).$returningId();
  const projectId = result[0].id;
  await db.insert(projectMembers).values({ projectId, userId: input.ownerId, role: "owner" });
  return projectId;
}

export async function joinProjectByCode(userId: number, code: string, role: "field_user" | "researcher") {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(projects)
    .where(eq(projects.joinCode, code.trim().toUpperCase()))
    .limit(1);
  const project = rows[0];
  if (!project) return null;
  await db
    .insert(projectMembers)
    .values({ projectId: project.id, userId, role: project.ownerId === userId ? "owner" : role })
    .onDuplicateKeyUpdate({ set: { projectId: project.id } });
  return project;
}

export async function getMembership(userId: number, projectId: number) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(projectMembers)
    .where(and(eq(projectMembers.userId, userId), eq(projectMembers.projectId, projectId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function listProjectMembers(projectId: number) {
  const db = await requireDb();
  return db
    .select({
      userId: projectMembers.userId,
      role: projectMembers.role,
      name: users.name,
      displayName: profiles.displayName,
      organization: profiles.organization,
    })
    .from(projectMembers)
    .leftJoin(users, eq(users.id, projectMembers.userId))
    .leftJoin(profiles, eq(profiles.userId, projectMembers.userId))
    .where(eq(projectMembers.projectId, projectId));
}

export async function upsertSample(input: InsertSample) {
  const db = await requireDb();
  const { projectId, localId, userId, ...fields } = input;
  const existing = await db
    .select()
    .from(samples)
    .where(and(eq(samples.projectId, projectId), eq(samples.localId, localId)))
    .limit(1);
  const current = existing[0];
  if (current) {
    // Owner keeps the record. A rejected sample that is edited goes back to review.
    const resetReview = current.status === "rejected" && current.userId === userId;
    await db
      .update(samples)
      .set({
        ...fields,
        status: resetReview ? "pending" : current.status,
        reviewNote: resetReview ? null : current.reviewNote,
        reviewedBy: resetReview ? null : current.reviewedBy,
        reviewedAt: resetReview ? null : current.reviewedAt,
      })
      .where(eq(samples.id, current.id));
    return {
      id: current.id,
      status: resetReview ? ("pending" as const) : current.status,
      reviewNote: resetReview ? null : current.reviewNote,
    };
  }
  const result = await db.insert(samples).values(input).$returningId();
  const id = result[0].id;
  await db.insert(auditLogs).values({ sampleId: id, userId, action: "created", note: null });
  return { id, status: "pending" as const, reviewNote: null };
}

export async function getSample(id: number) {
  const db = await requireDb();
  const rows = await db.select().from(samples).where(eq(samples.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function listSamples(projectId: number) {
  const db = await requireDb();
  return db.select().from(samples).where(eq(samples.projectId, projectId)).orderBy(desc(samples.recordedAt));
}

export async function reviewSample(input: {
  sampleId: number;
  reviewerId: number;
  decision: "approved" | "rejected";
  note: string | null;
}) {
  const db = await requireDb();
  await db
    .update(samples)
    .set({
      status: input.decision,
      reviewNote: input.note,
      reviewedBy: input.reviewerId,
      reviewedAt: new Date(),
    })
    .where(eq(samples.id, input.sampleId));
  await db
    .insert(auditLogs)
    .values({ sampleId: input.sampleId, userId: input.reviewerId, action: input.decision, note: input.note });
}

export async function listAudit(sampleId: number) {
  const db = await requireDb();
  return db.select().from(auditLogs).where(eq(auditLogs.sampleId, sampleId)).orderBy(desc(auditLogs.createdAt));
}
