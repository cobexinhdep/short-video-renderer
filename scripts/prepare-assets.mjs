import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const COUNTRY = (process.env.COUNTRY || 'Nhật Bản').trim();
const COUNTRY_EN = (process.env.COUNTRY_EN || 'Japan Tokyo Mount Fuji').trim();
const LANDMARKS = (process.env.LANDMARKS || COUNTRY_EN).trim();
const POPULAR_APPS = (process.env.POPULAR_APPS || 'Google Maps, đặt xe, thanh toán, lướt TikTok').trim();
const CARRIERS = (process.env.CARRIERS || 'SoftBank / KDDI').trim();
const MIN_PRICE = (process.env.MIN_PRICE || '28.000đ').trim();
const HIGHLIGHTS = (
  process.env.HIGHLIGHTS ||
  `Sóng 4G/5G ${CARRIERS} mạnh, giao mã QR qua Email trong 5 phút, hoàn tiền 100% nếu lỗi`
).trim();
const PROMO_CODE = (process.env.PROMO_CODE || 'ESIM10').trim();
const HOTLINE = (process.env.HOTLINE || '0945.900.285').trim();
const PRODUCT_URL = (process.env.PRODUCT_URL || 'https://esimalls.com').trim();
const VOICE = (process.env.VOICE || 'vi-VN-HoaiMyNeural').trim();
const GEMINI_KEY = (process.env.GEMINI_KEY || '').trim();
const OPENAI_KEY = (process.env.OPENAI_API_KEY || '').trim();
const PIXABAY_API_KEY = (process.env.PIXABAY_API_KEY || '').trim();

const PUBLIC_DIR = path.resolve('public');
const SRC_DIR = path.resolve('src');
const TEMPLATE_PATH = path.resolve('template/video.html');
fs.mkdirSync(PUBLIC_DIR, { recursive: true });
fs.mkdirSync(SRC_DIR, { recursive: true });

const TEMPLATE_PROMPT = fs.existsSync(TEMPLATE_PATH)
  ? fs.readFileSync(TEMPLATE_PATH, 'utf8').trim()
  : '';

const JSON_BRIDGE_INSTRUCTIONS = `
Dựa trên hướng dẫn sáng tạo kịch bản 5 phân cảnh 60-75 giây ở trên, hãy xuất kết quả dưới dạng DUY NHẤT 1 JSON hợp lệ (không markdown, không giải thích) để hệ thống tự động dựng video Remotion:
{
  "title": "string (tối đa 80 ký tự)",
  "hook_3s": "string",
  "benefits": ["lợi ích 1 ngắn gọn", "lợi ích 2 ngắn gọn", "lợi ích 3 ngắn gọn"],
  "scenes": [
    {
      "phase": "hook",
      "second_start": 0,
      "duration_sec": 8,
      "visual_query": "từ khóa tiếng Anh tìm clip Pixabay cho cảnh 1",
      "voiceover": "Lời thoại tự nhiên cho phân cảnh 1 (không chứa ký tự đặc biệt hay chỉ dẫn quay)",
      "on_screen_text": "Chữ ngắn có icon hiển thị giữa màn hình"
    },
    {
      "phase": "solution",
      "second_start": 8,
      "duration_sec": 14,
      "visual_query": "từ khóa tiếng Anh tìm clip Pixabay cho cảnh 2",
      "voiceover": "Lời thoại tự nhiên cho phân cảnh 2",
      "on_screen_text": "Chữ ngắn có icon hiển thị giữa màn hình"
    },
    {
      "phase": "benefits",
      "second_start": 22,
      "duration_sec": 20,
      "visual_query": "từ khóa tiếng Anh tìm clip Pixabay cho cảnh 3",
      "voiceover": "Lời thoại tự nhiên cho phân cảnh 3 (3 lợi ích chính)",
      "on_screen_text": "Chữ ngắn có icon"
    },
    {
      "phase": "check_price",
      "second_start": 42,
      "duration_sec": 13,
      "visual_query": "từ khóa tiếng Anh tìm clip Pixabay cho cảnh 4",
      "voiceover": "Lời thoại tự nhiên hướng dẫn bấm *#06# kiểm tra EID & giá từ ${MIN_PRICE}",
      "on_screen_text": "Chữ ngắn có icon"
    },
    {
      "phase": "cta",
      "second_start": 55,
      "duration_sec": 15,
      "visual_query": "từ khóa tiếng Anh tìm clip Pixabay cho cảnh 5",
      "voiceover": "Lời thoại CTA nhắc đặt ngay tại esimalls chấm com, hotline Zalo ${HOTLINE} (KHÔNG nhắc mã giảm giá hay ESIM10)",
      "on_screen_text": "Chữ ngắn có icon"
    }
  ],
  "hashtags": ["#esim", "#dulich", "#esimalls", "#Shorts"]
}
QUAN TRỌNG: Tổng lời thoại 5 phân cảnh khoảng 145-185 từ tiếng Việt (~60-72 giây đọc tự nhiên), giá cước khớp 100% dữ liệu đầu vào.`;

function parseVttTime(ts) {
  const parts = ts.replace(',', '.').split(':');
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
  }
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function parseVttToKaraokeChunks(vttContent, maxWordsPerChunk = 4) {
  const blocks = vttContent.replace(/\r/g, '').split(/\n\n+/);
  const chunks = [];

  for (const b of blocks) {
    const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;
    const [startRaw, endRaw] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(' ')[0]);
    const text = lines.slice(timeLineIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
    if (!text) continue;

    const startSec = parseVttTime(startRaw);
    const endSec = parseVttTime(endRaw);
    const words = text.split(/\s+/).filter(Boolean);

    if (words.length <= maxWordsPerChunk) {
      chunks.push({ text, startSec: Number(startSec.toFixed(2)), endSec: Number(endSec.toFixed(2)) });
      continue;
    }

    const totalSubChunks = Math.ceil(words.length / maxWordsPerChunk);
    const sliceDur = Math.max(0.35, (endSec - startSec) / totalSubChunks);
    for (let i = 0; i < totalSubChunks; i++) {
      const part = words.slice(i * maxWordsPerChunk, (i + 1) * maxWordsPerChunk).join(' ');
      if (!part) continue;
      const cStart = startSec + i * sliceDur;
      const cEnd = i === totalSubChunks - 1 ? endSec : startSec + (i + 1) * sliceDur;
      chunks.push({ text: part, startSec: Number(cStart.toFixed(2)), endSec: Number(cEnd.toFixed(2)) });
    }
  }
  return chunks;
}

function extractJson(raw) {
  const cleaned = String(raw || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const s = cleaned.indexOf('{');
  const e = cleaned.lastIndexOf('}');
  return JSON.parse(s >= 0 && e > s ? cleaned.slice(s, e + 1) : cleaned);
}

async function generateVideoScript() {
  if (process.env.SCRIPT_JSON && process.env.SCRIPT_JSON.trim()) {
    try {
      const parsed = JSON.parse(process.env.SCRIPT_JSON);
      if (Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        return parsed;
      }
    } catch {
      // Fallback
    }
  }

  const defaultScript = {
    title: `eSIM Du Lịch ${COUNTRY} 4G/5G Chỉ Từ ${MIN_PRICE} | ESIMALLS`.slice(0, 80),
    hook_3s: `✈️ Hạ cánh ${COUNTRY} mà mất mạng?`,
    benefits: [
      `📶 Sóng 4G/5G mạnh từ ${CARRIERS}`,
      '⚡ Nhận mã QR qua Email trong 5 phút',
      `🛡️ Giá từ ${MIN_PRICE} • Hoàn tiền 100% nếu lỗi`,
    ],
    scenes: [
      {
        phase: 'hook',
        second_start: 0,
        duration_sec: 8,
        visual_query: `${COUNTRY_EN} airport arrival`,
        voiceover: `Chuẩn bị đi ${COUNTRY} mà bạn vẫn lo vừa hạ cánh đã mất mạng, không mở được bản đồ hay đặt xe về khách sạn?`,
        on_screen_text: `✈️ Đi ${COUNTRY} đừng để mất mạng!`,
      },
      {
        phase: 'solution',
        second_start: 8,
        duration_sec: 14,
        visual_query: `smartphone travel airport`,
        voiceover: `Bỏ ngay cảnh xếp hàng mua sim ở sân bay hay trả phí chuyển vùng quốc tế đắt đỏ. Với eSIM du lịch ${COUNTRY} tại esimalls chấm com, bạn chỉ cần quét mã QR nhận qua Email trong 5 phút là có mạng ngay lập tức.`,
        on_screen_text: '⚡ Nhận mã QR qua Email trong 5 phút',
      },
      {
        phase: 'benefits',
        second_start: 22,
        duration_sec: 20,
        visual_query: `${COUNTRY_EN} city street`,
        voiceover: `Ba lý do ai đi ${COUNTRY} cũng chọn esimalls. Thứ nhất, kết nối thẳng nhà mạng ${CARRIERS} tốc độ cao 4G 5G, dùng ${POPULAR_APPS} siêu mượt. Thứ hai, không cần tháo sim vật lý, vẫn giữ nguyên số Việt Nam nhận OTP ngân hàng. Thứ ba, hỗ trợ kỹ thuật 24 trên 7 và hoàn tiền 100 phần trăm nếu lỗi.`,
        on_screen_text: `📶 4G/5G ${CARRIERS} siêu tốc`,
      },
      {
        phase: 'check_price',
        second_start: 42,
        duration_sec: 13,
        visual_query: `${COUNTRY_EN} landmark landscape`,
        voiceover: `Kiểm tra máy hỗ trợ eSIM cực dễ, chỉ cần bấm sao thăng 0 6 thăng, thấy dòng mã EID là dùng được ngay. Giá gói eSIM ${COUNTRY} siêu tiết kiệm chỉ từ ${MIN_PRICE}.`,
        on_screen_text: `💰 Chỉ từ ${MIN_PRICE} • Bấm *#06# kiểm tra`,
      },
      {
        phase: 'cta',
        second_start: 55,
        duration_sec: 15,
        visual_query: `${COUNTRY_EN} night skyline`,
        voiceover: `Đặt ngay tại esimalls chấm com trước giờ bay để nhận mã QR tự động. Cần tư vấn gói phù hợp, nhắn Zalo 0 9 4 5, 9 0 0, 2 8 5 để đội ngũ esimalls hỗ trợ ngay nhé!`,
        on_screen_text: `🌐 Đặt ngay tại esimalls.com`,
      },
    ],
    hashtags: ['#esim', '#dulich', '#esimalls', '#Shorts'],
  };

  if (!OPENAI_KEY && !GEMINI_KEY) return defaultScript;

  const filledInput = [
    '=== THÔNG TIN ĐẦU VÀO THỰC TẾ ===',
    `- Quốc gia / Khu vực: ${COUNTRY}`,
    `- Link sản phẩm: ${PRODUCT_URL}`,
    `- Sân bay / Địa danh đặc trưng: ${LANDMARKS}`,
    `- Ứng dụng / Nhu cầu phổ biến: ${POPULAR_APPS}`,
    `- Các gói cước & Giá khởi điểm: Gói eSIM ${COUNTRY} chỉ từ ${MIN_PRICE}`,
    `- Điểm nhấn đặc thù: ${HIGHLIGHTS}`,
    `- Website: esimalls.com | Hotline / Zalo: ${HOTLINE}`,
    '- Lưu ý: KHÔNG nhắc mã giảm giá hay mã ưu đãi.',
  ].join('\n');

  const fullSystemPrompt = `${TEMPLATE_PROMPT}\n\n${JSON_BRIDGE_INSTRUCTIONS}`;

  try {
    let geminiDraft = '';
    if (GEMINI_KEY) {
      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(GEMINI_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: fullSystemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: filledInput }] }],
            generationConfig: { temperature: 0.65 },
          }),
          signal: AbortSignal.timeout(40000),
        }
      );
      const gJson = await gRes.json();
      geminiDraft = gJson?.candidates?.[0]?.content?.parts?.[0]?.text || '';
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
            { role: 'system', content: fullSystemPrompt },
            {
              role: 'user',
              content: geminiDraft
                ? `${filledInput}\n\nXào lại lời thoại mượt mà, tự nhiên như MC review thật từ bản nháp sau và trả về đúng JSON hợp lệ:\n${geminiDraft}`
                : filledInput,
            },
          ],
        }),
        signal: AbortSignal.timeout(40000),
      });
      const oJson = await oRes.json();
      const parsed = extractJson(oJson?.choices?.[0]?.message?.content || '');
      if (Array.isArray(parsed.scenes) && parsed.scenes.length >= 4) {
        return parsed;
      }
    } else if (geminiDraft) {
      const parsed = extractJson(geminiDraft);
      if (Array.isArray(parsed.scenes) && parsed.scenes.length >= 4) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('AI script fallback:', err.message);
  }

  return defaultScript;
}

const usedUrls = new Set();
const usedPixabayIds = new Set();

function getCustomClips() {
  const clipsDir = path.join(PUBLIC_DIR, 'clips');
  if (!fs.existsSync(clipsDir)) return [];
  return fs
    .readdirSync(clipsDir)
    .filter((f) => /\.(mp4|mov|webm)$/i.test(f))
    .sort()
    .map((f) => `clips/${f}`);
}

async function fetchOnePixabayVideo(query, filename) {
  if (!PIXABAY_API_KEY) return '';
  const queries = [query, COUNTRY_EN, `${COUNTRY_EN.split(' ')[0]} travel`, 'travel city airport'];
  for (const q of queries) {
    try {
      const url =
        `https://pixabay.com/api/videos/?key=${encodeURIComponent(PIXABAY_API_KEY)}` +
        `&q=${encodeURIComponent(q)}&video_type=film&per_page=12&safesearch=true`;
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) continue;
      const data = await res.json();
      const hits = Array.isArray(data?.hits) ? data.hits : [];
      for (const hit of hits) {
        if (!hit?.id || usedPixabayIds.has(hit.id)) continue;
        const vidUrl = hit.videos?.medium?.url || hit.videos?.small?.url || hit.videos?.large?.url;
        if (!vidUrl) continue;
        const vidRes = await fetch(vidUrl, { signal: AbortSignal.timeout(30000) });
        if (!vidRes.ok) continue;
        const buf = Buffer.from(await vidRes.arrayBuffer());
        if (buf.length < 100000) continue;
        usedPixabayIds.add(hit.id);
        fs.writeFileSync(path.join(PUBLIC_DIR, filename), buf);
        return filename;
      }
    } catch {
      // Try next query
    }
  }
  return '';
}

async function fetchOneWikimediaImage(query, filename) {
  const queries = [query, `${COUNTRY_EN} landmark`, `${COUNTRY_EN} city`, COUNTRY_EN];
  for (const q of queries) {
    try {
      const url =
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=15` +
        `&gsrsearch=${encodeURIComponent(`${q} filetype:bitmap`)}` +
        `&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1280&format=json`;

      const res = await fetch(url, {
        headers: { 'User-Agent': 'EsimallsVideoBot/1.0 (https://esimalls.com)' },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const pages = Object.values(data?.query?.pages || {});

      for (const p of pages) {
        const info = p?.imageinfo?.[0];
        if (!info) continue;
        const mime = String(info.mime || '');
        if (!mime.includes('jpeg') && !mime.includes('png')) continue;
        if ((info.width || 0) < 700 || (info.height || 0) < 500) continue;
        const imgUrl = info.thumburl || info.url;
        if (!imgUrl || usedUrls.has(imgUrl)) continue;

        const imgRes = await fetch(imgUrl, {
          headers: { 'User-Agent': 'EsimallsVideoBot/1.0 (https://esimalls.com)' },
          signal: AbortSignal.timeout(20000),
        });
        if (!imgRes.ok) continue;
        const buf = Buffer.from(await imgRes.arrayBuffer());
        if (buf.length < 25000) continue;

        usedUrls.add(imgUrl);
        fs.writeFileSync(path.join(PUBLIC_DIR, filename), buf);
        return filename;
      }
    } catch {
      // Next query
    }
  }
  return '';
}

function prepareBackgroundMusic(durationSec) {
  if (fs.existsSync(path.join(PUBLIC_DIR, 'custom-bgm.mp3'))) {
    return 'custom-bgm.mp3';
  }
  const bgmPath = path.join(PUBLIC_DIR, 'bgm.mp3');
  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        `aevalsrc=0.14*sin(2*PI*261.63*t)+0.11*sin(2*PI*329.63*t)+0.10*sin(2*PI*392.00*t)+0.08*sin(2*PI*493.88*t)+0.06*sin(2*PI*130.81*t)*(0.6+0.4*sin(2*PI*1.6*t)):s=44100:d=${durationSec + 2}`,
        '-af',
        'lowpass=f=900,aecho=0.8:0.7:120:0.35',
        '-b:a',
        '128k',
        bgmPath,
      ],
      { stdio: 'ignore' }
    );
    return 'bgm.mp3';
  } catch {
    return '';
  }
}

(async () => {
  const script = await generateVideoScript();
  const rawScenes = Array.isArray(script.scenes) ? script.scenes : [];
  const fullVoiceover =
    script.voiceover_script ||
    rawScenes.map((s) => String(s.voiceover || '').trim()).filter(Boolean).join(' ');

  const voicePath = path.join(PUBLIC_DIR, 'voice.mp3');
  const vttPath = path.join(PUBLIC_DIR, 'voice.vtt');

  console.log('Title:', script.title);
  console.log('Generating voiceover via edge-tts:', VOICE);
  execFileSync(
    'edge-tts',
    [
      '--voice',
      VOICE,
      '--rate=+6%',
      '--text',
      fullVoiceover,
      '--write-media',
      voicePath,
      '--write-subtitles',
      vttPath,
    ],
    { stdio: 'inherit' }
  );

  const vttRaw = fs.readFileSync(vttPath, 'utf8');
  const subtitles = parseVttToKaraokeChunks(vttRaw, 4);
  const lastEnd = subtitles.length > 0 ? subtitles[subtitles.length - 1].endSec : 60;
  const totalDurationSec = Math.ceil(lastEnd + 2.5);

  const bgmFile = prepareBackgroundMusic(totalDurationSec);
  const customClips = getCustomClips();

  // Phân bổ thời lượng 5 phân cảnh theo tỷ lệ số từ lời thoại từng cảnh (khớp cực sát âm thanh!)
  const phases = ['hook', 'solution', 'benefits', 'check_price', 'cta'];
  const weights = rawScenes.map((s) => {
    const wc = String(s.voiceover || '').trim().split(/\s+/).filter(Boolean).length;
    return wc > 0 ? wc : Math.max(5, Number(s.duration_sec || 10));
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;

  let cursorSec = 0;
  const scenesWithMedia = [];

  for (let i = 0; i < rawScenes.length; i++) {
    const s = rawScenes[i];
    const scaledDur =
      i === rawScenes.length - 1
        ? Math.max(5, Number((totalDurationSec - cursorSec).toFixed(2)))
        : Math.max(4, Number(((weights[i] / totalWeight) * totalDurationSec).toFixed(2)));

    // Nếu có sẵn clip người thật trong public/clips/ thì ưu tiên dùng cho cảnh 0 & 4, còn lại lấy Pixabay Video
    let vidFile = '';
    if (customClips.length > 0 && (i === 0 || i === rawScenes.length - 1)) {
      vidFile = customClips[i % customClips.length];
    }
    if (!vidFile) {
      vidFile = await fetchOnePixabayVideo(s.visual_query || COUNTRY_EN, `clip-${i}.mp4`);
    }
    const imgFile = vidFile ? '' : await fetchOneWikimediaImage(s.visual_query || COUNTRY_EN, `slide-${i}.jpg`);

    scenesWithMedia.push({
      phase: phases.includes(s.phase) ? s.phase : phases[Math.min(i, phases.length - 1)],
      second_start: Number(cursorSec.toFixed(2)),
      duration_sec: scaledDur,
      visual_query: s.visual_query || COUNTRY_EN,
      on_screen_text: String(s.on_screen_text || '').trim(),
      image: imgFile,
      video: vidFile,
    });
    cursorSec += scaledDur;
  }

  const props = {
    title: String(script.title || `eSIM Du Lịch ${COUNTRY} Chỉ Từ ${MIN_PRICE}`).slice(0, 80),
    hook_3s: String(script.hook_3s || '').trim(),
    country: COUNTRY,
    carriers: CARRIERS,
    minPrice: MIN_PRICE,
    promoCode: PROMO_CODE,
    hotline: HOTLINE,
    productUrl: PRODUCT_URL,
    benefits: Array.isArray(script.benefits) ? script.benefits.slice(0, 3) : [],
    scenes: scenesWithMedia,
    subtitles,
    hashtags: Array.isArray(script.hashtags) && script.hashtags.length > 0
      ? script.hashtags
      : ['#esim', '#dulich', '#esimalls', '#Shorts'],
    audioFile: 'voice.mp3',
    bgmFile,
    durationSec: totalDurationSec,
  };

  fs.writeFileSync(path.join(SRC_DIR, 'props.json'), JSON.stringify(props, null, 2), 'utf8');
  console.log(`Prepared ${scenesWithMedia.length} scenes (${totalDurationSec}s) following template/video.html`);
})();
