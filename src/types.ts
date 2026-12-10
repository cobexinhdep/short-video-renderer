export interface SubtitleCue {
  text: string;
  startSec: number;
  endSec: number;
}

export interface VideoScene {
  phase: 'hook' | 'solution' | 'benefits' | 'check_price' | 'cta';
  second_start: number;
  duration_sec: number;
  visual_query: string;
  on_screen_text: string;
  image?: string;
  video?: string;
}

export interface EsimShortProps {
  title: string;
  hook_3s: string;
  country: string;
  carriers: string;
  minPrice: string;
  promoCode: string;
  hotline: string;
  productUrl: string;
  benefits: string[];
  scenes: VideoScene[];
  subtitles: SubtitleCue[];
  hashtags: string[];
  audioFile: string;
  bgmFile?: string;
  durationSec: number;
}
