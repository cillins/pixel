export const IMAGE_ASPECT_RATIOS = ['1:1', '3:4', '4:3', '9:16', '16:9'];
export const VIDEO_ASPECT_RATIOS = ['1:1', '3:4', '4:3', '9:16', '16:9'];
export const VIDEO_RESOLUTIONS = ['720P', '1080P'];
export const IMAGE_RESOLUTIONS = ['1K', '2K', '4K'];
export const VIDEO_DURATIONS = ['2s', '3s', '4s', '5s', '6s', '7s', '8s', '10s'];
export const IMAGE_COUNTS = [1, 2, 3, 4];
export const VIDEO_COUNTS = [1, 2, 3, 4];

export const IMAGE_TEMPLATES = [
    { value: 'general', label: '通用' },
    { value: 'character_white_bg', label: '角色白底图' },
    { value: 'character_three_view', label: '角色三视图' },
    { value: 'storyboard_integrated', label: '分镜出图' }
];

export const VIDEO_TEMPLATES = [
    { value: 'general', label: '通用' },
    { value: 'asset_360', label: '360度' },
    { value: 'storyboard_video_integrated', label: '分镜视频' }
];

export const IMAGE_STYLES = [
    { value: '', label: '无风格' },
    { value: 'Cinematic, Photorealistic, 8k, highly detailed', label: '写实摄影' },
    { value: 'Anime style, vibrant colors, clean lines, high quality', label: '动漫' },
    { value: 'Cyberpunk, neon lights, futuristic, high tech, sci-fi', label: '赛博朋克' },
    { value: 'Oil painting, textured, brush strokes, artistic, masterpiece', label: '油画' },
    { value: 'Watercolor, soft edges, artistic, dreamy, pastel colors', label: '水彩' },
    { value: '3D render, unreal engine 5, octane render, highly detailed, CGI', label: '3D渲染' },
    { value: 'Pencil sketch, black and white, artistic, detailed', label: '素描' },
    { value: 'Concept art, digital painting, fantasy, magical, detailed', label: '概念艺术' },
    { value: 'Chinese traditional painting, ink wash, artistic, elegance', label: '水墨画' },
    { value: 'Pixel art, 16-bit, retro game style', label: '像素风' }
];

export const GLASS_PANEL = "bg-muted/95 backdrop-blur-2xl border border-white/10 shadow-2xl";
