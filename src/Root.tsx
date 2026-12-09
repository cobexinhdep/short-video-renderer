import React from 'react';
import { Composition } from 'remotion';
import { EsimShort } from './EsimShort';
import { EsimShortProps } from './types';

const FPS = 30;

const DEFAULT_PROPS: EsimShortProps = {
  country: 'Nhật Bản',
  carriers: 'SoftBank / KDDI',
  minPrice: '28.000đ',
  promoCode: 'ESIM10',
  productUrl: 'https://esimalls.com/esim/esim-nhat-ban',
  headline: 'ĐI NHẬT BẢN ĐỪNG ĐỂ MẤT MẠNG!',
  subtitles: [
    { text: 'Sắp bay Nhật Bản nhưng lo mất mạng khi vừa hạ cánh?', startSec: 0, endSec: 4 },
    { text: 'Dùng ngay eSIM du lịch Nhật Bản tốc độ cao 4G/5G từ SoftBank và KDDI.', startSec: 4, endSec: 9 },
    { text: 'Giá chỉ từ 28.000đ, cài mã QR trong 1 phút, giữ nguyên SIM Việt Nam nhận OTP.', startSec: 9, endSec: 15 },
    { text: 'Nhập mã ESIM10 tại esimalls.com để nhận ưu đãi ngay hôm nay!', startSec: 15, endSec: 20 },
  ],
  images: [],
  audioFile: '',
  durationSec: 20,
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
        const secs = Math.max(8, Math.min(60, Number(props.durationSec || 20)));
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
