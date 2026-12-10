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
  if (/\d/.test(w)) return true;
  return ['esim', 'esimalls', 'qr', 'otp', 'roaming', 'miễn', 'phí', 'giảm', 'ưu', 'đãi', 'hoàn'].includes(w);
}

const BrandLogo: React.FC = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
    <div
      style={{
        width: 58,
        height: 58,
        borderRadius: 16,
        background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 34,
        fontWeight: 900,
        boxShadow: '0 8px 22px rgba(225,29,72,0.4)',
      }}
    >
      E
    </div>
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <span
        style={{
          fontSize: 30,
          fontWeight: 900,
          color: '#e11d48',
          letterSpacing: 1,
          lineHeight: 1.05,
        }}
      >
        ESIMALLS
      </span>
      <span style={{ fontSize: 16, fontWeight: 800, color: '#475569', letterSpacing: 1.4 }}>
        ESIMALLS.COM
      </span>
    </div>
  </div>
);

const QrScanCard: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
  const scanY = interpolate(Math.sin(frame / 8), [-1, 1], [10, 126]);
  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 150 } });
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
        backgroundColor: 'rgba(255,255,255,0.93)',
        borderRadius: 32,
        padding: '26px 32px',
        display: 'flex',
        alignItems: 'center',
        gap: 26,
        border: '2px solid rgba(255,255,255,0.9)',
        boxShadow: '0 22px 50px rgba(15,23,42,0.28)',
      }}
    >
      <div
        style={{
          position: 'relative',
          width: 142,
          height: 142,
          backgroundColor: '#ffffff',
          borderRadius: 18,
          padding: 12,
          border: '3px solid #0f172a',
          display: 'grid',
          gridTemplateColumns: 'repeat(7, 1fr)',
          gap: 3,
          overflow: 'hidden',
          flexShrink: 0,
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span
          style={{
            fontSize: 22,
            fontWeight: 900,
            color: '#e11d48',
            letterSpacing: 1,
          }}
        >
          NHẬN MÃ QR QUA EMAIL
        </span>
        <span style={{ fontSize: 34, fontWeight: 900, color: '#0f172a', lineHeight: 1.15 }}>
          Quét QR kích hoạt 1 phút
        </span>
        <span style={{ fontSize: 24, fontWeight: 600, color: '#475569' }}>
          ✓ Không tháo SIM chính • ✓ Nhận OTP bình thường
        </span>
      </div>
    </div>
  );
};

export const EsimShort: React.FC<EsimShortProps> = ({
  country,
  carriers,
  minPrice,
  promoCode,
  hotline,
  benefits,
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

  const punchZoom = interpolate(sceneLocalFrame, [0, 8], [1.18, 1.05], { extrapolateRight: 'clamp' });
  const driftZoom = activeSceneIdx % 2 === 0
    ? interpolate(sceneProgress, [0, 1], [0, 0.1])
    : interpolate(sceneProgress, [0, 1], [0.1, 0]);
  const zoom = punchZoom + driftZoom;
  const panX = activeSceneIdx % 2 === 0
    ? interpolate(sceneProgress, [0, 1], [-18, 18])
    : interpolate(sceneProgress, [0, 1], [18, -18]);

  const crossfadeOpacity = activeSceneIdx === 0
    ? 1
    : interpolate(sceneLocalFrame, [0, 10], [0, 1], { extrapolateRight: 'clamp' });

  const activeCueIdx = subtitles.findIndex(
    (c) => currentSec >= c.startSec && currentSec <= c.endSec
  );
  const activeCue = activeCueIdx >= 0 ? subtitles[activeCueIdx] : null;
  const cueLocalFrame = activeCue ? Math.max(0, frame - activeCue.startSec * fps) : 0;
  const cuePop = spring({ frame: cueLocalFrame, fps, config: { damping: 12, stiffness: 220 } });

  const cardSpring = spring({ frame: sceneLocalFrame, fps, config: { damping: 13, stiffness: 150 } });
  const bounceArrowY = Math.sin(frame / 5) * 9;

  const phase = activeScene?.phase || 'hook';
  const activeVideo = activeScene?.video || '';
  const activeImg = activeScene?.image || '';
  const prevImg = prevScene?.image || '';

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#0f172a',
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        overflow: 'hidden',
      }}
    >
      {/* Background Video Clips (Pixabay / Custom Veo Clips) or Ken Burns Photos */}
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
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </AbsoluteFill>
            </Sequence>
          );
        })
      ) : (
        <>
          {prevImg && crossfadeOpacity < 1 && (
            <AbsoluteFill>
              <Img
                src={staticFile(prevImg)}
                style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.1)' }}
              />
            </AbsoluteFill>
          )}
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
              style={{ background: 'linear-gradient(135deg, #fff1f2 0%, #ffe4e6 50%, #ffedd5 100%)' }}
            />
          )}
        </>
      )}

      {/* Bright Clean Editorial Overlay (keeps video crisp while ensuring text legibility) */}
      <AbsoluteFill
        style={{
          background:
            'linear-gradient(180deg, rgba(15,23,42,0.45) 0%, rgba(15,23,42,0.10) 35%, rgba(15,23,42,0.28) 68%, rgba(15,23,42,0.84) 100%)',
        }}
      />

      {/* Voiceover + Soft Upbeat BGM */}
      {audioFile ? <Audio src={staticFile(audioFile)} volume={1} /> : null}
      {bgmFile ? (
        <Audio
          src={staticFile(bgmFile)}
          loop
          volume={(f) =>
            interpolate(
              f,
              [0, 20, Math.max(25, durationInFrames - 30), durationInFrames],
              [0, 0.13, 0.13, 0],
              { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
            )
          }
        />
      ) : null}

      {/* Top Glass Header Bar (ESIMALLS Logo + Destination Pill) */}
      <div
        style={{
          position: 'absolute',
          top: 80,
          left: 44,
          right: 44,
          backgroundColor: 'rgba(255,255,255,0.92)',
          borderRadius: 999,
          padding: '14px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 14px 36px rgba(15,23,42,0.22)',
          border: '2px solid rgba(255,255,255,0.95)',
        }}
      >
        <BrandLogo />
        <div
          style={{
            background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
            color: '#ffffff',
            padding: '12px 24px',
            borderRadius: 999,
            fontSize: 24,
            fontWeight: 900,
            letterSpacing: 0.4,
          }}
        >
          eSIM {country.toUpperCase()}
        </div>
      </div>

      {/* Phase-Specific Motion Overlay (ESIMALLS White + Charcoal + Rose-Orange Gradient Identity) */}
      <div
        style={{
          position: 'absolute',
          top: phase === 'cta' ? 370 : 340,
          left: 48,
          right: 48,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 24,
        }}
      >
        {/* Phase 1: Hook */}
        {phase === 'hook' && (
          <div
            style={{
              transform: `scale(${interpolate(cardSpring, [0, 1], [0.88, 1])})`,
              opacity: cardSpring,
              background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
              color: '#ffffff',
              borderRadius: 36,
              padding: '32px 40px',
              textAlign: 'center',
              fontSize: 54,
              fontWeight: 900,
              lineHeight: 1.2,
              border: '4px solid rgba(255,255,255,0.85)',
              boxShadow: '0 22px 54px rgba(225,29,72,0.45)',
            }}
          >
            {activeScene?.on_screen_text}
          </div>
        )}

        {/* Phase 2: Solution + QR Scan Widget */}
        {phase === 'solution' && (
          <>
            <div
              style={{
                transform: `translateY(${interpolate(cardSpring, [0, 1], [24, 0])}px)`,
                opacity: cardSpring,
                backgroundColor: 'rgba(255,255,255,0.94)',
                color: '#0f172a',
                borderRadius: 28,
                padding: '22px 34px',
                fontSize: 40,
                fontWeight: 900,
                textAlign: 'center',
                boxShadow: '0 16px 38px rgba(15,23,42,0.25)',
              }}
            >
              {activeScene?.on_screen_text}
            </div>
            <QrScanCard frame={sceneLocalFrame} fps={fps} />
          </>
        )}

        {/* Phase 3: 3 Core Benefits (Glassmorphism List) */}
        {phase === 'benefits' && (
          <div
            style={{
              width: '100%',
              backgroundColor: 'rgba(255,255,255,0.92)',
              borderRadius: 34,
              padding: '30px 32px',
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
              border: '2px solid rgba(255,255,255,0.95)',
              boxShadow: '0 22px 52px rgba(15,23,42,0.28)',
              transform: `scale(${interpolate(cardSpring, [0, 1], [0.92, 1])})`,
              opacity: cardSpring,
            }}
          >
            <div style={{ fontSize: 28, fontWeight: 900, color: '#e11d48', letterSpacing: 0.6 }}>
              ✨ 3 LỢI ÍCH KHI CHỌN ESIMALLS
            </div>
            {(benefits.length > 0 ? benefits : [
              `Sóng 4G/5G mạnh từ ${carriers}`,
              'Nhận mã QR qua Email trong 5 phút',
              `Giá chỉ từ ${minPrice} • Hoàn tiền 100% nếu lỗi`,
            ]).slice(0, 3).map((b, i) => {
              const itemSpring = spring({
                frame: Math.max(0, sceneLocalFrame - i * 18),
                fps,
                config: { damping: 14, stiffness: 160 },
              });
              return (
                <div
                  key={i}
                  style={{
                    transform: `translateX(${interpolate(itemSpring, [0, 1], [-30, 0])}px)`,
                    opacity: itemSpring,
                    backgroundColor: '#fff1f2',
                    borderLeft: '8px solid #e11d48',
                    borderRadius: 20,
                    padding: '18px 24px',
                    fontSize: 30,
                    fontWeight: 800,
                    color: '#0f172a',
                    lineHeight: 1.25,
                  }}
                >
                  {b}
                </div>
              );
            })}
          </div>
        )}

        {/* Phase 4: Check Device (*#06#) & Price */}
        {phase === 'check_price' && (
          <div
            style={{
              width: '100%',
              backgroundColor: 'rgba(255,255,255,0.94)',
              borderRadius: 34,
              padding: '32px 34px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 18,
              boxShadow: '0 22px 52px rgba(15,23,42,0.28)',
              transform: `scale(${interpolate(cardSpring, [0, 1], [0.9, 1])})`,
              opacity: cardSpring,
            }}
          >
            <div style={{ fontSize: 26, fontWeight: 800, color: '#475569' }}>
              KIỂM TRA MÁY HỖ TRỢ eSIM TRONG 5 GIÂY
            </div>
            <div
              style={{
                backgroundColor: '#0f172a',
                color: '#fde047',
                padding: '16px 42px',
                borderRadius: 22,
                fontSize: 48,
                fontWeight: 900,
                letterSpacing: 3,
              }}
            >
              *#06# → Có EID
            </div>
            <div
              style={{
                background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
                color: '#ffffff',
                padding: '16px 36px',
                borderRadius: 999,
                fontSize: 38,
                fontWeight: 900,
              }}
            >
              Gói {country} chỉ từ {minPrice}
            </div>
          </div>
        )}

        {/* Phase 5: Glassmorphism TVC Outro CTA (Matches Reference Video) */}
        {phase === 'cta' && (
          <div
            style={{
              width: '100%',
              backgroundColor: 'rgba(255,255,255,0.94)',
              borderRadius: 40,
              padding: '40px 36px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 20,
              border: '3px solid rgba(255,255,255,0.98)',
              boxShadow: '0 28px 65px rgba(15,23,42,0.38)',
              transform: `scale(${interpolate(cardSpring, [0, 1], [0.86, 1])})`,
              opacity: cardSpring,
            }}
          >
            <div style={{ fontSize: 32, fontWeight: 900, color: '#e11d48', letterSpacing: 1 }}>
              eSIM DU LỊCH {country.toUpperCase()}
            </div>

            <div
              style={{
                width: '100%',
                backgroundColor: '#fff1f2',
                borderRadius: 24,
                padding: '20px 26px',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                fontSize: 28,
                fontWeight: 800,
                color: '#0f172a',
              }}
            >
              <div>⚡ Nhận mã QR qua Email trong 5 phút</div>
              <div>📶 4G/5G {carriers} • Giá từ {minPrice}</div>
              <div>🛡️ Bảo hành &amp; Hoàn tiền 100% nếu lỗi</div>
            </div>

            <div
              style={{
                background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
                color: '#ffffff',
                borderRadius: 999,
                padding: '20px 48px',
                fontSize: 40,
                fontWeight: 900,
                boxShadow: '0 14px 34px rgba(225,29,72,0.45)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <span>MUA NGAY • MÃ {promoCode}</span>
              <span style={{ display: 'inline-block', transform: `translateY(${bounceArrowY}px)` }}>👇</span>
            </div>

            <div style={{ fontSize: 30, fontWeight: 900, color: '#0f172a', marginTop: 4 }}>
              esimalls.com &nbsp;|&nbsp; Zalo: <span style={{ color: '#e11d48' }}>{hotline}</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Karaoke Subtitles */}
      {activeCue && (
        <div
          style={{
            position: 'absolute',
            bottom: 260,
            left: 44,
            right: 44,
            display: 'flex',
            justifyContent: 'center',
            transform: `scale(${interpolate(cuePop, [0, 1], [0.88, 1])})`,
          }}
        >
          <div
            style={{
              fontSize: 52,
              fontWeight: 900,
              lineHeight: 1.24,
              textAlign: 'center',
              textShadow:
                '0 5px 0 #000000, 0 -3px 0 #000000, 3px 0 0 #000000, -3px 0 0 #000000, 3px 3px 0 #000000, -3px -3px 0 #000000, 0 12px 26px rgba(0,0,0,0.85)',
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

      {/* Progress Bar */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 12,
          backgroundColor: 'rgba(255,255,255,0.25)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${(frame / Math.max(1, durationInFrames)) * 100}%`,
            background: 'linear-gradient(90deg, #e11d48, #f97316, #fde047)',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
