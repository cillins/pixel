/**
 * Canvas metadata hooks.
 *
 * This is the handwritten wrapper over the generated API client. Keep the
 * generated files untouched; normalize responses here for canvas code.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CanvasMetadataService } from '@/lib/api';
import type { CanvasMetadata, CreateGeneralCanvasRequest } from '@/types';

type ApiResponse<T> = {
  data?: T;
};

const canvasMetadataKeys = {
  all: ['canvas-metadata'] as const,
  project: (projectId: string, type?: string) =>
    [...canvasMetadataKeys.all, 'project', projectId, type ?? 'all'] as const,
  asset: (assetId: string) => [...canvasMetadataKeys.all, 'asset', assetId] as const,
  storyboard: (storyboardId: string) => [...canvasMetadataKeys.all, 'storyboard', storyboardId] as const,
};

const responseData = <T,>(response: unknown, fallback: T): T => {
  const data = (response as ApiResponse<T> | undefined)?.data;
  return data ?? fallback;
};

export interface CanvasListQueryResult {
  data: CanvasMetadata[] | undefined;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<unknown>;
}

export interface CanvasQueryResult {
  data: CanvasMetadata | null | undefined;
  isLoading: boolean;
  error: Error | null;
  refetch: () => Promise<unknown>;
}

export const useProjectCanvases = (
  projectId: string,
  type?: string,
): CanvasListQueryResult => {
  const query = useQuery({
    queryKey: canvasMetadataKeys.project(projectId, type),
    enabled: !!projectId,
    queryFn: async () => {
      const response = await CanvasMetadataService.listProjectCanvases(projectId, type, false);
      return responseData<CanvasMetadata[]>(response, []);
    },
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
};

export const useAssetCanvas = (assetId: string | null): CanvasQueryResult => {
  const query = useQuery({
    queryKey: assetId ? canvasMetadataKeys.asset(assetId) : [...canvasMetadataKeys.all, 'asset', 'none'],
    enabled: !!assetId,
    queryFn: async () => {
      const response = await CanvasMetadataService.getAssetCanvas(assetId!);
      return responseData<CanvasMetadata | null>(response, null);
    },
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
};

export const useStoryboardCanvas = (storyboardId: string | null): CanvasQueryResult => {
  const query = useQuery({
    queryKey: storyboardId ? canvasMetadataKeys.storyboard(storyboardId) : [...canvasMetadataKeys.all, 'storyboard', 'none'],
    enabled: !!storyboardId,
    queryFn: async () => {
      const response = await CanvasMetadataService.getStoryboardCanvas(storyboardId!);
      return responseData<CanvasMetadata | null>(response, null);
    },
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
};

export interface CreateCanvasMutationResult {
  mutate: (
    variables: { projectId: string; data: CreateGeneralCanvasRequest },
    options?: {
      onSuccess?: (data: CanvasMetadata) => void;
      onError?: (error: Error) => void;
    },
  ) => void;
  mutateAsync: (variables: { projectId: string; data: CreateGeneralCanvasRequest }) => Promise<CanvasMetadata>;
  isLoading: boolean;
  error: Error | null;
  data: CanvasMetadata | undefined;
}

export const useCreateGeneralCanvas = (): CreateCanvasMutationResult => {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: async ({ projectId, data }: { projectId: string; data: CreateGeneralCanvasRequest }) => {
      const response = await CanvasMetadataService.createGeneralCanvas(projectId, data);
      return responseData<CanvasMetadata>(response, {} as CanvasMetadata);
    },
    onSuccess: (_canvas, variables) => {
      queryClient.invalidateQueries({
        queryKey: canvasMetadataKeys.project(variables.projectId, 'general'),
      });
      queryClient.invalidateQueries({
        queryKey: canvasMetadataKeys.project(variables.projectId),
      });
    },
  });

  return {
    mutate: mutation.mutate,
    mutateAsync: mutation.mutateAsync,
    isLoading: mutation.isPending,
    error: mutation.error,
    data: mutation.data,
  };
};
