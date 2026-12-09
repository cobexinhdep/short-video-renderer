import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { EsimShortProps } from './types';

export const EsimShort: React.FC<EsimShortProps> = ({
  country,
  carriers,
  minPrice,
  promoCode,
  headline,
  subtitles,
  images,
  audioFile,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;

  // Slide index & smooth Ken Burns zoom/pan
  const slideCount = Math.max(1, images.length);
  const framesPerSlide = durationInFrames / slideCount;
  const activeSlideIdx = Math.min(slideCount - 1, Math.floor(frame / framesPerSlide));
  const slideLocalFrame = frame - activeSlideIdx * framesPerSlide;
  const slideProgress = Math.min(1, Math.max(0, slideLocalFrame / Math.max(1, framesPerSlide)));

  const zoom = activeSlideIdx % 2 === 0
    ? interpolate(slideProgress, [0, 1], [1.05, 1.18])
    : interpolate(slideProgress, [0, 1], [1.18, 1.05]);
  const panX = activeSlideIdx % 2 === 0
    ? interpolate(slideProgress, [0, 1], [-18, 18])
    : interpolate(slideProgress, [0, 1], [18, -18]);

  const activeCue =
    subtitles.find((c) => currentSec >= c.startSec && currentSec <= c.endSec) ||
    subtitles[subtitles.length - 1];

  const isOutro = frame >= durationInFrames - Math.round(fps * 4);
  const cardSpring = spring({
    frame: Math.max(0, frame - Math.round(fps * 1.2)),
    fps,
    config: { damping: 14, stiffness: 120 },
  });
  const outroSpring = spring({
    frame: Math.max(0, frame - (durationInFrames - Math.round(fps * 4))),
    fps,
    config: { damping: 14, stiffness: 140 },
  });

  const activeImg = images[activeSlideIdx];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0f172a',
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Background Photo with Ken Burns Motion */}
      {activeImg ? (
        <AbsoluteFill>
          <Img
            src={staticFile(activeImg)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              transform: `scale(${zoom}) translateX(${panX}px)`,
            }}
          />
        </AbsoluteFill>
      ) : (
        <AbsoluteFill
          style={{
            background: 'linear-gradient(135deg, #be123c 0%, #0f172a 55%, #1e293b 100%)',
          }}
        />
      )}

      {/* Cinematic Dark Gradient Scrim for High Readability */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(15,23,42,0.72) 0%, rgba(15,23,42,0.22) 38%, rgba(15,23,42,0.55) 68%, rgba(15,23,42,0.92) 100%)',
        }}
      />

      {/* Voiceover Audio */}
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {/* Top Brand Header */}
      <div
        style={{
          position: 'absolute',
          top: 90,
          left: 56,
          right: 56,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            backgroundColor: '#e11d48',
            color: '#ffffff',
            padding: '14px 28px',
            borderRadius: 999,
            fontSize: 30,
            fontWeight: 900,
            letterSpacing: 1.2,
            boxShadow: '0 10px 28px rgba(225,29,72,0.45)',
          }}
        >
          ESIMALLS.COM
        </div>
        <div
          style={{
            backgroundColor: 'rgba(255,255,255,0.16)',
            border: '2px solid rgba(255,255,255,0.35)',
            color: '#ffffff',
            padding: '12px 26px',
            borderRadius: 999,
            fontSize: 28,
            fontWeight: 800,
          }}
        >
          eSIM {country}
        </div>
      </div>

      {/* Big Top Hook Headline */}
      <div
        style={{
          position: 'absolute',
          top: 215,
          left: 56,
          right: 56,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            fontSize: 56,
            fontWeight: 900,
            color: '#ffffff',
            lineHeight: 1.18,
            textTransform: 'uppercase',
            textShadow: '0 6px 24px rgba(0,0,0,0.65)',
          }}
        >
          {headline}
        </div>
      </div>

      {/* Floating Info Card (Price + Carrier + QR Benefit) */}
      {!isOutro && (
        <div
          style={{
            position: 'absolute',
            top: 470,
            left: 64,
            right: 64,
            transform: `translateY(${interpolate(cardSpring, [0, 1], [40, 0])}px)`,
            opacity: cardSpring,
            backgroundColor: 'rgba(15, 23, 42, 0.78)',
            border: '2px solid rgba(255, 255, 255, 0.22)',
            borderRadius: 36,
            padding: '30px 36px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            boxShadow: '0 20px 45px rgba(0,0,0,0.4)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ color: '#fda4af', fontSize: 28, fontWeight: 800 }}>
              4G / 5G {carriers}
            </span>
            <span
              style={{
                backgroundColor: '#e11d48',
                color: '#ffffff',
                padding: '10px 24px',
                borderRadius: 18,
                fontSize: 32,
                fontWeight: 900,
              }}
            >
              Chỉ từ {minPrice}
            </span>
          </div>
          <div style={{ color: '#e2e8f0', fontSize: 27, fontWeight: 600 }}>
            ✓ Quét mã QR cài trong 1 phút &nbsp;•&nbsp; ✓ Giữ SIM chính nhận OTP
          </div>
        </div>
      )}

      {/* Outro CTA Card (Last 4 Seconds) */}
      {isOutro && (
        <div
          style={{
            position: 'absolute',
            top: 470,
            left: 64,
            right: 64,
            transform: `scale(${interpolate(outroSpring, [0, 1], [0.88, 1])})`,
            opacity: outroSpring,
            background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
            borderRadius: 42,
            padding: '44px 40px',
            textAlign: 'center',
            boxShadow: '0 24px 60px rgba(225,29,72,0.55)',
          }}
        >
          <div style={{ color: '#ffe4e6', fontSize: 30, fontWeight: 800, letterSpacing: 1.5 }}>
            ƯU ĐÃI ĐỘC QUYỀN HÔM NAY
          </div>
          <div
            style={{
              marginTop: 18,
              backgroundColor: '#ffffff',
              color: '#be123c',
              borderRadius: 24,
              padding: '18px 32px',
              fontSize: 54,
              fontWeight: 900,
              letterSpacing: 3,
              display: 'inline-block',
            }}
          >
            MÃ: {promoCode}
          </div>
          <div style={{ marginTop: 22, color: '#ffffff', fontSize: 32, fontWeight: 800 }}>
            Đặt ngay tại esimalls.com 👇
          </div>
        </div>
      )}

      {/* Dynamic Vietnamese Subtitle Area (Safe Zone above YouTube Shorts UI) */}
      {activeCue && (
        <div
          style={{
            position: 'absolute',
            bottom: 320,
            left: 56,
            right: 56,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              backgroundColor: 'rgba(0, 0, 0, 0.72)',
              border: '2px solid rgba(255,255,255,0.18)',
              borderRadius: 28,
              padding: '26px 34px',
              color: '#ffffff',
              fontSize: 44,
              fontWeight: 800,
              lineHeight: 1.32,
              textAlign: 'center',
              textShadow: '0 4px 12px rgba(0,0,0,0.7)',
            }}
          >
            {activeCue.text}
          </div>
        </div>
      )}

      {/* Progress Bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 12,
          backgroundColor: 'rgba(255,255,255,0.2)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${(frame / Math.max(1, durationInFrames)) * 100}%`,
            background: 'linear-gradient(90deg, #f43f5e, #fb923c)',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
