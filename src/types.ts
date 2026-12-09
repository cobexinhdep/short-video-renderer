export interface SubtitleCue {
  text: string;
  startSec: number;
  endSec: number;
}

export interface EsimShortProps {
  country: string;
  carriers: string;
  minPrice: string;
  promoCode: string;
  productUrl: string;
  headline: string;
  subtitles: SubtitleCue[];
  images: string[];
  audioFile: string;
  durationSec: number;
}
