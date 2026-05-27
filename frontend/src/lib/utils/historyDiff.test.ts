import { describe, expect, it, beforeEach, vi } from 'vitest';
import { IncrementalHistory } from './historyDiff';

describe('IncrementalHistory', () => {
  let history: IncrementalHistory<{ value: number }>;

  beforeEach(() => {
    history = new IncrementalHistory({ value: 0 });
  });

  describe('constructor', () => {
    it('initializes with the provided state', () => {
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
    });

    it('uses default options when none provided', () => {
      const stats = history.getStatistics();
      expect(stats.totalSteps).toBe(1);
      expect(stats.currentIndex).toBe(0);
    });
  });

  describe('saveState', () => {
    it('adds a new state entry', () => {
      history.saveState({ value: 1 });
      expect(history.getStatistics().totalSteps).toBe(2);
    });

    it('truncates future states when saving from a mid-point', () => {
      history.saveState({ value: 1 });
      history.saveState({ value: 2 });
      history.saveState({ value: 3 });
      // Go back two steps
      history.undo();
      history.undo();
      // Save a new state - should discard { value: 2 } and { value: 3 }
      history.saveState({ value: 99 });

      const stats = history.getStatistics();
      expect(stats.totalSteps).toBe(3); // { value: 0 }, { value: 1 }, { value: 99 }
      expect(history.canRedo()).toBe(false);
    });

    it('respects maxHistory limit', () => {
      const small = new IncrementalHistory(0, { maxHistory: 3 });
      small.saveState(1);
      small.saveState(2);
      small.saveState(3); // Exceeds maxHistory=3, oldest entry removed
      small.saveState(4);

      const stats = small.getStatistics();
      expect(stats.totalSteps).toBe(3); // Only last 3 kept
    });

    it('returns true on success', () => {
      expect(history.saveState({ value: 1 })).toBe(true);
    });
  });

  describe('undo', () => {
    it('returns previous state', () => {
      history.saveState({ value: 1 });
      const prev = history.undo();
      expect(prev).toEqual({ value: 0 });
    });

    it('returns null when at the beginning', () => {
      expect(history.undo()).toBeNull();
    });

    it('updates canUndo/canRedo correctly', () => {
      history.saveState({ value: 1 });
      expect(history.canUndo()).toBe(true);
      expect(history.canRedo()).toBe(false);

      history.undo();
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(true);
    });
  });

  describe('redo', () => {
    it('returns next state after undo', () => {
      history.saveState({ value: 1 });
      history.undo();
      const next = history.redo();
      expect(next).toEqual({ value: 1 });
    });

    it('returns null when at the end', () => {
      expect(history.redo()).toBeNull();
    });

    it('returns null if no undo was performed', () => {
      history.saveState({ value: 1 });
      expect(history.redo()).toBeNull();
    });
  });

  describe('undo/redo sequence', () => {
    it('handles multiple undo/redo cycles', () => {
      history.saveState({ value: 1 });
      history.saveState({ value: 2 });
      history.saveState({ value: 3 });

      expect(history.undo()).toEqual({ value: 2 });
      expect(history.undo()).toEqual({ value: 1 });
      expect(history.undo()).toEqual({ value: 0 });
      expect(history.undo()).toBeNull();

      expect(history.redo()).toEqual({ value: 1 });
      expect(history.redo()).toEqual({ value: 2 });
      expect(history.redo()).toEqual({ value: 3 });
      expect(history.redo()).toBeNull();
    });
  });

  describe('getStatistics', () => {
    it('returns correct statistics', () => {
      history.saveState({ value: 1 });
      history.saveState({ value: 2 });

      const stats = history.getStatistics();
      expect(stats.totalSteps).toBe(3);
      expect(stats.currentIndex).toBe(2);
      expect(stats.canUndo).toBe(true);
      expect(stats.canRedo).toBe(false);
      expect(stats.memoryUsageBytes).toBeGreaterThan(0);
    });

    it('computes snapshot and patch counts', () => {
      const h = new IncrementalHistory(0, { snapshotInterval: 5 });
      for (let i = 1; i <= 10; i++) h.saveState(i);

      const stats = h.getStatistics();
      expect(stats.totalSteps).toBe(11);
      expect(stats.snapshotCount).toBe(Math.ceil(11 / 5));
    });
  });

  describe('clear', () => {
    it('resets all history', () => {
      history.saveState({ value: 1 });
      history.saveState({ value: 2 });
      history.clear();

      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
      expect(history.getHistory().length).toBe(0);
    });
  });

  describe('push', () => {
    it('appends a raw history entry', () => {
      history.push({ state: { value: 42 }, timestamp: Date.now() });
      expect(history.getHistory().length).toBe(2);
    });
  });
});
