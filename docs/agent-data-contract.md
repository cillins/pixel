# Pixel Agent Data Contract

This document defines the stable data contract between novel/script parsing agents,
backend persistence, and frontend canvas generation. Agents may change internally,
but their output should keep this shape.

## Pipeline

```text
Novel
  -> Script
  -> Episodes
  -> Storyboards
  -> Assets
  -> Storyboard.assetRefs
  -> Canvas nodes and edges
```

## Stable Entities

### Project

The project is the container. It owns episodes, storyboards, assets, and canvas
metadata. It should not store detailed storyboard-to-asset relationships directly.

### Episode

An episode is a script/chapter segment derived from the source novel.

Required fields:

```ts
{
  id?: string;
  title: string;
  order: number;
  content: string;
  summary?: string;
}
```

### Asset

An asset is a reusable creative entity.

Allowed types:

```ts
'character' | 'scene' | 'prop' | 'audio' | 'other'
```

Common fields:

```ts
{
  id?: string;
  type: 'character' | 'scene' | 'prop' | 'audio' | 'other';
  name: string;
  desc?: string;
  tags?: string[];
  image_prompt?: string;
  image_url?: string;
  image_urls?: string[];
  video_urls?: string[];
}
```

Type-specific fields should stay on the asset:

```ts
// character
{ age?, gender?, role?, emotion?, appearance? }

// scene
{ location?, time_of_day?, environment_type?, weather?, atmosphere? }

// prop
{ usage? }

// audio
{ duration? }
```

### Storyboard

A storyboard is the main narrative unit for canvas generation.

Required fields:

```ts
{
  episode_id?: string;
  order_index?: number;
  shot: string;
  desc: string;
  duration: string;
  type: string;
}
```

Recommended fields:

```ts
{
  original_text?: string;
  location?: string;
  time?: string;
  camera_movement?: string;
  camera_angle?: string;
  lens?: string;
  focus?: string;
  lighting?: string;
  color_style?: string;
  transition?: string;
  voiceover?: string;
  audio_desc?: string;
  merge_image_prompt?: string;
  video_prompt?: string;
  asset_refs?: StoryboardAssetRef[];
}
```

Legacy relationship fields are still accepted for compatibility:

```ts
scene_id?: string;
character_ids?: string[];
prop_ids?: string[];
```

New code should use `asset_refs` as the source of truth.

## StoryboardAssetRef

`asset_refs` is the stable relationship contract. It keeps the storyboard editable:
AI can create the first relationship set, and users can later replace, add, remove,
or choose a different media result without rewriting the storyboard.

Backend storage uses snake_case:

```ts
{
  asset_id: string;
  type: 'character' | 'scene' | 'prop' | 'audio' | 'other';
  role: string;
  weight?: number;
  media_id?: string | null;
  media_url?: string | null;
  media_type?: 'image' | 'video' | 'audio' | 'text' | null;
  media_index?: number | null;
  source?: 'agent' | 'ai' | 'manual' | 'canvas';
}
```

Frontend API shape uses camelCase:

```ts
{
  assetId: string;
  type: 'character' | 'scene' | 'prop' | 'audio' | 'other';
  role: string;
  weight?: number;
  mediaId?: string | null;
  mediaUrl?: string | null;
  mediaType?: 'image' | 'video' | 'audio' | 'text' | null;
  mediaIndex?: number | null;
  source?: 'agent' | 'ai' | 'manual' | 'canvas';
}
```

Recommended roles:

```ts
'location'    // primary scene
'subject'     // main character in the shot
'supporting'  // secondary character
'key_prop'    // important prop
'ambience'    // audio/environment
'reference'   // visual/style/reference asset
'style'       // style guide asset
'other'
```

## Canvas Semantics

Canvas data should visualize the stable entities, not become the source of truth.

### General Canvas

Default blank canvas for free creation. It does not need a related entity.

### Storyboard Canvas

Generated from one storyboard:

```text
Storyboard Info node
  -> related asset info/media nodes from assetRefs
  -> image generation node
  -> video generation node
```

Empty media nodes are valid after initialization. Relationships should still exist.

### Asset Canvas

Generated from one asset. Users can create multiple images/videos and save selected
results back into the asset library. Storyboards can then reference either the asset
itself or a selected media result via `asset_refs.media_*`.

## Agent Output Rules

Agents should output:

```ts
{
  episodes: Episode[];
  assets: Asset[];
  storyboards: Storyboard[];
}
```

Rules:

1. Use stable asset ids when possible so storyboards can reference assets directly.
2. Put storyboard-to-asset relationships in `asset_refs`.
3. Keep `asset_refs` editable. Do not bake character/scene/prop text into the shot
   as the only relationship source.
4. If a selected image/video/audio is known, include `media_url`, `media_type`, and
   optionally `media_index`.
5. If the agent cannot resolve a relationship confidently, still create the
   storyboard and leave `asset_refs` incomplete rather than inventing hard links.

