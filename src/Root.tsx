import React from 'react';
import { Composition } from 'remotion';
import { EsimShort } from './EsimShort';
import { EsimShortProps } from './types';

const FPS = 30;
const WIDTH = 1920;
const HEIGHT = 1080;
const VERTICAL_WIDTH = 1080;
const VERTICAL_HEIGHT = 1920;

const DEFAULT_PROPS: EsimShortProps = {
  title: 'eSIM Du Lịch Nhật Bản 4G/5G Chỉ Từ 28.000đ | ESIMALLS.COM',
  hook_3s: 'HẠ CÁNH SÂN BAY NARITA SỢ MẤT MẠNG?',
  country: 'Nhật Bản',
  airport: 'Sân bay Narita',
  carriers: 'SoftBank / KDDI',
  minPrice: '28.000đ',
  hotline: '0945.900.285',
  productUrl: 'https://esimalls.com/esim/esim-nhat-ban',
  benefits: [
    '4G/5G Tốc độ cao',
    'Không cần hộ chiếu',
    'Nhận mã QR qua Email trong 5 phút',
  ],
  scenes: [
    { phase: 'hook', second_start: 0, duration_sec: 8, visual_query: 'Tokyo airport arrival terminal', on_screen_text: 'HẠ CÁNH SÂN BAY NARITA SỢ MẤT MẠNG?' },
    { phase: 'solution', second_start: 8, duration_sec: 14, visual_query: 'traveler smartphone airport', on_screen_text: 'eSIM DU LỊCH NHẬT BẢN - BẬT LÀ DÙNG' },
    { phase: 'benefits', second_start: 22, duration_sec: 20, visual_query: 'Tokyo Shibuya Mount Fuji Japan', on_screen_text: '4G/5G SoftBank & KDDI siêu mượt' },
    { phase: 'check_price', second_start: 42, duration_sec: 13, visual_query: 'Kyoto Japan scenic street', on_screen_text: 'Giá chỉ từ 28.000đ • Hoàn tiền 100%' },
    { phase: 'cta', second_start: 55, duration_sec: 15, visual_query: 'Tokyo night skyline aerial', on_screen_text: 'esimalls.com | 0945.900.285' },
  ],
  subtitles: [
    { text: 'Hạ cánh sân bay Narita', startSec: 0, endSec: 2.5 },
    { text: 'mà chưa có mạng thì mất vui!', startSec: 2.5, endSec: 6 },
  ],
  hashtags: ['#esim', '#dulich', '#esimalls'],
  audioFile: '',
  bgmFile: '',
  durationSec: 70,
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="EsimShort"
        component={EsimShort}
        fps={FPS}
        width={WIDTH}
        height={HEIGHT}
        durationInFrames={Math.max(150, Math.ceil(DEFAULT_PROPS.durationSec * FPS))}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={({ props }: { props: EsimShortProps }) => {
          const secs = Math.max(15, Math.min(95, Number(props.durationSec || 68)));
          return {
            durationInFrames: Math.ceil(secs * FPS),
            fps: FPS,
            width: WIDTH,
            height: HEIGHT,
          };
        }}
      />
      <Composition
        id="EsimShortVertical"
        component={EsimShort}
        fps={FPS}
        width={VERTICAL_WIDTH}
        height={VERTICAL_HEIGHT}
        durationInFrames={Math.max(150, Math.ceil(DEFAULT_PROPS.durationSec * FPS))}
        defaultProps={DEFAULT_PROPS}
        calculateMetadata={({ props }: { props: EsimShortProps }) => {
          const secs = Math.max(15, Math.min(95, Number(props.durationSec || 68)));
          return {
            durationInFrames: Math.ceil(secs * FPS),
            fps: FPS,
            width: VERTICAL_WIDTH,
            height: VERTICAL_HEIGHT,
          };
        }}
      />
    </>
  );
};
