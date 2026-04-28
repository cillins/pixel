/**
 * Store exports (compatibility layer)
 * @deprecated Use `@/lib/store` instead
 *
 * 保留此目录以兼容现有代码的导入路径如 `@/store/authStore`
 * 新代码应该直接从 `@/lib/store` 导入
 */

// 重新导出所有 lib/store 的内容
export * from '@/lib/store';
