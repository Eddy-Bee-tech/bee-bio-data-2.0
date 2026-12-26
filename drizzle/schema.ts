import {
  double,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Researcher / field user profile chosen after login. */
export const profiles = mysqlTable("profiles", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().unique(),
  displayName: varchar("displayName", { length: 120 }).notNull(),
  organization: varchar("organization", { length: 160 }),
  role: mysqlEnum("role", ["field_user", "researcher"]).default("field_user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Profile = typeof profiles.$inferSelect;

export const projects = mysqlTable("projects", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  description: text("description"),
  joinCode: varchar("joinCode", { length: 12 }).notNull().unique(),
  ownerId: int("ownerId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type Project = typeof projects.$inferSelect;

export const projectMembers = mysqlTable(
  "project_members",
  {
    id: int("id").autoincrement().primaryKey(),
    projectId: int("projectId").notNull(),
    userId: int("userId").notNull(),
    role: mysqlEnum("role", ["owner", "researcher", "field_user"]).default("field_user").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  (t) => [uniqueIndex("project_member_unique").on(t.projectId, t.userId)],
);
export type ProjectMember = typeof projectMembers.$inferSelect;

export const samples = mysqlTable(
  "samples",
  {
    id: int("id").autoincrement().primaryKey(),
    projectId: int("projectId").notNull(),
    userId: int("userId").notNull(),
    localId: varchar("localId", { length: 64 }).notNull(),
    plantSpecies: varchar("plantSpecies", { length: 160 }),
    beeSpecies: varchar("beeSpecies", { length: 160 }),
    beeCategory: varchar("beeCategory", { length: 64 }),
    count: int("count").default(1).notNull(),
    behavior: varchar("behavior", { length: 255 }),
    weather: varchar("weather", { length: 64 }),
    habitat: varchar("habitat", { length: 64 }),
    notes: text("notes"),
    latitude: double("latitude"),
    longitude: double("longitude"),
    accuracy: double("accuracy"),
    placeName: varchar("placeName", { length: 255 }),
    photoKey: varchar("photoKey", { length: 512 }),
    photoUrl: varchar("photoUrl", { length: 512 }),
    imageHash: varchar("imageHash", { length: 32 }),
    status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
    reviewNote: text("reviewNote"),
    reviewedBy: int("reviewedBy"),
    reviewedAt: timestamp("reviewedAt"),
    inatUrl: varchar("inatUrl", { length: 512 }),
    recordedAt: timestamp("recordedAt").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  (t) => [uniqueIndex("sample_project_local_unique").on(t.projectId, t.localId)],
);
export type Sample = typeof samples.$inferSelect;
export type InsertSample = typeof samples.$inferInsert;

export const auditLogs = mysqlTable("audit_logs", {
  id: int("id").autoincrement().primaryKey(),
  sampleId: int("sampleId").notNull(),
  userId: int("userId").notNull(),
  action: varchar("action", { length: 32 }).notNull(),
  note: text("note"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type AuditLog = typeof auditLogs.$inferSelect;
