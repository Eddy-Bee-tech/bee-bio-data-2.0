import { TRPCError } from "@trpc/server";
import { z } from "zod";

import { generateJoinCode, similarityPercent, type MemberRole } from "../shared/domain";
import { getSessionCookieName, getSessionCookieOptions } from "./_core/cookies";
import { ENV } from "./_core/env";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { storagePut } from "./storage";

const MAX_PHOTO_BYTES = 6 * 1024 * 1024;
const HASH_RE = /^[0-9a-f]{16}$/;

async function requireMembership(userId: number, projectId: number) {
  const membership = await db.getMembership(userId, projectId);
  if (!membership) {
    throw new TRPCError({ code: "FORBIDDEN", message: "คุณไม่ได้เป็นสมาชิกของโครงการนี้" });
  }
  return membership;
}

async function requireReviewer(userId: number, projectId: number) {
  const membership = await requireMembership(userId, projectId);
  if (membership.role !== "owner" && membership.role !== "researcher") {
    throw new TRPCError({ code: "FORBIDDEN", message: "เฉพาะนักวิจัยหรือเจ้าของโครงการเท่านั้น" });
  }
  return membership;
}

function decodePhoto(base64: string): Buffer {
  const cleaned = base64.includes(",") ? base64.split(",").pop()! : base64;
  const bytes = Buffer.from(cleaned, "base64");
  if (bytes.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "ไฟล์ภาพว่าง" });
  if (bytes.length > MAX_PHOTO_BYTES) {
    throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "ไฟล์ภาพใหญ่เกิน 6 MB" });
  }
  return bytes;
}

const sampleInput = z.object({
  projectId: z.number().int().positive(),
  localId: z.string().min(4).max(64),
  plantSpecies: z.string().max(160).nullable(),
  beeSpecies: z.string().max(160).nullable(),
  beeCategory: z.string().max(64).nullable(),
  count: z.number().int().min(0).max(100000),
  behavior: z.string().max(255).nullable(),
  weather: z.string().max(64).nullable(),
  habitat: z.string().max(64).nullable(),
  notes: z.string().max(4000).nullable(),
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  accuracy: z.number().min(0).nullable(),
  placeName: z.string().max(255).nullable(),
  imageHash: z.string().regex(HASH_RE).nullable(),
  inatUrl: z.string().max(512).nullable(),
  recordedAt: z.date(),
  photoBase64: z.string().nullable(),
  contentType: z.enum(["image/jpeg", "image/png"]).default("image/jpeg"),
});

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(getSessionCookieName(ctx.req), {
        ...cookieOptions,
        maxAge: -1,
      });
      return { success: true } as const;
    }),
  }),

  map: router({
    config: publicProcedure.query(() => ({
      browserKey: ENV.mapsBrowserKey,
      apiUrl: ENV.manusApiUrl,
    })),
    reverseGeocode: protectedProcedure
      .input(z.object({ latitude: z.number(), longitude: z.number() }))
      .query(async ({ input }) => {
        if (!ENV.manusApiUrl) return { placeName: null as string | null };
        try {
          const url = new URL(`${ENV.manusApiUrl.replace(/\/$/, "")}/v1/maps/proxy/maps/api/geocode/json`);
          url.searchParams.set("latlng", `${input.latitude},${input.longitude}`);
          url.searchParams.set("language", "th");
          url.searchParams.set("key", process.env.MANUS_API_KEY ?? "");
          const res = await fetch(url);
          if (!res.ok) return { placeName: null };
          const body = (await res.json()) as {
            results?: { formatted_address?: string; address_components?: { long_name: string; types: string[] }[] }[];
          };
          const first = body.results?.[0];
          if (!first) return { placeName: null };
          const province = first.address_components?.find((c) => c.types.includes("administrative_area_level_1"))?.long_name;
          const district = first.address_components?.find((c) =>
            c.types.some((t) => t === "locality" || t === "administrative_area_level_2" || t === "sublocality_level_1"),
          )?.long_name;
          const short = [district, province].filter(Boolean).join(", ") || first.formatted_address || null;
          return { placeName: short };
        } catch {
          return { placeName: null };
        }
      }),
  }),

  profile: router({
    get: protectedProcedure.query(({ ctx }) => db.getProfile(ctx.user.id)),
    upsert: protectedProcedure
      .input(
        z.object({
          displayName: z.string().trim().min(1).max(120),
          organization: z.string().trim().max(160).nullable(),
          role: z.enum(["field_user", "researcher"]),
        }),
      )
      .mutation(({ ctx, input }) =>
        db.upsertProfile({
          userId: ctx.user.id,
          displayName: input.displayName,
          organization: input.organization || null,
          role: input.role,
        }),
      ),
  }),

  project: router({
    list: protectedProcedure.query(({ ctx }) => db.listProjectsForUser(ctx.user.id)),
    create: protectedProcedure
      .input(
        z.object({
          name: z.string().trim().min(2).max(160),
          description: z.string().max(2000).nullable(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const projectId = await db.createProject({
          name: input.name,
          description: input.description || null,
          joinCode: generateJoinCode(),
          ownerId: ctx.user.id,
        });
        return { id: projectId };
      }),
    join: protectedProcedure
      .input(z.object({ code: z.string().trim().min(4).max(12) }))
      .mutation(async ({ ctx, input }) => {
        const profile = await db.getProfile(ctx.user.id);
        const role = profile?.role === "researcher" ? "researcher" : "field_user";
        const project = await db.joinProjectByCode(ctx.user.id, input.code, role);
        if (!project) throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบรหัสโครงการนี้" });
        return { id: project.id, name: project.name };
      }),
    members: protectedProcedure
      .input(z.object({ projectId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        await requireMembership(ctx.user.id, input.projectId);
        return db.listProjectMembers(input.projectId);
      }),
    myRole: protectedProcedure
      .input(z.object({ projectId: z.number().int().positive() }))
      .query(async ({ ctx, input }): Promise<{ role: MemberRole | null }> => {
        const m = await db.getMembership(ctx.user.id, input.projectId);
        return { role: (m?.role as MemberRole) ?? null };
      }),
  }),

  sample: router({
    sync: protectedProcedure.input(sampleInput).mutation(async ({ ctx, input }) => {
      await requireMembership(ctx.user.id, input.projectId);
      const { photoBase64, contentType, ...rest } = input;
      let photoKey: string | undefined;
      let photoUrl: string | undefined;
      if (photoBase64) {
        const bytes = decodePhoto(photoBase64);
        const ext = contentType === "image/png" ? "png" : "jpg";
        const stored = await storagePut(
          `public/samples/${input.projectId}/${input.localId}.${ext}`,
          bytes,
          contentType,
        );
        photoKey = stored.key;
        photoUrl = stored.url;
      }
      const saved = await db.upsertSample({
        ...rest,
        userId: ctx.user.id,
        ...(photoKey ? { photoKey, photoUrl } : {}),
      });
      return {
        serverId: saved.id,
        status: saved.status,
        reviewNote: saved.reviewNote ?? null,
        photoUrl: photoUrl ?? null,
      };
    }),

    list: protectedProcedure
      .input(z.object({ projectId: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        await requireMembership(ctx.user.id, input.projectId);
        return db.listSamples(input.projectId);
      }),

    get: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .query(async ({ ctx, input }) => {
        const sample = await db.getSample(input.id);
        if (!sample) throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบรายการ" });
        await requireMembership(ctx.user.id, sample.projectId);
        const audit = await db.listAudit(input.id);
        return { sample, audit };
      }),

    review: protectedProcedure
      .input(
        z.object({
          sampleId: z.number().int().positive(),
          decision: z.enum(["approved", "rejected"]),
          note: z.string().max(1000).nullable(),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const sample = await db.getSample(input.sampleId);
        if (!sample) throw new TRPCError({ code: "NOT_FOUND", message: "ไม่พบรายการ" });
        await requireReviewer(ctx.user.id, sample.projectId);
        await db.reviewSample({
          sampleId: input.sampleId,
          reviewerId: ctx.user.id,
          decision: input.decision,
          note: input.note,
        });
        return { ok: true };
      }),
  }),

  vss: router({
    /** Visual similarity search against samples synced by other devices of the same project. */
    search: protectedProcedure
      .input(
        z.object({
          projectId: z.number().int().positive(),
          hash: z.string().regex(HASH_RE),
          limit: z.number().int().min(1).max(20).default(8),
        }),
      )
      .query(async ({ ctx, input }) => {
        await requireMembership(ctx.user.id, input.projectId);
        const rows = await db.listSamples(input.projectId);
        return rows
          .filter((r) => r.imageHash && HASH_RE.test(r.imageHash))
          .map((r) => ({
            serverId: r.id,
            localId: r.localId,
            photoUrl: r.photoUrl,
            beeSpecies: r.beeSpecies,
            beeCategory: r.beeCategory,
            plantSpecies: r.plantSpecies,
            status: r.status,
            similarity: similarityPercent(input.hash, r.imageHash!),
          }))
          .sort((a, b) => b.similarity - a.similarity)
          .slice(0, input.limit);
      }),
  }),
});

export type AppRouter = typeof appRouter;
