import React from 'react';
import { Composition } from 'remotion';
import { EsimShort } from './EsimShort';
import { EsimShortProps } from './types';

const FPS = 30;

const DEFAULT_PROPS: EsimShortProps = {
  title: 'eSIM Du Lịch Nhật Bản 4G/5G Chỉ Từ 28.000đ | ESIMALLS #Shorts',
  hook_3s: 'Hạ cánh Nhật Bản mà chưa có mạng?',
  country: 'Nhật Bản',
  carriers: 'SoftBank / KDDI',
  minPrice: '28.000đ',
  promoCode: 'ESIM10',
  hotline: '0945.900.285',
  productUrl: 'https://esimalls.com/esim/esim-nhat-ban',
  benefits: [
    'Nhận mã QR qua Email trong 5 phút',
    '4G/5G tốc độ cao - Google Maps, đặt xe mượt mà',
    'Giá chỉ từ 28.000đ - Hoàn tiền 100% nếu lỗi',
  ],
  scenes: [
    { phase: 'hook', second_start: 0, duration_sec: 8, visual_query: 'Tokyo airport traveler', on_screen_text: '✈️ Hạ cánh Nhật Bản mà mất mạng?' },
    { phase: 'solution', second_start: 8, duration_sec: 14, visual_query: 'smartphone qr code airport', on_screen_text: '⚡ Quét mã QR 1 phút - Có mạng ngay!' },
    { phase: 'benefits', second_start: 22, duration_sec: 20, visual_query: 'Tokyo Shibuya crossing street', on_screen_text: '📶 4G/5G SoftBank & KDDI siêu mượt' },
    { phase: 'check_price', second_start: 42, duration_sec: 13, visual_query: 'Mount Fuji Japan travel', on_screen_text: '💰 Chỉ từ 28.000đ • Bấm *#06# kiểm tra EID' },
    { phase: 'cta', second_start: 55, duration_sec: 15, visual_query: 'Japan night skyline city', on_screen_text: '🎁 Nhập mã ESIM10 tại esimalls.com' },
  ],
  subtitles: [
    { text: 'Hạ cánh Nhật Bản', startSec: 0, endSec: 2.5 },
    { text: 'mà chưa có mạng thì mất vui!', startSec: 2.5, endSec: 6 },
  ],
  hashtags: ['#esim', '#dulich', '#esimalls', '#Shorts'],
  audioFile: '',
  bgmFile: '',
  durationSec: 70,
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="EsimShort"
      component={EsimShort}
      fps={FPS}
      width={1080}
      height={1920}
      durationInFrames={Math.max(150, Math.ceil(DEFAULT_PROPS.durationSec * FPS))}
      defaultProps={DEFAULT_PROPS}
      calculateMetadata={({ props }: { props: EsimShortProps }) => {
        const secs = Math.max(15, Math.min(90, Number(props.durationSec || 65)));
        return {
          durationInFrames: Math.ceil(secs * FPS),
          fps: FPS,
          width: 1080,
          height: 1920,
        };
      }}
    />
  );
};
