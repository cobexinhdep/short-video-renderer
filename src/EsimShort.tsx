import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { EsimShortProps } from './types';

function isHighlightWord(word: string, promoCode: string): boolean {
  const w = word.toLowerCase().replace(/[.,!?…:()]/g, '');
  if (!w) return false;
  if (promoCode && w === promoCode.toLowerCase()) return true;
  if (/\d/.test(w)) return true; // Giá tiền, 4G/5G, 1 phút, 30 ngày...
  return ['esim', 'esimalls', 'qr', 'otp', 'roaming', 'miễn', 'phí', 'giảm', 'ưu', 'đãi'].includes(w);
}

const SignalBars: React.FC<{ frame: number }> = ({ frame }) => {
  const pulse = Math.sin(frame / 6) * 0.2 + 0.8;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 22 }}>
      {[8, 12, 17, 22].map((h, i) => (
        <div
          key={h}
          style={{
            width: 5,
            height: h,
            borderRadius: 3,
            backgroundColor: i === 3 ? '#4ade80' : '#ffffff',
            opacity: i === 3 ? pulse : 0.95,
          }}
        />
      ))}
    </div>
  );
};

const QrScanWidget: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
  const scanY = interpolate(Math.sin(frame / 8), [-1, 1], [12, 132]);
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 160 } });
  const pattern = [
    1, 1, 1, 0, 1, 0, 1,
    1, 0, 1, 1, 0, 1, 1,
    1, 1, 1, 0, 1, 0, 0,
    0, 1, 0, 1, 1, 1, 0,
    1, 0, 1, 0, 0, 1, 1,
    1, 1, 0, 1, 1, 0, 1,
    1, 0, 1, 1, 0, 1, 1,
  ];

  return (
    <div
      style={{
        transform: `scale(${pop})`,
        backgroundColor: 'rgba(255,255,255,0.96)',
        borderRadius: 28,
        padding: '22px 28px',
        display: 'flex',
        alignItems: 'center',
        gap: 24,
        boxShadow: '0 20px 48px rgba(0,0,0,0.45)',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: 148,
          height: 148,
          backgroundColor: '#ffffff',
          borderRadius: 16,
          padding: 12,
          border: '3px solid #0f172a',
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gap: 3,
          overflow: 'hidden',
        }}
      >
        {pattern.map((cell, idx) => (
          <div
            key={idx}
            style={{
              backgroundColor: cell ? '#0f172a' : 'transparent',
              borderRadius: 2,
            }}
          />
        ))}
        {/* Moving Red Laser Scan Line */}
        <div
          style={{
            position: 'absolute',
            left: 4,
            right: 4,
            top: scanY,
            height: 4,
            backgroundColor: '#e11d48',
            boxShadow: '0 0 14px 4px rgba(225,29,72,0.85)',
            borderRadius: 99,
          }}
        />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span style={{ fontSize: 24, fontWeight: 800, color: '#e11d48', letterSpacing: 0.8 }}>
          KÍCH HOẠT SIÊU NHANH
        </span>
        <span style={{ fontSize: 34, fontWeight: 900, color: '#0f172a', lineHeight: 1.15 }}>
          Quét mã QR 1 phút
        </span>
        <span style={{ fontSize: 24, fontWeight: 600, color: '#475569' }}>
          Giữ nguyên SIM Việt Nam
        </span>
      </div>
    </div>
  );
};

export const EsimShort: React.FC<EsimShortProps> = ({
  hook_3s,
  country,
  carriers,
  minPrice,
  promoCode,
  scenes,
  subtitles,
  audioFile,
  bgmFile,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;

  const safeScenes = scenes.length > 0 ? scenes : [];
  let activeSceneIdx = safeScenes.findIndex(
    (s) => currentSec >= s.second_start && currentSec < s.second_start + s.duration_sec
  );
  if (activeSceneIdx === -1) activeSceneIdx = Math.max(0, safeScenes.length - 1);
  const activeScene = safeScenes[activeSceneIdx];
  const prevScene = activeSceneIdx > 0 ? safeScenes[activeSceneIdx - 1] : null;

  const sceneStartFrame = activeScene ? activeScene.second_start * fps : 0;
  const sceneDurFrames = activeScene ? Math.max(1, activeScene.duration_sec * fps) : durationInFrames;
  const sceneLocalFrame = Math.max(0, frame - sceneStartFrame);
  const sceneProgress = Math.min(1, sceneLocalFrame / sceneDurFrames);

  // Fast zoom-punch on scene entry + smooth Ken Burns drift
  const punchZoom = interpolate(sceneLocalFrame, [0, 8], [1.24, 1.08], {
    extrapolateRight: 'clamp',
  });
  const driftZoom = activeSceneIdx % 2 === 0
    ? interpolate(sceneProgress, [0, 1], [0, 0.12])
    : interpolate(sceneProgress, [0, 1], [0.12, 0]);
  const zoom = punchZoom + driftZoom;

  const panX = activeSceneIdx % 2 === 0
    ? interpolate(sceneProgress, [0, 1], [-22, 22])
    : interpolate(sceneProgress, [0, 1], [22, -22]);

  // Smooth crossfade (10 frames ~ 0.33s) between scenes
  const crossfadeOpacity = activeSceneIdx === 0
    ? 1
    : interpolate(sceneLocalFrame, [0, 10], [0, 1], { extrapolateRight: 'clamp' });

  // Active karaoke micro-chunk subtitle
  const activeCueIdx = subtitles.findIndex(
    (c) => currentSec >= c.startSec && currentSec <= c.endSec
  );
  const activeCue = activeCueIdx >= 0 ? subtitles[activeCueIdx] : null;
  const cueLocalFrame = activeCue ? Math.max(0, frame - activeCue.startSec * fps) : 0;
  const cuePop = spring({
    frame: cueLocalFrame,
    fps,
    config: { damping: 12, stiffness: 220 },
  });

  const textSpring = spring({
    frame: sceneLocalFrame,
    fps,
    config: { damping: 12, stiffness: 170 },
  });

  const isHookPhase = currentSec < 3.2;
  const isOutro = frame >= durationInFrames - Math.round(fps * 4.5);
  const isQrScene =
    !isHookPhase &&
    !isOutro &&
    /qr|1 phút|một phút|cài đặt|sim chính|otp/i.test(
      `${activeScene?.on_screen_text || ''} ${activeCue?.text || ''}`
    );

  const outroSpring = spring({
    frame: Math.max(0, frame - (durationInFrames - Math.round(fps * 4.5))),
    fps,
    config: { damping: 12, stiffness: 150 },
  });

  const bounceArrowY = Math.sin(frame / 5) * 10;
  const orbX = Math.sin(frame / 35) * 140;
  const orbY = Math.cos(frame / 42) * 100;

  const activeImg = activeScene?.image || '';
  const activeVideo = activeScene?.video || '';
  const prevImg = prevScene?.image || '';
  const centerText = isHookPhase && hook_3s ? hook_3s : activeScene?.on_screen_text || '';

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0f172a',
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Background Video Clips (Pixabay) or Fallback Photos with Ken Burns */}
      {activeVideo ? (
        safeScenes.map((scene, idx) => {
          if (!scene.video) return null;
          const from = Math.floor(scene.second_start * fps);
          const dur = Math.max(1, Math.ceil(scene.duration_sec * fps));
          return (
            <Sequence key={`vid-${idx}`} from={from} durationInFrames={dur}>
              <AbsoluteFill>
                <OffthreadVideo
                  src={staticFile(scene.video)}
                  muted
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              </AbsoluteFill>
            </Sequence>
          );
        })
      ) : (
        <>
          {/* Previous Scene Photo (underneath during crossfade) */}
          {prevImg && crossfadeOpacity < 1 && (
            <AbsoluteFill>
              <Img
                src={staticFile(prevImg)}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  transform: 'scale(1.12)',
                }}
              />
            </AbsoluteFill>
          )}

          {/* Current Scene Photo with Zoom-Punch + Ken Burns */}
          {activeImg ? (
            <AbsoluteFill style={{ opacity: crossfadeOpacity }}>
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
        </>
      )}

      {/* Animated Glowing Light Leak Orb */}
      <div
        style={{
          position: 'absolute',
          top: 220 + orbY,
          left: 260 + orbX,
          width: 620,
          height: 620,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(244,63,94,0.28) 0%, rgba(249,115,22,0.08) 45%, transparent 72%)',
          pointerEvents: 'none',
        }}
      />

      {/* Cinematic Contrast Gradient */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(15,23,42,0.75) 0%, rgba(15,23,42,0.18) 34%, rgba(15,23,42,0.42) 64%, rgba(15,23,42,0.94) 100%)',
        }}
      />

      {/* Voiceover + Soft Upbeat Background Music */}
      {audioFile ? <Audio src={staticFile(audioFile)} volume={1} /> : null}
      {bgmFile ? (
        <Audio
          src={staticFile(bgmFile)}
          loop
          volume={(f) =>
            interpolate(
              f,
              [0, 20, Math.max(25, durationInFrames - 30), durationInFrames],
              [0, 0.14, 0.14, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            )
          }
        />
      ) : null}

      {/* Top Live Status Header */}
      <div
        style={{
          position: 'absolute',
          top: 84,
          left: 48,
          right: 48,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            background: 'linear-gradient(90deg, #e11d48, #f97316)',
            color: '#ffffff',
            padding: '13px 26px',
            borderRadius: 999,
            fontSize: 28,
            fontWeight: 900,
            letterSpacing: 1.2,
            boxShadow: '0 10px 28px rgba(225,29,72,0.5)',
          }}
        >
          ESIMALLS.COM
        </div>

        <div
          style={{
            backgroundColor: 'rgba(15,23,42,0.68)',
            border: '2px solid rgba(255,255,255,0.32)',
            color: '#ffffff',
            padding: '11px 22px',
            borderRadius: 999,
            fontSize: 25,
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <SignalBars frame={frame} />
          <span>5G {country}</span>
        </div>
      </div>

      {/* Tilted Price Sticker (visible during body) */}
      {!isOutro && (
        <div
          style={{
            position: 'absolute',
            top: 196,
            right: 52,
            transform: `rotate(-3deg) scale(${interpolate(Math.sin(frame / 10), [-1, 1], [0.97, 1.04])})`,
            backgroundColor: '#fde047',
            color: '#0f172a',
            padding: '12px 26px',
            borderRadius: 20,
            fontSize: 30,
            fontWeight: 900,
            boxShadow: '0 14px 32px rgba(0,0,0,0.45)',
            border: '3px solid #ffffff',
          }}
        >
          CHỈ TỪ {minPrice}
        </div>
      )}

      {/* Center Motion Focus: Kinetic Text / QR Scan Widget / Outro CTA */}
      {!isOutro ? (
        <div
          style={{
            position: 'absolute',
            top: 430,
            left: 52,
            right: 52,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 28,
          }}
        >
          {centerText && (
            <div
              style={{
                transform: `translateY(${interpolate(textSpring, [0, 1], [34, 0])}px) scale(${interpolate(textSpring, [0, 1], [0.88, 1])})`,
                opacity: textSpring,
                background: isHookPhase
                  ? 'linear-gradient(135deg, rgba(225,29,72,0.95), rgba(234,88,12,0.95))'
                  : 'rgba(15, 23, 42, 0.72)',
                border: isHookPhase ? '4px solid #fde047' : '2.5px solid rgba(255,255,255,0.32)',
                borderRadius: 34,
                padding: '28px 40px',
                color: '#ffffff',
                fontSize: isHookPhase ? 62 : 54,
                fontWeight: 900,
                lineHeight: 1.18,
                textAlign: 'center',
                textTransform: 'uppercase',
                textShadow: '0 6px 18px rgba(0,0,0,0.45)',
                boxShadow: '0 22px 55px rgba(0,0,0,0.5)',
              }}
            >
              {centerText}
            </div>
          )}

          {isQrScene ? (
            <QrScanWidget frame={sceneLocalFrame} fps={fps} />
          ) : (
            <div
              style={{
                backgroundColor: 'rgba(255,255,255,0.94)',
                color: '#0f172a',
                borderRadius: 999,
                padding: '13px 30px',
                fontSize: 27,
                fontWeight: 800,
                boxShadow: '0 12px 30px rgba(0,0,0,0.35)',
              }}
            >
              Nhà mạng: <span style={{ color: '#e11d48' }}>{carriers}</span>
            </div>
          )}
        </div>
      ) : (
        <div
          style={{
            position: 'absolute',
            top: 440,
            left: 56,
            right: 56,
            transform: `scale(${interpolate(outroSpring, [0, 1], [0.82, 1])})`,
            opacity: outroSpring,
            background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
            borderRadius: 44,
            padding: '44px 36px',
            textAlign: 'center',
            boxShadow: '0 26px 65px rgba(225,29,72,0.6)',
            border: '4px solid rgba(255,255,255,0.4)',
          }}
        >
          <div style={{ color: '#fef08a', fontSize: 30, fontWeight: 900, letterSpacing: 1.4 }}>
            QUÉT QR 1 PHÚT • GIỮ SIM CHÍNH
          </div>
          <div
            style={{
              marginTop: 22,
              backgroundColor: '#ffffff',
              color: '#be123c',
              borderRadius: 26,
              padding: '20px 36px',
              fontSize: 58,
              fontWeight: 900,
              letterSpacing: 3,
              display: 'inline-block',
              boxShadow: '0 12px 28px rgba(0,0,0,0.2)',
            }}
          >
            MÃ: {promoCode}
          </div>
          <div
            style={{
              marginTop: 24,
              color: '#ffffff',
              fontSize: 34,
              fontWeight: 900,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <span>Đặt ngay tại esimalls.com</span>
            <span style={{ display: 'inline-block', transform: `translateY(${bounceArrowY}px)` }}>👇</span>
          </div>
        </div>
      )}

      {/* TikTok-Style Karaoke Micro-Chunk Subtitles (No Ugly Box, Bold Outline + Yellow Keywords) */}
      {activeCue && (
        <div
          style={{
            position: 'absolute',
            bottom: 310,
            left: 44,
            right: 44,
            display: 'flex',
            justifyContent: 'center',
            transform: `scale(${interpolate(cuePop, [0, 1], [0.86, 1])})`,
          }}
        >
          <div
            style={{
              fontSize: 56,
              fontWeight: 900,
              lineHeight: 1.24,
              textAlign: 'center',
              letterSpacing: 0.3,
              textShadow:
                '0 5px 0 #000000, 0 -3px 0 #000000, 3px 0 0 #000000, -3px 0 0 #000000, 3px 3px 0 #000000, -3px -3px 0 #000000, 0 12px 28px rgba(0,0,0,0.85)',
            }}
          >
            {activeCue.text.split(' ').map((word, idx) => (
              <span
                key={`${activeCueIdx}-${idx}`}
                style={{
                  color: isHighlightWord(word, promoCode) ? '#fde047' : '#ffffff',
                  marginRight: 11,
                  display: 'inline-block',
                }}
              >
                {word}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Bottom Progress Bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 12,
          backgroundColor: 'rgba(255,255,255,0.22)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${(frame / Math.max(1, durationInFrames)) * 100}%`,
            background: 'linear-gradient(90deg, #fde047, #f43f5e, #fb923c)',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
