import type { Storyboard } from '@/types';
import type { AppNodeType } from '@/components/canvas/types/node';
import { NodeType } from '@/components/canvas/types/node';

type StructuredRecord = Record<string, unknown>;

const STRUCTURED_KEYS = [
  'shot_number',
  'shot_title',
  'visual_description',
  'merge_image_prompt',
  'video_prompt',
];

const looksStructured = (value: string) =>
  STRUCTURED_KEYS.some((key) => value.includes(key)) &&
  value.includes('{') &&
  value.includes('}');

const firstText = (...values: unknown[]) => {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  }
  return '';
};

const normalizeAssetRefs = (storyboard: Storyboard) => {
  const existing = Array.isArray(storyboard.assetRefs) ? storyboard.assetRefs : [];
  if (existing.length > 0) {
    return existing
      .map((ref: any) => ({
        assetId: ref.assetId || ref.asset_id || ref.id,
        type: ref.type || ref.assetType || ref.asset_type || 'other',
        role: ref.role || 'reference',
        weight: typeof ref.weight === 'number' ? ref.weight : Number(ref.weight ?? 1),
        mediaId: ref.mediaId ?? ref.media_id ?? null,
        mediaUrl: ref.mediaUrl ?? ref.media_url ?? null,
        mediaType: ref.mediaType ?? ref.media_type ?? null,
        mediaIndex: ref.mediaIndex ?? ref.media_index ?? null,
        source: ref.source,
      }))
      .filter((ref) => typeof ref.assetId === 'string' && ref.assetId.length > 0);
  }

  const refs = [];
  if (storyboard.sceneId) refs.push({ assetId: storyboard.sceneId, type: 'scene' as const, role: 'location', weight: 1 });
  for (const assetId of storyboard.characterIds || []) {
    refs.push({ assetId, type: 'character' as const, role: 'subject', weight: 1 });
  }
  for (const assetId of storyboard.propIds || []) {
    refs.push({ assetId, type: 'prop' as const, role: 'key_prop', weight: 0.85 });
  }
  return refs;
};

const parseArrayLike = (value: string): string[] => {
  const matches = [...value.matchAll(/['"]([^'"]+)['"]/g)]
    .map((match) => match[1]?.trim())
    .filter((item): item is string => Boolean(item));
  if (matches.length > 0) return matches;
  return value
    .replace(/^\[/, '')
    .replace(/\]$/, '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

export const parseObjectLikeString = (value: unknown): StructuredRecord | null => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!looksStructured(text)) return null;

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;

  const objectText = text.slice(start, end + 1);
  try {
    const jsonText = objectText
      .replace(/\bNone\b/g, 'null')
      .replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false');
    const parsed = JSON.parse(jsonText) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as StructuredRecord;
    }
  } catch {
    // Fall through to a conservative Python-ish dict extractor.
  }

  const record: StructuredRecord = {};
  const pairPattern = /['"]([A-Za-z_][A-Za-z0-9_]*)['"]\s*:\s*(?:'((?:\\'|[^'])*)'|"((?:\\"|[^"])*)"|(\[[^\]]*\])|([^,}]+))/g;
  for (const match of objectText.matchAll(pairPattern)) {
    const key = match[1];
    const quoted = match[2] ?? match[3];
    const arrayValue = match[4];
    const bare = match[5];
    if (!key) continue;
    if (arrayValue !== undefined) {
      record[key] = parseArrayLike(arrayValue);
    } else if (quoted !== undefined) {
      record[key] = quoted.replace(/\\'/g, "'").replace(/\\"/g, '"');
    } else if (bare !== undefined) {
      const trimmed = bare.trim();
      if (trimmed === 'None' || trimmed === 'null') record[key] = null;
      else if (trimmed === 'True' || trimmed === 'true') record[key] = true;
      else if (trimmed === 'False' || trimmed === 'false') record[key] = false;
      else if (/^-?\d+(\.\d+)?$/.test(trimmed)) record[key] = Number(trimmed);
      else record[key] = trimmed;
    }
  }

  return Object.keys(record).length > 0 ? record : null;
};

const repairStoryboardFromRecord = (storyboard: Storyboard, record: StructuredRecord): Storyboard => {
  const title = firstText(record.shot_title, record.shot, record.title, storyboard.shot);
  const desc = firstText(record.visual_description, record.desc, record.description, storyboard.desc);

  return {
    ...storyboard,
    order: Number(record.shot_number ?? storyboard.order) || storyboard.order,
    shot: title || storyboard.shot,
    desc: desc || storyboard.desc,
    duration: firstText(record.duration, storyboard.duration) || storyboard.duration,
    type: firstText(record.shot_type, record.type, storyboard.type) || storyboard.type,
    voiceover: firstText(record.dialogue, record.voiceover, storyboard.voiceover) || storyboard.voiceover,
    audioDesc: firstText(record.audio_description, record.audioDesc, storyboard.audioDesc) || storyboard.audioDesc,
    cameraMovement: firstText(record.camera_movement, record.cameraMovement, storyboard.cameraMovement) || storyboard.cameraMovement,
    cameraAngle: firstText(record.camera_angle, record.cameraAngle, storyboard.cameraAngle) || storyboard.cameraAngle,
    lens: firstText(record.lens, storyboard.lens) || storyboard.lens,
    focus: firstText(record.focus, storyboard.focus) || storyboard.focus,
    lighting: firstText(record.lighting, storyboard.lighting) || storyboard.lighting,
    colorStyle: firstText(record.color_style, record.colorStyle, storyboard.colorStyle) || storyboard.colorStyle,
    transition: firstText(record.transition, storyboard.transition) || storyboard.transition,
    location: firstText(record.location, storyboard.location) || storyboard.location,
    time: firstText(record.time_of_day, record.time, storyboard.time) || storyboard.time,
    originalText: firstText(record.original_text, record.originalText, storyboard.originalText) || storyboard.originalText,
    mergeImagePrompt: firstText(record.merge_image_prompt, record.mergeImagePrompt, storyboard.mergeImagePrompt) || storyboard.mergeImagePrompt,
    videoPrompt: firstText(record.video_prompt, record.videoPrompt, storyboard.videoPrompt) || storyboard.videoPrompt,
  };
};

export const repairStoryboard = (storyboard: Storyboard): Storyboard => {
  const record =
    parseObjectLikeString(storyboard.shot) ??
    parseObjectLikeString(storyboard.desc) ??
    parseObjectLikeString(storyboard.mergeImagePrompt) ??
    parseObjectLikeString(storyboard.videoPrompt);

  const repaired = record ? repairStoryboardFromRecord(storyboard, record) : storyboard;
  return {
    ...repaired,
    characterIds: repaired.characterIds || [],
    propIds: repaired.propIds || [],
    assetRefs: normalizeAssetRefs(repaired),
  };
};

const repairNodeTitle = (title: string, shotTitle: string) => {
  if (!looksStructured(title)) return title;
  if (title.startsWith('分镜信息:')) return `分镜信息: ${shotTitle}`;
  const prefix = title.match(/^(分镜\s*\d+\s*[:：])/)?.[1];
  return prefix ? `${prefix} ${shotTitle}` : shotTitle;
};

export const repairCanvasNode = (node: AppNodeType): AppNodeType => {
  const data = node.data;
  const info = data.assetInfo && typeof data.assetInfo === 'object'
    ? data.assetInfo as StructuredRecord
    : {};

  const record =
    parseObjectLikeString(info.name) ??
    parseObjectLikeString(info.shot) ??
    parseObjectLikeString(data.title) ??
    parseObjectLikeString(data.content) ??
    parseObjectLikeString(data.prompt);

  if (!record) return node;

  const shotTitle = firstText(record.shot_title, record.shot, info.shot, info.name, data.title) || data.title;
  const desc = firstText(record.visual_description, record.desc, record.description, data.content);
  const mergeImagePrompt = firstText(record.merge_image_prompt, record.mergeImagePrompt, data.prompt);
  const videoPrompt = firstText(record.video_prompt, record.videoPrompt, data.prompt);
  const order = firstText(record.shot_number, info.order);

  const nextInfo = {
    ...info,
    name: info.type === 'storyboard' || order ? `分镜${order || ''}: ${shotTitle}` : shotTitle,
    desc: desc || info.desc,
    shot: shotTitle,
    shotType: firstText(record.shot_type, info.shotType) || info.shotType,
    duration: firstText(record.duration, info.duration) || info.duration,
    order: Number(order) || info.order,
    mergeImagePrompt: mergeImagePrompt || info.mergeImagePrompt,
    videoPrompt: videoPrompt || info.videoPrompt,
    type: info.type || 'storyboard',
  };

  const nextData = {
    ...data,
    title: repairNodeTitle(data.title, shotTitle),
    assetInfo: nextInfo,
  };

  if (looksStructured(String(data.content ?? ''))) {
    nextData.content = desc || shotTitle;
  }

  if (looksStructured(String(data.prompt ?? ''))) {
    nextData.prompt = data.type === NodeType.VIDEO_GENERATOR
      ? videoPrompt || desc || shotTitle
      : mergeImagePrompt || desc || shotTitle;
  }

  return {
    ...node,
    data: nextData,
  };
};

export const repairCanvasNodes = (nodes: AppNodeType[] = []) => nodes.map(repairCanvasNode);
