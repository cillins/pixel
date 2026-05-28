/**
 * Projects Hook
 */

import { useQuery, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ProjectsService } from '@/lib/api/services/ProjectsService';
import { ProjectData } from '@/types';

interface ApiResponse<T> {
  code?: string;
  message?: string;
  data?: T;
}

interface ProjectListResponse {
  items: ProjectData[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export const projectKeys = {
  all: ['projects'] as const,
  lists: () => [...projectKeys.all, 'list'] as const,
  list: (filters: string) => [...projectKeys.lists(), { filters }] as const,
  details: () => [...projectKeys.all, 'detail'] as const,
  detail: (id: string) => [...projectKeys.details(), id] as const,
};

export const useProjectListInfinite = (limit: number = 20) => {
  const query = useInfiniteQuery({
    queryKey: projectKeys.lists(),
    queryFn: async ({ pageParam = 1 }) => {
      const response = await ProjectsService.listProjects(pageParam, limit);
      const listData = (response as ApiResponse<ProjectListResponse>).data;
      return {
        items: listData?.items || [],
        totalPages: listData?.pagination?.totalPages || 1,
        page: listData?.pagination?.page || pageParam,
      };
    },
    initialPageParam: 1,
    getNextPageParam: (lastPage) => {
      if (lastPage.page < lastPage.totalPages) {
        return lastPage.page + 1;
      }
      return undefined;
    },
  });

  // Flatten all pages into a single array
  const projects = query.data?.pages.flatMap((page) => page.items) || [];

  return {
    projects,
    hasNextPage: query.hasNextPage ?? false,
    fetchNextPage: query.fetchNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
};

export const useDeleteProjectMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (projectId: string) => {
      await ProjectsService.deleteProject(projectId);
      return projectId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.lists() });
    },
  });
};

export const useProjectWorkspace = (projectId: string) => {
  return useQuery({
    queryKey: projectKeys.detail(projectId),
    queryFn: async () => {
      const response = await ProjectsService.getProject(projectId);
      return response;
    },
    enabled: !!projectId,
    refetchInterval: (query) => {
      const projectResponse = query.state.data as ApiResponse<ProjectData> | undefined;
      const project = projectResponse?.data;
      return project?.status === 'initializing' ? 2000 : false;
    },
  });
};
