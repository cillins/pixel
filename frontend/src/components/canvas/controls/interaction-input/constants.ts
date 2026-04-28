import { GenerationSettings, Role } from './types';

export const MOCK_ROLES: Role[] = [
  { id: '1', name: 'Girl', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix' },
  { id: '2', name: 'Cat', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Mimi' },
  { id: '3', name: 'Dog', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Buddy' },
  { id: '4', name: 'Boy', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Jack' },
];

export const DEFAULT_SETTINGS: GenerationSettings = {
    resolution: '1K',
    aspectRatio: '16:9',
    duration: '5s',
    count: 1,
    model: '',
    inspiration: false,
    styleId: undefined,
    lyricsModel: '',
    musicModel: '',
    musicTarget: 'music',
    musicGenerateLyrics: false,
    musicGenerateMusic: true
};
