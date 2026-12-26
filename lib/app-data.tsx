import NetInfo from "@react-native-community/netinfo";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { preparePhotoForUpload } from "@/lib/image";
import {
  createLocalId,
  loadRecords,
  loadSelectedProject,
  saveRecords,
  saveSelectedProject,
  type SurveyRecord,
} from "@/lib/records";
import { trpc } from "@/lib/trpc";
import type { MemberRole } from "@/shared/domain";

export type ProjectSummary = {
  id: number;
  name: string;
  description: string | null;
  joinCode: string;
  ownerId: number;
  createdAt: Date;
  role: MemberRole;
  sampleCount: number;
};

export type SyncOutcome = { synced: number; failed: number; errors: string[] };

export type AppDataValue = {
  ready: boolean;
  records: SurveyRecord[];
  recordsForProject: SurveyRecord[];
  selectedProjectId: number | null;
  setSelectedProject: (id: number | null) => void;
  projects: ProjectSummary[];
  projectsLoading: boolean;
  role: MemberRole | null;
  canReview: boolean;
  online: boolean;
  syncing: boolean;
  addRecord: (
    draft: Omit<SurveyRecord, "localId" | "status" | "serverId" | "reviewNote" | "photoUrl" | "syncError">,
  ) => Promise<SurveyRecord>;
  updateRecord: (localId: string, patch: Partial<SurveyRecord>) => Promise<void>;
  deleteRecord: (localId: string) => Promise<void>;
  syncAll: () => Promise<SyncOutcome>;
  refresh: () => Promise<void>;
};

const AppDataContext = createContext<AppDataValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const utils = trpc.useUtils();
  const [ready, setReady] = useState(false);
  const [records, setRecords] = useState<SurveyRecord[]>([]);
  const [selectedProjectId, setSelectedProjectIdState] = useState<number | null>(null);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const recordsRef = useRef<SurveyRecord[]>([]);

  const projectsQuery = trpc.project.list.useQuery(undefined, { staleTime: 30_000 });
  const projects = useMemo<ProjectSummary[]>(() => (projectsQuery.data as ProjectSummary[] | undefined) ?? [], [projectsQuery.data]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [stored, project] = await Promise.all([loadRecords(), loadSelectedProject()]);
      if (!mounted) return;
      recordsRef.current = stored;
      setRecords(stored);
      setSelectedProjectIdState(project);
      setReady(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    });
    NetInfo.fetch().then((state) =>
      setOnline(state.isConnected !== false && state.isInternetReachable !== false),
    );
    return () => unsub();
  }, []);

  // Keep the selected project valid for the signed-in user.
  useEffect(() => {
    if (!projectsQuery.data || projectsQuery.isLoading) return;
    const ids = new Set(projectsQuery.data.map((p) => p.id));
    if (selectedProjectId != null && !ids.has(selectedProjectId)) {
      setSelectedProjectIdState(projectsQuery.data[0]?.id ?? null);
      saveSelectedProject(projectsQuery.data[0]?.id ?? null);
    } else if (selectedProjectId == null && projectsQuery.data.length > 0) {
      setSelectedProjectIdState(projectsQuery.data[0].id);
      saveSelectedProject(projectsQuery.data[0].id);
    }
  }, [projectsQuery.data, projectsQuery.isLoading, selectedProjectId]);

  const commit = useCallback(async (next: SurveyRecord[]) => {
    recordsRef.current = next;
    setRecords(next);
    await saveRecords(next);
  }, []);

  const setSelectedProject = useCallback((id: number | null) => {
    setSelectedProjectIdState(id);
    saveSelectedProject(id);
  }, []);

  const addRecord: AppDataValue["addRecord"] = useCallback(
    async (draft) => {
      const record: SurveyRecord = {
        ...draft,
        localId: createLocalId(),
        status: "local",
        serverId: null,
        reviewNote: null,
        photoUrl: null,
        syncError: null,
      };
      await commit([record, ...recordsRef.current]);
      return record;
    },
    [commit],
  );

  const updateRecord: AppDataValue["updateRecord"] = useCallback(
    async (localId, patch) => {
      await commit(recordsRef.current.map((r) => (r.localId === localId ? { ...r, ...patch } : r)));
    },
    [commit],
  );

  const deleteRecord: AppDataValue["deleteRecord"] = useCallback(
    async (localId) => {
      await commit(recordsRef.current.filter((r) => r.localId !== localId));
    },
    [commit],
  );

  const syncMutation = trpc.sample.sync.useMutation();

  const syncOne = useCallback(
    async (record: SurveyRecord): Promise<{ ok: true } | { ok: false; error: string }> => {
      try {
        let photoBase64: string | null = null;
        let photoUri = record.photoUri;
        if (record.photoUri && !record.photoUrl) {
          const prepared = await preparePhotoForUpload(record.photoUri, record.localId);
          photoBase64 = prepared.base64;
          photoUri = prepared.localUri;
        }
        const result = await syncMutation.mutateAsync({
          projectId: record.projectId,
          localId: record.localId,
          plantSpecies: record.plantSpecies || null,
          beeSpecies: record.beeSpecies || null,
          beeCategory: record.beeCategory || null,
          count: record.count,
          behavior: record.behavior.length ? record.behavior.join(", ") : null,
          weather: record.weather || null,
          habitat: record.habitat || null,
          notes: record.notes || null,
          latitude: record.latitude,
          longitude: record.longitude,
          accuracy: record.accuracy,
          placeName: record.placeName || null,
          imageHash: record.imageHash,
          inatUrl: record.inatUrl || null,
          recordedAt: new Date(record.recordedAt),
          photoBase64,
          contentType: "image/jpeg",
        });
        await updateRecord(record.localId, {
          serverId: result.serverId,
          status: result.status,
          reviewNote: result.reviewNote,
          photoUrl: result.photoUrl ?? record.photoUrl,
          photoUri,
          syncError: null,
        });
        return { ok: true };
      } catch (error) {
        const message = error instanceof Error ? error.message : "ส่งข้อมูลไม่สำเร็จ";
        await updateRecord(record.localId, { syncError: message });
        return { ok: false, error: message };
      }
    },
    [syncMutation, updateRecord],
  );

  const syncAll = useCallback(async (): Promise<SyncOutcome> => {
    if (!online) return { synced: 0, failed: 0, errors: ["ไม่มีอินเทอร์เน็ต"] };
    setSyncing(true);
    let synced = 0;
    let failed = 0;
    const errors: string[] = [];
    try {
      const queue = recordsRef.current.filter((r) => r.projectId === selectedProjectId);
      for (const r of queue) {
        const res = await syncOne(r);
        if (res.ok) synced += 1;
        else {
          failed += 1;
          if (errors.length < 3) errors.push(res.error);
        }
      }
      await utils.sample.list.invalidate();
    } finally {
      setSyncing(false);
    }
    return { synced, failed, errors };
  }, [online, syncOne, utils, selectedProjectId]);

  /** Pull review decisions made on other devices back into local records. */
  const refresh = useCallback(async () => {
    if (!online) return;
    const projectIds = Array.from(new Set(recordsRef.current.map((r) => r.projectId)));
    for (const projectId of projectIds) {
      try {
        const rows = await utils.sample.list.fetch({ projectId });
        const byServer = new Map(rows.map((r) => [r.id, r]));
        const next = recordsRef.current.map((r) => {
          if (!r.serverId) return r;
          const server = byServer.get(r.serverId);
          if (!server) return r;
          return {
            ...r,
            status: server.status,
            reviewNote: server.reviewNote ?? null,
            photoUrl: server.photoUrl ?? r.photoUrl,
          };
        });
        await commit(next);
      } catch {
        // Offline or not a member anymore: keep local state.
      }
    }
  }, [online, utils, commit]);

  const role = useMemo<MemberRole | null>(() => {
    const p = projects.find((x) => x.id === selectedProjectId);
    return (p?.role as MemberRole) ?? null;
  }, [projects, selectedProjectId]);

  const recordsForProject = useMemo(
    () => records.filter((r) => selectedProjectId == null || r.projectId === selectedProjectId),
    [records, selectedProjectId],
  );

  const value = useMemo<AppDataValue>(
    () => ({
      ready,
      records,
      recordsForProject,
      selectedProjectId,
      setSelectedProject,
      projects,
      projectsLoading: projectsQuery.isLoading,
      role,
      canReview: role === "owner" || role === "researcher",
      online,
      syncing,
      addRecord,
      updateRecord,
      deleteRecord,
      syncAll,
      refresh,
    }),
    [
      ready,
      records,
      recordsForProject,
      selectedProjectId,
      setSelectedProject,
      projects,
      projectsQuery.isLoading,
      role,
      online,
      syncing,
      addRecord,
      updateRecord,
      deleteRecord,
      syncAll,
      refresh,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used within AppDataProvider");
  return ctx;
}
