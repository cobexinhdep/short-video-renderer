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
  hook_3s,
  country,
  carriers,
  minPrice,
  promoCode,
  scenes,
  subtitles,
  audioFile,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const currentSec = frame / fps;

  // Tìm cảnh hiện tại theo second_start & duration_sec
  const safeScenes = scenes.length > 0 ? scenes : [];
  let activeSceneIdx = safeScenes.findIndex(
    (s) => currentSec >= s.second_start && currentSec < s.second_start + s.duration_sec
  );
  if (activeSceneIdx === -1) activeSceneIdx = Math.max(0, safeScenes.length - 1);
  const activeScene = safeScenes[activeSceneIdx];

  const sceneStartFrame = activeScene ? activeScene.second_start * fps : 0;
  const sceneDurFrames = activeScene ? Math.max(1, activeScene.duration_sec * fps) : durationInFrames;
  const sceneLocalFrame = Math.max(0, frame - sceneStartFrame);
  const sceneProgress = Math.min(1, sceneLocalFrame / sceneDurFrames);

  // Smooth Ken Burns zoom + pan luân phiên giữa các cảnh
  const zoom = activeSceneIdx % 2 === 0
    ? interpolate(sceneProgress, [0, 1], [1.04, 1.18])
    : interpolate(sceneProgress, [0, 1], [1.18, 1.04]);
  const panX = activeSceneIdx % 2 === 0
    ? interpolate(sceneProgress, [0, 1], [-16, 16])
    : interpolate(sceneProgress, [0, 1], [16, -16]);

  const textSpring = spring({
    frame: sceneLocalFrame,
    fps,
    config: { damping: 14, stiffness: 150 },
  });

  const activeCue =
    subtitles.find((c) => currentSec >= c.startSec && currentSec <= c.endSec) ||
    subtitles[subtitles.length - 1];

  const isHookPhase = currentSec < 3.2;
  const isOutro = frame >= durationInFrames - Math.round(fps * 4.5);

  const outroSpring = spring({
    frame: Math.max(0, frame - (durationInFrames - Math.round(fps * 4.5))),
    fps,
    config: { damping: 14, stiffness: 140 },
  });

  const activeImg = activeScene?.image || '';
  const centerText = (isHookPhase && hook_3s) ? hook_3s : (activeScene?.on_screen_text || '');

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0f172a',
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Background Photo per Scene with Ken Burns Motion */}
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

      {/* Dark Gradient Overlay */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(15,23,42,0.72) 0%, rgba(15,23,42,0.28) 38%, rgba(15,23,42,0.52) 68%, rgba(15,23,42,0.92) 100%)',
        }}
      />

      {/* Voiceover Audio */}
      {audioFile ? <Audio src={staticFile(audioFile)} /> : null}

      {/* Top Brand Header */}
      <div
        style={{
          position: 'absolute',
          top: 86,
          left: 52,
          right: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            backgroundColor: '#e11d48',
            color: '#ffffff',
            padding: '13px 26px',
            borderRadius: 999,
            fontSize: 28,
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
            padding: '11px 24px',
            borderRadius: 999,
            fontSize: 26,
            fontWeight: 800,
          }}
        >
          eSIM {country} • Từ {minPrice}
        </div>
      </div>

      {/* Center Kinetic On-Screen Text (<= 7 words per scene) OR Outro CTA */}
      {!isOutro ? (
        <div
          style={{
            position: 'absolute',
            top: 620,
            left: 56,
            right: 56,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 28,
            transform: `translateY(${interpolate(textSpring, [0, 1], [32, 0])}px) scale(${interpolate(textSpring, [0, 1], [0.92, 1])})`,
            opacity: textSpring,
          }}
        >
          {centerText && (
            <div
              style={{
                backgroundColor: isHookPhase ? 'rgba(225, 29, 72, 0.92)' : 'rgba(15, 23, 42, 0.78)',
                border: '3px solid rgba(255, 255, 255, 0.35)',
                borderRadius: 34,
                padding: '30px 42px',
                color: '#ffffff',
                fontSize: 60,
                fontWeight: 900,
                lineHeight: 1.18,
                textAlign: 'center',
                textTransform: 'uppercase',
                textShadow: '0 4px 16px rgba(0,0,0,0.45)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.45)',
              }}
            >
              {centerText}
            </div>
          )}

          {/* Compact Price & Carrier Pill */}
          <div
            style={{
              backgroundColor: 'rgba(255,255,255,0.95)',
              color: '#0f172a',
              borderRadius: 999,
              padding: '14px 32px',
              fontSize: 28,
              fontWeight: 800,
              boxShadow: '0 12px 30px rgba(0,0,0,0.35)',
            }}
          >
            4G/5G {carriers} &nbsp;•&nbsp; <span style={{ color: '#e11d48' }}>Chỉ từ {minPrice}</span>
          </div>
        </div>
      ) : (
        <div
          style={{
            position: 'absolute',
            top: 520,
            left: 60,
            right: 60,
            transform: `scale(${interpolate(outroSpring, [0, 1], [0.88, 1])})`,
            opacity: outroSpring,
            background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
            borderRadius: 42,
            padding: '44px 38px',
            textAlign: 'center',
            boxShadow: '0 24px 60px rgba(225,29,72,0.55)',
          }}
        >
          <div style={{ color: '#ffe4e6', fontSize: 30, fontWeight: 800, letterSpacing: 1.5 }}>
            QUÉT QR 1 PHÚT • GIỮ SIM CHÍNH
          </div>
          <div
            style={{
              marginTop: 20,
              backgroundColor: '#ffffff',
              color: '#be123c',
              borderRadius: 24,
              padding: '18px 34px',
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

      {/* Synced Voiceover Subtitles (Bottom Safe Zone) */}
      {activeCue && (
        <div
          style={{
            position: 'absolute',
            bottom: 310,
            left: 52,
            right: 52,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              backgroundColor: 'rgba(0, 0, 0, 0.74)',
              border: '2px solid rgba(255,255,255,0.18)',
              borderRadius: 26,
              padding: '22px 32px',
              color: '#ffffff',
              fontSize: 42,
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

      {/* Bottom Progress Bar */}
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
