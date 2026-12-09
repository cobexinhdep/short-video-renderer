import React from 'react';
import { Composition } from 'remotion';
import { EsimShort } from './EsimShort';
import { EsimShortProps } from './types';

const FPS = 30;

const DEFAULT_PROPS: EsimShortProps = {
  title: 'Đi Nhật Bản Đừng Để Mất Mạng! eSIM Chỉ Từ 28.000đ #Shorts',
  hook_3s: 'Hạ cánh Nhật Bản mất mạng ngay sân bay?',
  country: 'Nhật Bản',
  carriers: 'SoftBank / KDDI',
  minPrice: '28.000đ',
  promoCode: 'ESIM10',
  productUrl: 'https://esimalls.com/esim/esim-nhat-ban',
  scenes: [
    {
      second_start: 0,
      duration_sec: 5,
      visual_query: 'Tokyo airport traveler',
      on_screen_text: 'Hạ cánh Nhật Bản mất mạng?',
    },
    {
      second_start: 5,
      duration_sec: 8,
      visual_query: 'Tokyo Shibuya crossing street',
      on_screen_text: '4G/5G SoftBank & KDDI siêu tốc',
    },
    {
      second_start: 13,
      duration_sec: 8,
      visual_query: 'Mount Fuji Kyoto Japan',
      on_screen_text: 'Chỉ từ 28.000đ • Quét QR 1 phút',
    },
    {
      second_start: 21,
      duration_sec: 9,
      visual_query: 'Japan travel smartphone map',
      on_screen_text: 'Nhập mã ESIM10 tại esimalls.com',
    },
  ],
  subtitles: [
    { text: 'Hạ cánh Nhật Bản mà không có mạng tra tàu hay gọi xe là ác mộng!', startSec: 0, endSec: 5 },
    { text: 'eSIM Nhật Bản từ esimalls kết nối thẳng 4G 5G SoftBank và KDDI.', startSec: 5, endSec: 13 },
    { text: 'Giá chỉ từ 28.000đ, cài mã QR trong 1 phút, giữ nguyên SIM Việt Nam nhận OTP.', startSec: 13, endSec: 21 },
    { text: 'Đặt ngay tại esimalls chấm com và nhập mã ESIM10 để nhận ưu đãi!', startSec: 21, endSec: 30 },
  ],
  hashtags: ['#esim', '#dulich', '#esimalls'],
  audioFile: '',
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
