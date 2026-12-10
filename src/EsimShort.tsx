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

function isHighlightWord(word: string): boolean {
  const w = word.toLowerCase().replace(/[.,!?…:()]/g, '');
  if (!w) return false;
  if (/\d/.test(w)) return true;
  return ['esim', 'esimalls', 'qr', 'otp', 'roaming', 'miễn', 'phí', 'hoàn', 'eid'].includes(w);
}

const BrandLogo: React.FC = () => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
    <div
      style={{
        width: 56,
        height: 56,
        borderRadius: 16,
        background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 34,
        fontWeight: 900,
        boxShadow: '0 8px 22px rgba(225,29,72,0.38)',
      }}
    >
      E
    </div>
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <span
        style={{
          fontSize: 28,
          fontWeight: 900,
          color: '#e11d48',
          letterSpacing: 1,
          lineHeight: 1.05,
        }}
      >
        ESIMALLS
      </span>
      <span style={{ fontSize: 15, fontWeight: 800, color: '#334155', letterSpacing: 1.3 }}>
        ESIMALLS.COM
      </span>
    </div>
  </div>
);

const QrScanMini: React.FC<{ frame: number }> = ({ frame }) => {
  const scanY = interpolate(Math.sin(frame / 8), [-1, 1], [10, 134]);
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
        position: 'relative',
        width: 152,
        height: 152,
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
          style={{ backgroundColor: cell ? '#0f172a' : 'transparent', borderRadius: 2 }}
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
  );
};

export const EsimShort: React.FC<EsimShortProps> = ({
  country,
  airport,
  carriers,
  minPrice,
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

  const punchZoom = interpolate(sceneLocalFrame, [0, 8], [1.14, 1.03], { extrapolateRight: 'clamp' });
  const driftZoom = activeSceneIdx % 2 === 0
    ? interpolate(sceneProgress, [0, 1], [0, 0.08])
    : interpolate(sceneProgress, [0, 1], [0.08, 0]);
  const zoom = punchZoom + driftZoom;
  const panX = activeSceneIdx % 2 === 0
    ? interpolate(sceneProgress, [0, 1], [-16, 16])
    : interpolate(sceneProgress, [0, 1], [16, -16]);

  const crossfadeOpacity = activeSceneIdx === 0
    ? 1
    : interpolate(sceneLocalFrame, [0, 10], [0, 1], { extrapolateRight: 'clamp' });

  const activeCueIdx = subtitles.findIndex(
    (c) => currentSec >= c.startSec && currentSec <= c.endSec
  );
  const activeCue = activeCueIdx >= 0 ? subtitles[activeCueIdx] : null;
  const cueLocalFrame = activeCue ? Math.max(0, frame - activeCue.startSec * fps) : 0;
  const cuePop = spring({ frame: cueLocalFrame, fps, config: { damping: 14, stiffness: 220 } });

  const cardSpring = spring({ frame: sceneLocalFrame, fps, config: { damping: 14, stiffness: 145 } });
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
      {/* Full-bleed 16:9 Widescreen Video Clips or Ken Burns Photos */}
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
                style={{ width: '100%', height: '100%', objectFit: 'cover', transform: 'scale(1.08)' }}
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

      {/* Subtle Cinematic Vignette (bright left for subject/scene, soft contrast right for UI card) */}
      <AbsoluteFill
        style={{
          background:
            phase === 'cta'
              ? 'linear-gradient(135deg, rgba(255,241,242,0.88) 0%, rgba(255,237,213,0.84) 100%)'
              : 'linear-gradient(90deg, rgba(15,23,42,0.12) 0%, rgba(15,23,42,0.18) 52%, rgba(15,23,42,0.52) 100%)',
        }}
      />

      {/* Voiceover + Soft BGM */}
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

      {/* Top Left ESIMALLS Logo + Top Center Destination Pill (like reference TVC) */}
      <div
        style={{
          position: 'absolute',
          top: 42,
          left: 56,
          right: 56,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            backgroundColor: 'rgba(255,255,255,0.92)',
            borderRadius: 999,
            padding: '10px 26px 10px 14px',
            boxShadow: '0 10px 28px rgba(15,23,42,0.18)',
            border: '2px solid rgba(255,255,255,0.95)',
          }}
        >
          <BrandLogo />
        </div>

        <div
          style={{
            backgroundColor: 'rgba(255,255,255,0.92)',
            borderRadius: 999,
            padding: '14px 36px',
            fontSize: 28,
            fontWeight: 900,
            color: '#0f172a',
            letterSpacing: 0.8,
            boxShadow: '0 10px 28px rgba(15,23,42,0.18)',
            border: '2px solid rgba(255,255,255,0.95)',
          }}
        >
          eSIM DU LỊCH <span style={{ color: '#e11d48' }}>{country.toUpperCase()}</span>
        </div>
      </div>

      {/* Right-Aligned Clean UI Panel (Split 16:9 — does not cover left/center subject!) */}
      {phase !== 'cta' ? (
        <div
          style={{
            position: 'absolute',
            top: 175,
            right: 60,
            width: 720,
            transform: `translateX(${interpolate(cardSpring, [0, 1], [60, 0])}px)`,
            opacity: cardSpring,
          }}
        >
          {/* Phase 1: Hook */}
          {phase === 'hook' && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(255,241,242,0.95) 100%)',
                borderRadius: 34,
                padding: '38px 42px',
                border: '3px solid rgba(255,255,255,0.98)',
                boxShadow: '0 24px 60px rgba(15,23,42,0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
              }}
            >
              <div
                style={{
                  display: 'inline-block',
                  alignSelf: 'flex-start',
                  background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
                  color: '#ffffff',
                  padding: '8px 22px',
                  borderRadius: 999,
                  fontSize: 22,
                  fontWeight: 900,
                  letterSpacing: 1,
                }}
              >
                ✈️ {airport.toUpperCase()}
              </div>
              <div
                style={{
                  fontSize: 48,
                  fontWeight: 900,
                  color: '#0f172a',
                  lineHeight: 1.18,
                }}
              >
                {activeScene?.on_screen_text || `HẠ CÁNH ${airport.toUpperCase()} SỢ MẤT MẠNG?`}
              </div>
              <div style={{ fontSize: 26, fontWeight: 700, color: '#475569' }}>
                Bật sóng <strong style={{ color: '#e11d48' }}>4G/5G {carriers}</strong> ngay khi máy bay vừa chạm đất.
              </div>
            </div>
          )}

          {/* Phase 2: Solution + QR Scan */}
          {phase === 'solution' && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(255,241,242,0.95) 100%)',
                borderRadius: 34,
                padding: '34px 38px',
                border: '3px solid rgba(255,255,255,0.98)',
                boxShadow: '0 24px 60px rgba(15,23,42,0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: 24,
              }}
            >
              <div style={{ fontSize: 36, fontWeight: 900, color: '#e11d48', lineHeight: 1.2 }}>
                {activeScene?.on_screen_text || `eSIM DU LỊCH ${country.toUpperCase()} - BẬT LÀ DÙNG`}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 26 }}>
                <QrScanMini frame={sceneLocalFrame} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ fontSize: 28, fontWeight: 900, color: '#0f172a' }}>
                    Nhận mã QR qua Email trong 5 phút
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 600, color: '#475569', lineHeight: 1.35 }}>
                    ✓ Không cần tháo SIM gốc<br />
                    ✓ Giữ nguyên số nhận OTP ngân hàng
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Phase 3: 3 Core Benefits */}
          {phase === 'benefits' && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(255,241,242,0.95) 100%)',
                borderRadius: 34,
                padding: '34px 38px',
                border: '3px solid rgba(255,255,255,0.98)',
                boxShadow: '0 24px 60px rgba(15,23,42,0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: 18,
              }}
            >
              <div style={{ fontSize: 26, fontWeight: 900, color: '#e11d48', letterSpacing: 0.8 }}>
                ✨ 3 LỢI ÍCH NỔI BẬT TẠI ESIMALLS
              </div>
              {(benefits.length > 0
                ? benefits
                : ['4G/5G Tốc độ cao', 'Không cần hộ chiếu', 'Nhận mã QR qua Email trong 5 phút']
              )
                .slice(0, 3)
                .map((b, i) => {
                  const itemSpring = spring({
                    frame: Math.max(0, sceneLocalFrame - i * 16),
                    fps,
                    config: { damping: 14, stiffness: 160 },
                  });
                  return (
                    <div
                      key={i}
                      style={{
                        transform: `translateX(${interpolate(itemSpring, [0, 1], [40, 0])}px)`,
                        opacity: itemSpring,
                        backgroundColor: '#ffffff',
                        borderLeft: '8px solid #e11d48',
                        borderRadius: 20,
                        padding: '18px 24px',
                        fontSize: 28,
                        fontWeight: 800,
                        color: '#0f172a',
                        boxShadow: '0 8px 20px rgba(15,23,42,0.08)',
                      }}
                    >
                      {b}
                    </div>
                  );
                })}
            </div>
          )}

          {/* Phase 4: Check Device (*#06#) & Price + 100% Refund Badge */}
          {phase === 'check_price' && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(255,241,242,0.95) 100%)',
                borderRadius: 34,
                padding: '36px 40px',
                border: '3px solid rgba(255,255,255,0.98)',
                boxShadow: '0 24px 60px rgba(15,23,42,0.28)',
                display: 'flex',
                flexDirection: 'column',
                gap: 20,
              }}
            >
              <div style={{ fontSize: 24, fontWeight: 800, color: '#475569', letterSpacing: 0.6 }}>
                KIỂM TRA TƯƠNG THÍCH eSIM TRONG 5 GIÂY
              </div>
              <div
                style={{
                  backgroundColor: '#0f172a',
                  color: '#fde047',
                  padding: '18px 30px',
                  borderRadius: 22,
                  fontSize: 40,
                  fontWeight: 900,
                  letterSpacing: 2,
                  textAlign: 'center',
                }}
              >
                Bấm *#06# → Có mã EID
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
                <div
                  style={{
                    flex: 1,
                    background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
                    color: '#ffffff',
                    padding: '18px 26px',
                    borderRadius: 22,
                    fontSize: 34,
                    fontWeight: 900,
                    textAlign: 'center',
                  }}
                >
                  Giá chỉ từ {minPrice}
                </div>
                <div
                  style={{
                    backgroundColor: '#ecfdf5',
                    border: '2px solid #10b981',
                    color: '#047857',
                    padding: '18px 22px',
                    borderRadius: 22,
                    fontSize: 24,
                    fontWeight: 900,
                    textAlign: 'center',
                  }}
                >
                  🛡️ Hoàn tiền 100%
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Phase 5: Full Widescreen 16:9 Glassmorphism End-Card (Matches Reference Video) */
        <div
          style={{
            position: 'absolute',
            top: 185,
            left: 160,
            right: 160,
            backgroundColor: 'rgba(255,255,255,0.92)',
            borderRadius: 44,
            padding: '50px 64px',
            border: '3px solid rgba(255,255,255,0.98)',
            boxShadow: '0 30px 75px rgba(15,23,42,0.22)',
            transform: `scale(${interpolate(cardSpring, [0, 1], [0.92, 1])})`,
            opacity: cardSpring,
            display: 'flex',
            flexDirection: 'column',
            gap: 32,
          }}
        >
          <div style={{ fontSize: 42, fontWeight: 900, color: '#e11d48', letterSpacing: 1 }}>
            ✨ eSIM DU LỊCH {country.toUpperCase()} — ESIMALLS.COM
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
            <div
              style={{
                backgroundColor: '#fff1f2',
                borderRadius: 24,
                padding: '22px 28px',
                fontSize: 28,
                fontWeight: 800,
                color: '#0f172a',
              }}
            >
              ⚡ Nhận mã QR qua Email trong 5 phút
            </div>
            <div
              style={{
                backgroundColor: '#fff1f2',
                borderRadius: 24,
                padding: '22px 28px',
                fontSize: 28,
                fontWeight: 800,
                color: '#0f172a',
              }}
            >
              📶 4G/5G {carriers} • Không cần hộ chiếu
            </div>
            <div
              style={{
                backgroundColor: '#fff1f2',
                borderRadius: 24,
                padding: '22px 28px',
                fontSize: 28,
                fontWeight: 800,
                color: '#0f172a',
              }}
            >
              💰 Giá chỉ từ {minPrice} • Giữ SIM gốc
            </div>
            <div
              style={{
                backgroundColor: '#ecfdf5',
                borderRadius: 24,
                padding: '22px 28px',
                fontSize: 28,
                fontWeight: 800,
                color: '#047857',
              }}
            >
              🛡️ Bảo hành &amp; Hoàn tiền 100% nếu lỗi
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 38, fontWeight: 900, color: '#0f172a' }}>esimalls.com</span>
              <span style={{ fontSize: 32, fontWeight: 800, color: '#e11d48' }}>
                Hotline / Zalo: {hotline}
              </span>
            </div>
            <div
              style={{
                background: 'linear-gradient(135deg, #e11d48 0%, #f97316 100%)',
                color: '#ffffff',
                borderRadius: 999,
                padding: '22px 64px',
                fontSize: 38,
                fontWeight: 900,
                boxShadow: '0 16px 38px rgba(225,29,72,0.42)',
              }}
            >
              MUA NGAY →
            </div>
          </div>
        </div>
      )}

      {/* Clean Bottom Widescreen Subtitle Pill */}
      {activeCue && (
        <div
          style={{
            position: 'absolute',
            bottom: 62,
            left: 120,
            right: 120,
            display: 'flex',
            justifyContent: 'center',
            transform: `scale(${interpolate(cuePop, [0, 1], [0.94, 1])})`,
          }}
        >
          <div
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.78)',
              borderRadius: 999,
              padding: '16px 42px',
              fontSize: 38,
              fontWeight: 800,
              lineHeight: 1.25,
              textAlign: 'center',
              boxShadow: '0 10px 30px rgba(0,0,0,0.35)',
            }}
          >
            {activeCue.text.split(' ').map((word, idx) => (
              <span
                key={`${activeCueIdx}-${idx}`}
                style={{
                  color: isHighlightWord(word) ? '#fde047' : '#ffffff',
                  marginRight: 10,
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
          height: 8,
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
