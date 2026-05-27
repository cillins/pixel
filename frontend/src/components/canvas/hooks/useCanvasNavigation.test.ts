import { describe, expect, it, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCanvasNavigation } from './useCanvasNavigation';

describe('useCanvasNavigation', () => {
  const mockSwitchCanvas = vi.fn();

  const baseAssets = [
    { id: 'a1', type: 'character', name: 'Alice' },
    { id: 'a2', type: 'character', name: 'Bob' },
    { id: 'a3', type: 'scene', name: 'Forest' },
  ];

  const baseStoryboards = [
    { id: 'sb1' },
    { id: 'sb2' },
    { id: 'sb3' },
  ];

  const defaultProps = {
    activeCanvasType: 'asset' as const,
    activeCanvasId: 'a1',
    assets: baseAssets,
    storyboards: baseStoryboards,
    switchCanvas: mockSwitchCanvas,
  };

  beforeEach(() => {
    mockSwitchCanvas.mockClear();
  });

  describe('asset navigation', () => {
    it('navigates to next asset of same type', () => {
      const { result } = renderHook(() => useCanvasNavigation(defaultProps));
      act(() => result.current.handleSwitchNext());
      // 'Alice' (a1) -> next character sorted by name is 'Bob' (a2)
      expect(mockSwitchCanvas).toHaveBeenCalledWith('a2', 'asset');
    });

    it('wraps around to first asset at end', () => {
      const { result } = renderHook(() =>
        useCanvasNavigation({ ...defaultProps, activeCanvasId: 'a2' })
      );
      act(() => result.current.handleSwitchNext());
      // 'Bob' is last character, wraps to 'Alice'
      expect(mockSwitchCanvas).toHaveBeenCalledWith('a1', 'asset');
    });

    it('navigates to previous asset', () => {
      const { result } = renderHook(() =>
        useCanvasNavigation({ ...defaultProps, activeCanvasId: 'a2' })
      );
      act(() => result.current.handleSwitchPrev());
      expect(mockSwitchCanvas).toHaveBeenCalledWith('a1', 'asset');
    });

    it('wraps around to last asset when going prev from first', () => {
      const { result } = renderHook(() => useCanvasNavigation(defaultProps));
      act(() => result.current.handleSwitchPrev());
      // 'Alice' is first character, wraps to 'Bob'
      expect(mockSwitchCanvas).toHaveBeenCalledWith('a2', 'asset');
    });

    it('only navigates within same asset type', () => {
      const { result } = renderHook(() =>
        useCanvasNavigation({ ...defaultProps, activeCanvasId: 'a3' })
      );
      act(() => result.current.handleSwitchNext());
      // 'Forest' is the only scene, wraps to itself
      expect(mockSwitchCanvas).toHaveBeenCalledWith('a3', 'asset');
    });

    it('does nothing when switchCanvas is undefined', () => {
      const { result } = renderHook(() =>
        useCanvasNavigation({ ...defaultProps, switchCanvas: undefined })
      );
      act(() => result.current.handleSwitchNext());
      expect(mockSwitchCanvas).not.toHaveBeenCalled();
    });

    it('does nothing when activeCanvasId is null', () => {
      const { result } = renderHook(() =>
        useCanvasNavigation({ ...defaultProps, activeCanvasId: null })
      );
      act(() => result.current.handleSwitchNext());
      expect(mockSwitchCanvas).not.toHaveBeenCalled();
    });

    it('does nothing when current asset not found', () => {
      const { result } = renderHook(() =>
        useCanvasNavigation({ ...defaultProps, activeCanvasId: 'nonexistent' })
      );
      act(() => result.current.handleSwitchNext());
      expect(mockSwitchCanvas).not.toHaveBeenCalled();
    });
  });

  describe('storyboard navigation', () => {
    const sbProps = {
      ...defaultProps,
      activeCanvasType: 'storyboard' as const,
      activeCanvasId: 'sb1',
    };

    it('navigates to next storyboard', () => {
      const { result } = renderHook(() => useCanvasNavigation(sbProps));
      act(() => result.current.handleSwitchNext());
      expect(mockSwitchCanvas).toHaveBeenCalledWith('sb2', 'storyboard');
    });

    it('wraps around storyboards', () => {
      const { result } = renderHook(() =>
        useCanvasNavigation({ ...sbProps, activeCanvasId: 'sb3' })
      );
      act(() => result.current.handleSwitchNext());
      expect(mockSwitchCanvas).toHaveBeenCalledWith('sb1', 'storyboard');
    });

    it('navigates to previous storyboard', () => {
      const { result } = renderHook(() =>
        useCanvasNavigation({ ...sbProps, activeCanvasId: 'sb2' })
      );
      act(() => result.current.handleSwitchPrev());
      expect(mockSwitchCanvas).toHaveBeenCalledWith('sb1', 'storyboard');
    });

    it('wraps to last storyboard from first going prev', () => {
      const { result } = renderHook(() => useCanvasNavigation(sbProps));
      act(() => result.current.handleSwitchPrev());
      expect(mockSwitchCanvas).toHaveBeenCalledWith('sb3', 'storyboard');
    });

    it('does nothing with empty storyboards', () => {
      const { result } = renderHook(() =>
        useCanvasNavigation({ ...sbProps, storyboards: [] })
      );
      act(() => result.current.handleSwitchNext());
      expect(mockSwitchCanvas).not.toHaveBeenCalled();
    });
  });

  describe('main canvas type', () => {
    it('does nothing for main canvas type', () => {
      const { result } = renderHook(() =>
        useCanvasNavigation({ ...defaultProps, activeCanvasType: 'main' })
      );
      act(() => result.current.handleSwitchNext());
      act(() => result.current.handleSwitchPrev());
      expect(mockSwitchCanvas).not.toHaveBeenCalled();
    });
  });
});
