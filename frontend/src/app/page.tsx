
"use client";

import { Plus, LayoutGrid, List, Loader2, ArrowUpDown, ArrowUpRight, Folder, FolderPlus } from "lucide-react";
import { useState, useEffect } from "react";
import { useInView } from "react-intersection-observer";
import { useQueryClient } from "@tanstack/react-query";
import { handleError, showSuccess } from "@/lib/services/errorHandler";
import CreateProject from "@/components/project/CreateProject";
import { CreateProjectCard } from "@/components/project/CreateProjectCard";
import { ProjectData } from '@/types';
import { Button } from "@/components/ui/button";
import { ProjectCard } from "@/components/project/ProjectCard";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Header } from "@/components/layout/Header";
import { SearchInput } from "@/components/ui/search-input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useProjectListInfinite, useDeleteProjectMutation, projectKeys } from "@/lib/hooks/useProjects";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";

const LIMIT = 50;

function HomeContent() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("my-canvas");
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showWizard, setShowWizard] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const {
    projects,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isLoading,
    refetch,
  } = useProjectListInfinite(LIMIT);

  const deleteProjectMutation = useDeleteProjectMutation();

  const { confirm, ConfirmDialog } = useConfirm();

  const { ref, inView } = useInView({
    threshold: 0,
    rootMargin: '100px',
  });

  useEffect(() => {
    if (inView && hasNextPage && !isFetchingNextPage) {
      fetchNextPage();
    }
  }, [inView, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const handleCreateProject = () => {
    setShowWizard(true);
  };

  const handleWizardClose = () => {
    setShowWizard(false);
    refetch();
  };

  const handleDeleteProject = async (e: React.MouseEvent, projectId: string) => {
    e.preventDefault();
    e.stopPropagation();
    confirm({
      title: '确认删除？',
      description: '确定要删除这个项目吗？此操作无法撤销。',
      variant: 'destructive',
      onConfirm: async () => {
        try {
          await deleteProjectMutation.mutateAsync(projectId);
          showSuccess('删除成功', '项目已成功删除');
        } catch (error) {
          handleError(error, 'DeleteProject', {
            customMessage: '删除项目失败，请重试'
          });
        }
      }
    });
  };

  const handleProjectUpdate = (_updatedProject: ProjectData) => {
    queryClient.invalidateQueries({ queryKey: projectKeys.all });
  };

  // 过滤 projects by search query
  const projectsByTab = projects.filter((project) => {
    if (activeTab === 'my-scripts') {
      return project.type === 'script';
    }
    return project.type !== 'script';
  });

  const filteredProjects = projectsByTab.filter(p => 
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.description && p.description.toLowerCase().includes(searchQuery.toLowerCase()))
  );
  const itemLabel = activeTab === 'my-scripts' ? '剧本' : '画布';

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/30 flex flex-col">
      
      {showWizard && <CreateProject onClose={handleWizardClose} mode={activeTab === 'my-scripts' ? 'script' : 'canvas'} />}

      <Header />

      <main className="mx-auto w-full max-w-[1840px] flex-1 px-10 pb-12 pt-14">
        <div className="mb-9 flex flex-col gap-8">
          <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-auto">
              <TabsList className="h-auto gap-10 bg-transparent p-0">
                <TabsTrigger
                  value="my-canvas"
                  className="relative rounded-none bg-transparent px-0 pb-4 text-3xl font-semibold text-zinc-500 shadow-none transition-colors data-[state=active]:bg-transparent data-[state=active]:text-white data-[state=active]:shadow-none after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-full after:origin-left after:scale-x-0 after:rounded-full after:bg-white after:transition-transform data-[state=active]:after:scale-x-100"
                >
                  个人
                </TabsTrigger>
                <TabsTrigger
                  value="my-scripts"
                  className="relative rounded-none bg-transparent px-0 pb-4 text-3xl font-semibold text-zinc-500 shadow-none transition-colors data-[state=active]:bg-transparent data-[state=active]:text-white data-[state=active]:shadow-none after:absolute after:bottom-0 after:left-0 after:h-[3px] after:w-full after:origin-left after:scale-x-0 after:rounded-full after:bg-white after:transition-transform data-[state=active]:after:scale-x-100"
                >
                  团队项目
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <SearchInput
                value={searchQuery}
                onChange={setSearchQuery}
                placeholder="搜索"
                className="h-14 w-full rounded-[14px] border-white/10 bg-white/[0.055] text-base lg:w-64"
              />

              <Button variant="outline" className="h-14 rounded-[14px] border-white/10 bg-white/[0.055] px-5 text-base font-semibold text-zinc-200 hover:bg-white/[0.08] hover:text-white">
                显示全部
              </Button>

              <div className="flex h-14 rounded-[14px] border border-white/10 bg-white/[0.055] p-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setViewMode('grid')}
                  className={`h-12 w-12 rounded-xl ${viewMode === 'grid' ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-white'}`}
                >
                  <LayoutGrid size={22} />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setViewMode('list')}
                  className={`h-12 w-12 rounded-xl ${viewMode === 'list' ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-white'}`}
                >
                  <List size={22} />
                </Button>
              </div>

              <Button variant="ghost" size="sm" className="hidden h-14 gap-2 px-4 text-base font-semibold text-zinc-500 hover:text-white sm:flex">
                更新时间
                <ArrowUpDown size={18} />
              </Button>

              <Button variant="outline" size="icon" className="h-14 w-14 rounded-[14px] border-white/10 bg-white/[0.055] text-zinc-200 hover:bg-white/[0.08] hover:text-white">
                <FolderPlus size={22} />
              </Button>

              <Button onClick={handleCreateProject} className="h-14 gap-2 rounded-[14px] bg-white/[0.10] px-6 text-base font-semibold text-white hover:bg-white/[0.14]">
                <Plus size={22} />
                {activeTab === 'my-scripts' ? '新建项目' : '新建项目'}
              </Button>
            </div>
          </div>

          <p className="text-sm font-medium text-zinc-600">
            {projectsByTab.length} 个{itemLabel}
            {searchQuery && ` / ${filteredProjects.length} 个匹配`}
          </p>
        </div>

        {/* Project Grid / List */}
        <div>
            {isLoading && projects.length === 0 ? (
                <LoadingState message="加载项目中..." />
            ) : projectsByTab.length === 0 && !searchQuery ? (
                // Empty State
                activeTab === 'my-scripts' ? (
                    <div className="flex flex-col items-center justify-center h-[60vh]">
                        <div className="text-center space-y-4">
                            <div className="bg-muted/30 p-6 rounded-full inline-block">
                                <Folder size={48} className="text-muted-foreground/50" />
                            </div>
                            <h3 className="text-lg font-medium">暂无剧本</h3>
                            <p className="text-muted-foreground max-w-sm mx-auto mb-4">
                                您还没有创建任何剧本。
                            </p>
                            <Button onClick={handleCreateProject} className="gap-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90">
                                <Plus size={18} />
                                新建剧本
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div className="flex min-h-[560px] items-center justify-center">
                        <div className="w-full max-w-[860px] rounded-[32px] bg-[#171717] px-10 py-12 shadow-2xl">
                            <p className="text-xl font-semibold text-zinc-500">欢迎使用 Pixel</p>
                            <h3 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-white">我们今天要做什么？</h3>
                            <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-3">
                                {[
                                  '构建剧本与分镜图',
                                  '探索图片运镜效果',
                                  '塑造写实原创角色',
                                  '演练场景多重机位',
                                  '设计产品与商业海报',
                                  '解锁随机创意盲盒',
                                ].map((label) => (
                                  <button
                                    key={label}
                                    onClick={handleCreateProject}
                                    className="flex h-20 items-center justify-between rounded-[16px] border border-white/10 bg-white/[0.055] px-5 text-left text-base font-semibold text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white"
                                  >
                                    {label}
                                    <ArrowUpRight className="h-5 w-5 text-zinc-500" />
                                  </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )
            ) : (
                <>
                    <div className={
                        viewMode === 'grid'
                        ? 'grid grid-cols-[repeat(auto-fill,270px)] justify-start gap-6'
                        : 'flex flex-col gap-4'
                    }>
                        {viewMode === 'grid' && (
                            <CreateProjectCard
                                onClick={handleCreateProject}
                                label={activeTab === 'my-scripts' ? '新建项目' : '新建项目'}
                            />
                        )}
                        {filteredProjects.map((project) => (
                            <ProjectCard 
                                key={project.id} 
                                project={project} 
                                viewMode={viewMode} 
                                onDelete={handleDeleteProject}
                                onUpdate={handleProjectUpdate}
                            />
                        ))}
                    </div>

                    {/* Empty Search Result */}
                    {filteredProjects.length === 0 && searchQuery && (
                        <EmptyState 
                            icon={Folder}
                            title="未找到项目"
                            description={`未找到包含 "${searchQuery}" 的项目`}
                            className="bg-transparent border-dashed"
                        />
                    )}

                    {/* Sentinel for Infinite Scroll */}
                    <div ref={ref} className="mt-8 flex justify-center pb-8 min-h-[50px]">
                        {isFetchingNextPage && projects.length > 0 && (
                            <div className="flex items-center text-muted-foreground">
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                加载更多...
                            </div>
                        )}
                    </div>
                </>
            )}
        </div>

      </main>

      {/* Confirm Dialog */}
      <ConfirmDialog />
    </div>
  );
}

export default function Home() {
  return (
    <ProtectedRoute>
      <HomeContent />
    </ProtectedRoute>
  );
}
