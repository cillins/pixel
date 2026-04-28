/**
 * Canvas Store — 画布核心状态与历史
 *
 * @deprecated 使用新的模块化路径: @lib/store/canvas
 * 此文件保留用于向后兼容，请迁移到新的导入路径
 */

// Re-export everything from the new modular structure
export { useCanvasStore } from './canvas';
export type { CanvasState, CanvasStateSnapshot, MemoryStats } from './canvas';
