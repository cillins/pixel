import { useCallback } from 'react';
import { useCanvasStore } from '@/lib/store/canvasStore';
import { AppNodeData, AppNodeType } from '../types/node';

export function useNodeData(id: string) {
    const update = useCallback((data: Partial<AppNodeData>) => {
        // Use setNodes which already sets isDirty = true in a single immer update
        useCanvasStore.getState().setNodes((prev: AppNodeType[]) =>
            prev.map(n => {
                if (n.id === id) {
                    return { ...n, data: { ...n.data, ...data } } as AppNodeType;
                }
                return n;
            })
        );
    }, [id]);

    return {
        update
    };
}
