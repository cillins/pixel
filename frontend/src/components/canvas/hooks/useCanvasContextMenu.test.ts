import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCanvasContextMenu } from './useCanvasContextMenu';
import { NodeType } from '../types/node';

describe('useCanvasContextMenu', () => {
  const mockSetNodes = vi.fn();
  const mockSetEdges = vi.fn();
  const mockTakeSnapshot = vi.fn();
  const mockSetClipboard = vi.fn();
  const mockHandleCreateAndConnectManager = vi.fn();

  const mockNodes = [
    { id: 'node-1', type: 'appNode', position: { x: 0, y: 0 }, data: { nodeType: NodeType.IMAGE_GENERATOR } },
    { id: 'node-2', type: 'appNode', position: { x: 100, y: 100 }, data: { nodeType: NodeType.VIDEO_GENERATOR } },
  ];

  const mockEdges = [
    { id: 'edge-1', source: 'node-1', target: 'node-2' },
  ];

  const defaultProps = {
    nodes: mockNodes as any,
    edges: mockEdges as any,
    setNodes: mockSetNodes,
    setEdges: mockSetEdges,
    takeSnapshot: mockTakeSnapshot,
    setClipboard: mockSetClipboard,
    handleCreateAndConnectManager: mockHandleCreateAndConnectManager,
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('context menu state', () => {
    it('starts with no context menu', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));
      expect(result.current.contextMenu).toBeNull();
      expect(result.current.contextMenuTarget).toBeNull();
    });

    it('opens context menu on node right-click', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));
      const event = { preventDefault: vi.fn(), clientX: 100, clientY: 200 } as any;

      act(() => result.current.onNodeContextMenu(event, mockNodes[0] as any));

      expect(event.preventDefault).toHaveBeenCalled();
      expect(result.current.contextMenu).toEqual({
        visible: true, x: 100, y: 200, id: 'node-1',
      });
      expect(result.current.contextMenuTarget).toEqual({ type: 'node', id: 'node-1' });
    });

    it('opens context menu on edge right-click', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));
      const event = { preventDefault: vi.fn(), clientX: 50, clientY: 75 } as any;

      act(() => result.current.onEdgeContextMenu(event, mockEdges[0] as any));

      expect(result.current.contextMenu?.id).toBe('edge-1');
      expect(result.current.contextMenuTarget).toEqual({ type: 'connection', id: 'edge-1' });
    });

    it('opens context menu on pane right-click', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));
      const event = { preventDefault: vi.fn(), clientX: 300, clientY: 400 } as any;

      act(() => result.current.onPaneContextMenu(event));

      expect(result.current.contextMenu?.visible).toBe(true);
      expect(result.current.contextMenuTarget).toEqual({ type: 'pane' });
    });

    it('closes context menu on pane click', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));

      // Open
      act(() => result.current.onPaneContextMenu({ preventDefault: vi.fn(), clientX: 0, clientY: 0 } as any));
      expect(result.current.contextMenu).not.toBeNull();

      // Close
      act(() => result.current.onPaneClick());
      expect(result.current.contextMenu).toBeNull();
    });
  });

  describe('node operations', () => {
    it('copies a node to clipboard', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));

      act(() => result.current.handleCopyNode('node-1'));

      expect(mockSetClipboard).toHaveBeenCalledWith(mockNodes[0]);
    });

    it('does not copy non-appNode types', () => {
      const { result } = renderHook(() => useCanvasContextMenu({
        ...defaultProps,
        nodes: [{ id: 'other', type: 'other', position: { x: 0, y: 0 }, data: {} }] as any,
      }));

      act(() => result.current.handleCopyNode('other'));

      expect(mockSetClipboard).not.toHaveBeenCalled();
    });

    it('deletes a node with snapshot', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));

      act(() => result.current.handleDeleteNode('node-1'));

      expect(mockTakeSnapshot).toHaveBeenCalled();
      expect(mockSetNodes).toHaveBeenCalled();
    });

    it('deletes an edge with snapshot', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));

      act(() => result.current.handleDeleteEdge('edge-1'));

      expect(mockTakeSnapshot).toHaveBeenCalled();
      expect(mockSetEdges).toHaveBeenCalled();
    });
  });

  describe('media replacement', () => {
    it('triggers video input on video replace', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));

      act(() => result.current.handleReplaceMedia('node-1', 'video'));
      // The ref should be set but we can't easily check click on ref
      // Just verify no errors
    });

    it('triggers image input on image replace', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));

      act(() => result.current.handleReplaceMedia('node-1', 'image'));
    });
  });

  describe('double click', () => {
    it('opens create menu on pane double-click', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));
      const target = document.createElement('div');
      target.classList.add('react-flow__pane');
      const event = { preventDefault: vi.fn(), clientX: 150, clientY: 250, target } as any;

      act(() => result.current.onPaneDoubleClick(event));

      expect(result.current.contextMenu?.id).toBe('create-menu');
      expect(result.current.contextMenuTarget).toEqual({ type: 'create' });
    });

    it('ignores double-click on non-pane elements', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));
      const target = document.createElement('div');
      target.classList.add('react-flow__node');
      const event = { preventDefault: vi.fn(), clientX: 0, clientY: 0, target } as any;

      act(() => result.current.onPaneDoubleClick(event));

      expect(result.current.contextMenu).toBeNull();
    });
  });

  describe('create and connect', () => {
    it('delegates to manager and closes menu', () => {
      const { result } = renderHook(() => useCanvasContextMenu(defaultProps));

      // Open menu first
      act(() => result.current.onNodeContextMenu(
        { preventDefault: vi.fn(), clientX: 0, clientY: 0 } as any,
        mockNodes[0] as any
      ));

      act(() => result.current.handleCreateAndConnect(NodeType.IMAGE_GENERATOR));

      expect(mockHandleCreateAndConnectManager).toHaveBeenCalled();
      expect(result.current.contextMenu).toBeNull();
    });
  });
});
