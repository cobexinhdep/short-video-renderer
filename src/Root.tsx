import React from 'react';
import { Composition } from 'remotion';
import { EsimShort } from './EsimShort';
import { EsimShortProps } from './types';

const FPS = 30;

const DEFAULT_PROPS: EsimShortProps = {
  title: 'Đi Nhật Bản Đừng Để Mất Mạng! eSIM Chỉ Từ 28.000đ #Shorts',
  hook_3s: 'Hạ cánh Nhật Bản mất mạng?',
  country: 'Nhật Bản',
  carriers: 'SoftBank / KDDI',
  minPrice: '28.000đ',
  promoCode: 'ESIM10',
  productUrl: 'https://esimalls.com/esim/esim-nhat-ban',
  scenes: [
    { second_start: 0, duration_sec: 5, visual_query: 'Tokyo airport traveler', on_screen_text: 'Hạ cánh Nhật Bản mất mạng?' },
    { second_start: 5, duration_sec: 5, visual_query: 'Tokyo Shibuya street', on_screen_text: 'Bỏ ngay phí roaming đắt đỏ' },
    { second_start: 10, duration_sec: 5, visual_query: 'Mount Fuji Japan', on_screen_text: '4G/5G SoftBank & KDDI' },
    { second_start: 15, duration_sec: 5, visual_query: 'Kyoto temple Japan', on_screen_text: 'Quét mã QR trong 1 phút' },
    { second_start: 20, duration_sec: 5, visual_query: 'Osaka night Japan', on_screen_text: 'Giữ nguyên SIM nhận OTP' },
    { second_start: 25, duration_sec: 5, visual_query: 'Japan travel phone', on_screen_text: 'Nhập mã ESIM10 ngay!' },
  ],
  subtitles: [
    { text: 'Hạ cánh Nhật Bản', startSec: 0, endSec: 2.2 },
    { text: 'mà mất mạng ngay sân bay?', startSec: 2.2, endSec: 5 },
    { text: 'Dùng ngay eSIM 4G/5G', startSec: 5, endSec: 8 },
    { text: 'chỉ từ 28.000đ tại esimalls!', startSec: 8, endSec: 12 },
  ],
  hashtags: ['#esim', '#dulich', '#esimalls', '#Shorts'],
  audioFile: '',
  bgmFile: '',
  durationSec: 30,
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
        const secs = Math.max(10, Math.min(60, Number(props.durationSec || 30)));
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
