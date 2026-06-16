"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import { Canvas } from "@/components/canvas/Canvas";
import { ScriptWorkspace } from "@/components/project/ScriptWorkspace";
import { DefaultService } from "@lib/api";
import { useProjectStore } from "@lib/store/project";
import { useProjectWorkspace } from "@/lib/hooks/useProjects";
import { LoadingState } from "@/components/ui/loading-state";
import { Button } from "@/components/ui/button";
import { PixelLogo, PixelPage, PixelSurface, pixelClass } from "@/components/ui/pixel-primitives";
import { CanvasErrorBoundary } from "@/components/common/ErrorBoundary";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { ProjectData } from "@/types";
import { cn } from "@/utils";

interface ProjectApiResponse {
  code?: string;
  message?: string;
  data?: ProjectData;
}

const INITIALIZATION_STEPS: Record<string, { label: string; max: number; speed: number }> = {
  starting: { label: "启动流程", max: 10, speed: 0.32 },
  analyzing: { label: "分析文本", max: 64, speed: 0.42 },
  processing_assets: { label: "整理资产", max: 88, speed: 0.5 },
  finalizing: { label: "保存数据", max: 98, speed: 0.25 },
  processing: { label: "处理中", max: 92, speed: 0.28 },
};

function useDisplayedInitializationProgress(project: ProjectData) {
  const serverStep = project.progress?.current_step ?? "processing";
  const serverPercentage = Math.max(0, Math.min(100, project.progress?.percentage ?? 0));
  const [stageStartedAt, setStageStartedAt] = useState(() => Date.now());
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setStageStartedAt(Date.now());
  }, [serverStep, serverPercentage]);

  useEffect(() => {
    if (project.status !== "initializing") return;
    const timer = window.setInterval(() => setTick((value) => value + 1), 900);
    return () => window.clearInterval(timer);
  }, [project.status]);

  return useMemo(() => {
    if (project.status !== "initializing") {
      return {
        percentage: serverPercentage,
        label: INITIALIZATION_STEPS[serverStep]?.label ?? serverStep,
      };
    }

    const step = INITIALIZATION_STEPS[serverStep] ?? INITIALIZATION_STEPS.processing;
    const elapsedSeconds = (Date.now() - stageStartedAt) / 1000;
    const estimated = serverPercentage + elapsedSeconds * step.speed;
    const percentage = Math.round(Math.min(step.max, Math.max(serverPercentage, estimated)));

    return { percentage, label: step.label };
  }, [project.status, serverPercentage, serverStep, stageStartedAt, tick]);
}

function ProjectInitializationState({
  project,
  onRetry,
}: {
  project: ProjectData;
  onRetry: () => Promise<unknown> | void;
}) {
  const isFailed = project.status === "failed";
  const { percentage, label } = useDisplayedInitializationProgress(project);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<number | null>(null);
  const message =
    project.progress?.message ??
    (isFailed ? project.description?.replace(/^Initialization Failed:\s*/i, "") : "正在初始化项目...");

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.resolve(onRetry());
      setLastRefreshedAt(Date.now());
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <PixelPage dotted className="flex h-screen w-screen items-center justify-center overflow-hidden px-6">
      <PixelSurface variant="strong" className="w-full max-w-[520px] rounded-[22px] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.42)]">
        <div className="mb-8 flex items-center justify-between">
          <PixelLogo markClassName="h-9 w-9" textClassName="text-xl" />
          <span
            className={cn(
              "rounded-full border px-3 py-1 text-xs font-medium",
              isFailed
                ? "border-red-400/25 bg-red-500/10 text-red-200"
                : "border-white/10 bg-white/[0.06] text-zinc-300",
            )}
          >
            {isFailed ? "初始化失败" : "初始化中"}
          </span>
        </div>

        <h1 className="text-2xl font-semibold text-white">{project.name}</h1>
        <p className={cn("mt-3 text-sm leading-6", pixelClass.mutedText)}>
          {message || (isFailed ? "后台拆解流程没有完成，请查看服务日志后重试。" : "正在拆解小说、生成资产和分镜。")}
        </p>

        {!isFailed && (
          <div className="mt-7">
            <div className="mb-2 flex items-center justify-between text-xs text-zinc-500">
              <span>{label}</span>
              <span>{percentage}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="pixel-loading-bar h-full min-w-8 rounded-full transition-all duration-700"
                style={{ width: `${percentage}%` }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] text-zinc-600">
              <span>自动刷新中</span>
              <span>{lastRefreshedAt ? "刚刚已刷新" : "每 2 秒同步一次状态"}</span>
            </div>
          </div>
        )}

        <div className="mt-8 flex justify-end">
          <Button
            variant={isFailed ? "outline" : "ghost"}
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="gap-2 rounded-full border-white/10 bg-white/[0.055] text-zinc-200 hover:bg-white/[0.08] hover:text-white"
          >
            <RefreshCw className={cn("h-4 w-4", isRefreshing && "animate-spin")} />
            {isRefreshing ? "刷新中" : "刷新状态"}
          </Button>
        </div>
      </PixelSurface>
    </PixelPage>
  );
}

function ProjectContent() {
  const params = useParams();
  const projectId = (params?.id as string) ?? null;

  const setProject = useProjectStore((s) => s.setProject);
  const updateProjectMeta = useProjectStore((s) => s.updateProjectMeta);
  const { assets, updateAsset, updateStoryboard } = useProjectStore(
    useShallow((s) => ({
      assets: s.assets,
      updateAsset: s.updateAsset,
      updateStoryboard: s.updateStoryboard,
    })),
  );

  const { data, isLoading, error, refetch } = useProjectWorkspace(projectId);
  const projectResponse = data as ProjectApiResponse | undefined;
  const project = projectResponse?.data ?? null;

  useEffect(() => {
    if (projectId) {
      updateProjectMeta({ id: projectId });
    }
  }, [projectId, updateProjectMeta]);

  useEffect(() => {
    if (project) {
      setProject(project);
    }
  }, [project, setProject]);

  const handleUpdateAsset = async (id: string, updates: Record<string, unknown>) => {
    const previousAsset = assets.find((a) => a.id === id);
    updateAsset(id, updates);
    try {
      await DefaultService.updateAsset(projectId, id, updates);
    } catch (e) {
      if (previousAsset) {
        updateAsset(id, previousAsset);
      }
      throw e;
    }
  };

  const handleUpdateStoryboard = async (id: string, updates: Record<string, unknown>) => {
    updateStoryboard(id, updates);
    try {
      await DefaultService.updateStoryboard(projectId, id, updates);
    } catch {
      // 可在此做乐观回滚
    }
  };

  if (!projectId) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <LoadingState message="无效的项目" />
      </div>
    );
  }

  if (isLoading && !data) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <LoadingState message="加载项目中..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center gap-4 bg-background px-4">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="rounded-full bg-destructive/10 p-3">
            <AlertTriangle className="h-10 w-10 text-destructive" />
          </div>
          <h2 className="text-lg font-medium">加载项目失败</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            {error instanceof Error ? error.message : "请稍后重试"}
          </p>
        </div>
        <Button variant="outline" onClick={() => refetch()} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          重试
        </Button>
      </div>
    );
  }

  if (project && project.type !== "script" && (project.status === "initializing" || project.status === "failed")) {
    return (
      <ProjectInitializationState
        project={project}
        onRetry={() => {
          refetch();
        }}
      />
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-background">
      {project?.type === 'script' ? (
        <ScriptWorkspace
          project={project}
          onProjectChange={() => {
            refetch();
          }}
          onRefetch={() => {
            refetch();
          }}
        />
      ) : (
        <div className="relative flex-1 w-full overflow-hidden">
          <CanvasErrorBoundary>
            <Canvas
              onUpdateAsset={handleUpdateAsset}
              onUpdateStoryboard={handleUpdateStoryboard}
            />
          </CanvasErrorBoundary>
        </div>
      )}
    </div>
  );
}

export default function ProjectWorkspace() {
  return (
    <ProtectedRoute>
      <ProjectContent />
    </ProtectedRoute>
  );
}
