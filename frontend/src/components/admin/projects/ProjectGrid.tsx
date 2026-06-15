"use client";

import { useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  MoreHorizontal,
  Eye,
  Trash2,
  FolderOpen,
  FileText,
  Image,
  Film,
  Calendar,
  User,
} from "lucide-react";
import {
  useAdminProjects,
  useDeleteAdminProject,
  AdminProject,
  AdminProjectFilters,
} from "@/lib/hooks/admin/useAdminProjects";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { pixelClass } from "@/components/ui/pixel-primitives";
import { cn } from "@/utils";

interface ProjectGridViewProps {
  filters?: AdminProjectFilters;
}

export function ProjectGrid({ filters = {} }: ProjectGridViewProps) {
  const [page, setPage] = useState(1);
  const { confirm, ConfirmDialog } = useConfirm();

  const { data, isLoading } = useAdminProjects({
    ...filters,
    page,
    page_size: 12,
  });

  const deleteMutation = useDeleteAdminProject();

  const handleDelete = (project: AdminProject) => {
    confirm({
      title: "确认删除项目？",
      description: `确定要删除项目 "${project.name}" 吗？此操作无法撤销。`,
      variant: "destructive",
      onConfirm: () => deleteMutation.mutate(project.id),
    });
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<
      string,
      { variant: "default" | "secondary" | "destructive" | "outline"; label: string }
    > = {
      active: { variant: "default", label: "进行中" },
      archived: { variant: "secondary", label: "已归档" },
      deleted: { variant: "destructive", label: "已删除" },
    };
    const config = variants[status] || { variant: "outline", label: status };
    return <Badge variant={config.variant} className="rounded-full border-white/10 bg-white/[0.055] text-zinc-300">{config.label}</Badge>;
  };

  const getTypeBadge = (type: string) => {
    const labels: Record<string, string> = {
      video: "视频",
      comic: "漫画",
    };
    return <Badge variant="outline" className="rounded-full border-white/10 bg-transparent text-zinc-500">{labels[type] || type}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-80 rounded-2xl bg-white/[0.06]" />
        ))}
      </div>
    );
  }

  if (!data?.items?.length) {
    return (
      <div className={cn("py-20 text-center rounded-2xl", pixelClass.surface)}>
        <FolderOpen className="mx-auto mb-4 h-12 w-12 text-zinc-600" />
        <h3 className="mb-2 text-lg font-semibold text-white">暂无项目</h3>
        <p className="text-zinc-500">创建您的第一个项目以开始创作</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((project) => (
          <Card key={project.id} className={cn("flex h-full flex-col rounded-2xl bg-transparent transition-colors hover:bg-white/[0.025]", pixelClass.surface)}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.065]">
                    <FolderOpen className={cn("h-5 w-5", project.type === 'video' ? 'text-[#2eb7f0]' : 'text-violet-300')} />
                  </div>
                  <div>
                    <h3 className="max-w-[200px] truncate text-lg font-semibold text-white">
                      {project.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      {getTypeBadge(project.type)}
                      {getStatusBadge(project.status)}
                    </div>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="flex-1 space-y-4">
              {project.description && (
                <p className="line-clamp-2 text-sm text-zinc-500">
                  {project.description}
                </p>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-zinc-500">项目进度</span>
                  <span className="font-medium text-zinc-200">{project.progress || 0}%</span>
                </div>
                <Progress value={project.progress || 0} className="h-2" />
              </div>

              <div className="grid grid-cols-3 gap-2 border-t border-white/8 pt-2">
                <div className="text-center">
                  <FileText className="mx-auto mb-1 h-4 w-4 text-zinc-500" />
                  <p className="text-xs font-medium text-zinc-200">{project.episodesCount || 0}</p>
                  <p className="text-[10px] text-zinc-500">剧集</p>
                </div>
                <div className="border-l border-white/8 text-center">
                  <Image className="mx-auto mb-1 h-4 w-4 text-zinc-500" />
                  <p className="text-xs font-medium text-zinc-200">{project.assetsCount || 0}</p>
                  <p className="text-[10px] text-zinc-500">资源</p>
                </div>
                <div className="border-l border-white/8 text-center">
                  <Film className="mx-auto mb-1 h-4 w-4 text-zinc-500" />
                  <p className="text-xs font-medium text-zinc-200">{project.storyboardsCount || 0}</p>
                  <p className="text-[10px] text-zinc-500">分镜</p>
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-white/8 pt-2 text-xs text-zinc-500">
                <User className="h-3 w-3" />
                <span className="truncate">{project.ownerName || "未知用户"}</span>
              </div>
            </CardContent>

            <CardFooter className="flex items-center justify-between border-t border-white/8 pt-4">
              <div className="flex items-center gap-1 text-xs text-zinc-500">
                <Calendar className="h-3 w-3" />
                <span>
                  {project.createdAt
                    ? new Date(project.createdAt).toLocaleDateString("zh-CN")
                    : "-"}
                </span>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full text-zinc-400 hover:bg-white/10 hover:text-white">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="rounded-2xl border-white/12 bg-[#202020] p-2 text-zinc-200 shadow-2xl">
                  <DropdownMenuItem asChild>
                    <Link href={`/admin/projects/${project.id}`} className="flex items-center gap-2">
                      <Eye className="h-4 w-4" />
                      查看详情
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={`/project/${project.id}`} className="flex items-center gap-2">
                      <FolderOpen className="h-4 w-4" />
                      打开项目
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="flex items-center gap-2 text-red-400 focus:bg-red-500/10 focus:text-red-300"
                    onClick={() => handleDelete(project)}
                  >
                    <Trash2 className="h-4 w-4" />
                    删除项目
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </CardFooter>
          </Card>
        ))}
      </div>

      {/* Pagination */}
      {data?.pagination && (
        <div className="flex items-center justify-between border-t border-white/8 pt-4">
          <p className="text-sm text-zinc-500">
            显示 {(page - 1) * 12 + 1} - {Math.min(page * 12, data.pagination.total)} 共{" "}
            {data.pagination.total} 条
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page - 1)}
              disabled={page === 1}
              className={cn("rounded-full", pixelClass.control)}
            >
              上一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(page + 1)}
              disabled={page >= data.pagination.total_pages}
              className={cn("rounded-full", pixelClass.control)}
            >
              下一页
            </Button>
          </div>
        </div>
      )}

      <ConfirmDialog />
    </>
  );
}
