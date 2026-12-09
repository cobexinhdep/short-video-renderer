import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const COUNTRY = (process.env.COUNTRY || 'Nhật Bản').trim();
const COUNTRY_EN = (process.env.COUNTRY_EN || 'Japan travel landmark').trim();
const CARRIERS = (process.env.CARRIERS || 'SoftBank / KDDI').trim();
const MIN_PRICE = (process.env.MIN_PRICE || '28.000đ').trim();
const PROMO_CODE = (process.env.PROMO_CODE || 'ESIM10').trim();
const PRODUCT_URL = (process.env.PRODUCT_URL || 'https://esimalls.com').trim();
const VOICE = (process.env.VOICE || 'vi-VN-HoaiMyNeural').trim();
const GEMINI_KEY = (process.env.GEMINI_KEY || '').trim();
const OPENAI_KEY = (process.env.OPENAI_API_KEY || '').trim();

const PUBLIC_DIR = path.resolve('public');
const SRC_DIR = path.resolve('src');
fs.mkdirSync(PUBLIC_DIR, { recursive: true });
fs.mkdirSync(SRC_DIR, { recursive: true });

function parseVttTime(ts) {
  const parts = ts.replace(',', '.').split(':');
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
  }
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function parseVtt(vttContent) {
  const blocks = vttContent.replace(/\r/g, '').split(/\n\n+/);
  const cues = [];
  for (const b of blocks) {
    const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;
    const [startRaw, endRaw] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(' ')[0]);
    const text = lines.slice(timeLineIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (!text) continue;
    cues.push({
      text,
      startSec: Number(parseVttTime(startRaw).toFixed(2)),
      endSec: Number(parseVttTime(endRaw).toFixed(2)),
    });
  }
  return cues;
}

async function generateScript() {
  if (process.env.SCRIPT_JSON && process.env.SCRIPT_JSON.trim()) {
    try {
      const parsed = JSON.parse(process.env.SCRIPT_JSON);
      if (parsed.headline && Array.isArray(parsed.lines) && parsed.lines.length > 0) {
        return parsed;
      }
    } catch {
      // Fallback
    }
  }

  const defaultScript = {
    headline: `ĐI ${COUNTRY.toUpperCase()} ĐỪNG ĐỂ MẤT MẠNG!`,
    lines: [
      `Sắp bay ${COUNTRY} nhưng bạn lo hạ cánh xong không có mạng để tra bản đồ hay gọi xe?`,
      `Đừng tốn thời gian xếp hàng mua sim vật lý ở sân bay hay trả phí roaming đắt đỏ.`,
      `eSIM du lịch ${COUNTRY} tại esimalls chấm com kết nối thẳng mạng 4G 5G tốc độ cao từ ${CARRIERS}.`,
      `Giá chỉ từ ${MIN_PRICE}, quét mã QR cài đặt trong đúng 1 phút ngay tại nhà và giữ nguyên sim chính nhận OTP ngân hàng.`,
      `Nhấn link ở phần mô tả và nhập mã ${PROMO_CODE} để nhận ưu đãi ngay hôm nay nhé!`,
    ],
  };

  if (!OPENAI_KEY && !GEMINI_KEY) return defaultScript;

  const prompt = [
    `Viết kịch bản YouTube Shorts 30-40 giây tiếng Việt cho eSIM du lịch ${COUNTRY} của esimalls.com.`,
    `Dữ liệu thật: nhà mạng ${CARRIERS}, giá từ ${MIN_PRICE}, mã giảm giá ${PROMO_CODE}.`,
    `Trả về JSON duy nhất: {"headline": "TIÊU ĐỀ HOOK NGẮN <= 8 TỪ", "lines": ["câu 1", "câu 2", "câu 3", "câu 4", "câu 5"]}.`,
    `Giọng tự nhiên, cuốn hút, dễ đọc thành tiếng (viết "esimalls chấm com" thay vì URL).`,
  ].join('\n');

  try {
    let draftText = '';
    if (GEMINI_KEY) {
      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(GEMINI_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.6 },
          }),
          signal: AbortSignal.timeout(30000),
        }
      );
      const gJson = await gRes.json();
      draftText = gJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    if (OPENAI_KEY) {
      const oRes = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${OPENAI_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.55,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: 'Bạn là biên tập viên kịch bản YouTube Shorts ngắn gọn, sắc nét, trả về đúng JSON.' },
            { role: 'user', content: draftText ? `${prompt}\n\nXào lại mượt hơn từ bản nháp:\n${draftText}` : prompt },
          ],
        }),
        signal: AbortSignal.timeout(30000),
      });
      const oJson = await oRes.json();
      const raw = oJson?.choices?.[0]?.message?.content || '';
      const parsed = JSON.parse(raw);
      if (parsed.headline && Array.isArray(parsed.lines) && parsed.lines.length >= 3) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('AI script fallback:', err.message);
  }

  return defaultScript;
}

async function fetchWikimediaImages(query, count = 4) {
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=15` +
    `&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}` +
    `&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1280&format=json`;

  const res = await fetch(url, {
    headers: { 'User-Agent': 'EsimallsVideoBot/1.0 (https://esimalls.com)' },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) return [];
  const data = await res.json();
  const pages = Object.values(data?.query?.pages || {});
  const candidates = [];

  for (const p of pages) {
    const info = p?.imageinfo?.[0];
    if (!info) continue;
    const mime = String(info.mime || '');
    if (!mime.includes('jpeg') && !mime.includes('png')) continue;
    if ((info.width || 0) < 700 || (info.height || 0) < 500) continue;
    const imgUrl = info.thumburl || info.url;
    if (imgUrl) candidates.push(imgUrl);
  }

  const saved = [];
  for (let i = 0; i < candidates.length && saved.length < count; i++) {
    try {
      const imgRes = await fetch(candidates[i], {
        headers: { 'User-Agent': 'EsimallsVideoBot/1.0 (https://esimalls.com)' },
        signal: AbortSignal.timeout(20000),
      });
      if (!imgRes.ok) continue;
      const buf = Buffer.from(await imgRes.arrayBuffer());
      if (buf.length < 25000) continue;
      const filename = `slide-${saved.length}.jpg`;
      fs.writeFileSync(path.join(PUBLIC_DIR, filename), buf);
      saved.push(filename);
    } catch {
      // Skip failed image
    }
  }
  return saved;
}

(async () => {
  const script = await generateScript();
  const fullText = script.lines.join(' ');
  const voicePath = path.join(PUBLIC_DIR, 'voice.mp3');
  const vttPath = path.join(PUBLIC_DIR, 'voice.vtt');

  console.log('Generating voiceover via edge-tts:', VOICE);
  execFileSync(
    'edge-tts',
    ['--voice', VOICE, '--rate=+6%', '--text', fullText, '--write-media', voicePath, '--write-subtitles', vttPath],
    { stdio: 'inherit' }
  );

  const vttRaw = fs.readFileSync(vttPath, 'utf8');
  const subtitles = parseVtt(vttRaw);
  const lastEnd = subtitles.length > 0 ? subtitles[subtitles.length - 1].endSec : 22;
  const durationSec = Math.ceil(lastEnd + 2.0);

  console.log(`Fetching Wikimedia destination images for: ${COUNTRY_EN}`);
  const images = await fetchWikimediaImages(COUNTRY_EN, 4);
  console.log(`Downloaded ${images.length} images.`);

  const props = {
    country: COUNTRY,
    carriers: CARRIERS,
    minPrice: MIN_PRICE,
    promoCode: PROMO_CODE,
    productUrl: PRODUCT_URL,
    headline: script.headline,
    subtitles,
    images,
    audioFile: 'voice.mp3',
    durationSec,
  };

  fs.writeFileSync(path.join(SRC_DIR, 'props.json'), JSON.stringify(props, null, 2), 'utf8');
  console.log('Saved src/props.json — duration:', durationSec, 'seconds');
})();
