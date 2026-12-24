import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const COUNTRY = (process.env.COUNTRY || 'Nhật Bản').trim();
const COUNTRY_EN = (process.env.COUNTRY_EN || 'Japan Tokyo Mount Fuji').trim();
const AIRPORT = (process.env.AIRPORT || `Sân bay ${COUNTRY}`).trim();
const LANDMARKS = (process.env.LANDMARKS || COUNTRY_EN).trim();
const POPULAR_APPS = (process.env.POPULAR_APPS || 'Google Maps, gọi xe, dịch thuật, xem video, livestream').trim();
const CARRIERS = (process.env.CARRIERS || 'SoftBank / KDDI').trim();
const MIN_PRICE = (process.env.MIN_PRICE || '28.000đ').trim();
const HIGHLIGHTS = (
  process.env.HIGHLIGHTS ||
  'Nhận mã QR qua Email trong 5 phút, không cần thủ tục hộ chiếu rườm rà, không tháo SIM gốc, hoàn tiền 100% nếu lỗi'
).trim();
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
Dựa trên mô tả kịch bản video quảng cáo ngang 16:9 YouTube (60-75 giây) ở trên, hãy xuất kết quả dưới dạng DUY NHẤT 1 JSON hợp lệ (không markdown, không giải thích):
{
  "title": "string (tối đa 85 ký tự chuẩn SEO YouTube)",
  "hook_3s": "string",
  "benefits": ["4G/5G Tốc độ cao", "Không cần hộ chiếu", "Nhận mã QR qua Email trong 5 phút"],
  "scenes": [
    {
      "phase": "hook",
      "second_start": 0,
      "duration_sec": 8,
      "visual_query": "từ khóa tiếng Anh tìm clip ngang 16:9 Pixabay cảnh sân bay",
      "voiceover": "Lời thoại tự nhiên phân cảnh 1 (0:00-0:08 Hook)",
      "on_screen_text": "HẠ CÁNH ${AIRPORT.toUpperCase()} SỢ MẤT MẠNG?"
    },
    {
      "phase": "solution",
      "second_start": 8,
      "duration_sec": 14,
      "visual_query": "từ khóa tiếng Anh tìm clip ngang 16:9 Pixabay cảnh dùng điện thoại du lịch",
      "voiceover": "Lời thoại tự nhiên phân cảnh 2 (0:08-0:22 Giải pháp quét QR cài đặt)",
      "on_screen_text": "eSIM DU LỊCH ${COUNTRY.toUpperCase()} - BẬT LÀ DÙNG"
    },
    {
      "phase": "benefits",
      "second_start": 22,
      "duration_sec": 20,
      "visual_query": "từ khóa tiếng Anh tìm clip ngang 16:9 Pixabay địa danh nổi bật",
      "voiceover": "Lời thoại tự nhiên phân cảnh 3 (0:22-0:42 3 Lợi ích chính & ứng dụng phổ biến)",
      "on_screen_text": "4G/5G Tốc độ cao • Không cần hộ chiếu"
    },
    {
      "phase": "check_price",
      "second_start": 42,
      "duration_sec": 13,
      "visual_query": "từ khóa tiếng Anh tìm clip ngang 16:9 Pixabay cảnh du lịch đẹp",
      "voiceover": "Lời thoại tự nhiên phân cảnh 4 (0:42-0:55 bấm *#06# hiện EID, giá chỉ từ ${MIN_PRICE}, hoàn tiền 100%)",
      "on_screen_text": "Giá chỉ từ ${MIN_PRICE} • Hoàn tiền 100%"
    },
    {
      "phase": "cta",
      "second_start": 55,
      "duration_sec": 15,
      "visual_query": "từ khóa tiếng Anh tìm clip ngang 16:9 Pixabay toàn cảnh thành phố",
      "voiceover": "Lời thoại CTA nhắc đặt ngay tại esimalls chấm com và Hotline Zalo ${HOTLINE} (KHÔNG nhắc mã giảm giá hay ESIM10)",
      "on_screen_text": "esimalls.com | Hotline/Zalo: ${HOTLINE}"
    }
  ],
  "hashtags": ["#esim", "#dulich", "#esimalls"]
}
QUAN TRỌNG: Tổng lời thoại 5 phân cảnh khoảng 145-185 từ tiếng Việt (~60-72 giây đọc tự nhiên), không chứa ký tự đặc biệt hay chỉ dẫn cảnh quay, giá cước khớp 100% dữ liệu đầu vào.`;

function parseVttTime(ts) {
  const parts = ts.replace(',', '.').split(':');
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2]);
  }
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function parseVttToKaraokeChunks(vttContent, maxWordsPerChunk = 7) {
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
    const sliceDur = Math.max(0.5, (endSec - startSec) / totalSubChunks);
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
    title: `eSIM Du Lịch ${COUNTRY} 4G/5G Chỉ Từ ${MIN_PRICE} | ESIMALLS.COM`.slice(0, 85),
    hook_3s: `HẠ CÁNH ${AIRPORT.toUpperCase()} SỢ MẤT MẠNG?`,
    benefits: [
      `4G/5G Tốc độ cao (${CARRIERS})`,
      'Không cần thủ tục hộ chiếu rườm rà',
      'Nhận mã QR qua Email trong 5 phút',
    ],
    scenes: [
      {
        phase: 'hook',
        second_start: 0,
        duration_sec: 8,
        visual_query: `${COUNTRY_EN} airport terminal`,
        voiceover: `Vừa hạ cánh xuống ${AIRPORT} mà điện thoại chưa có mạng để mở bản đồ hay gọi xe thì đúng là mất vui ngay từ phút đầu.`,
        on_screen_text: `HẠ CÁNH ${AIRPORT.toUpperCase()} SỢ MẤT MẠNG?`,
      },
      {
        phase: 'solution',
        second_start: 8,
        duration_sec: 14,
        visual_query: 'traveler using smartphone airport',
        voiceover: `Đừng tốn thời gian xếp hàng mua sim vật lý hay trả phí chuyển vùng đắt đỏ. Với eSIM du lịch ${COUNTRY} tại esimalls chấm com, bạn nhận mã QR qua Email chỉ trong 5 phút, quét cài trực tiếp không cần tháo sim gốc.`,
        on_screen_text: `eSIM DU LỊCH ${COUNTRY.toUpperCase()} - BẬT LÀ DÙNG`,
      },
      {
        phase: 'benefits',
        second_start: 22,
        duration_sec: 20,
        visual_query: `${COUNTRY_EN} famous landmark street`,
        voiceover: `Thoải mái khám phá ${LANDMARKS} với sóng 4G 5G tốc độ cao từ ${CARRIERS}, lướt ${POPULAR_APPS} siêu mượt. Đặc biệt không cần thủ tục hộ chiếu rườm rà, vẫn giữ nguyên sim Việt Nam để nhận mã OTP ngân hàng mọi lúc.`,
        on_screen_text: `4G/5G Tốc độ cao • Không cần hộ chiếu`,
      },
      {
        phase: 'check_price',
        second_start: 42,
        duration_sec: 13,
        visual_query: `${COUNTRY_EN} scenic landscape travel`,
        voiceover: `Kiểm tra máy hỗ trợ eSIM cực nhanh bằng cách bấm sao thăng 0 6 thăng, thấy dòng mã EID là dùng được ngay. Gói cước ${COUNTRY} đa dạng, giá chỉ từ ${MIN_PRICE}, cam kết bảo hành và hoàn tiền 100 phần trăm nếu lỗi.`,
        on_screen_text: `Giá chỉ từ ${MIN_PRICE} • Hoàn tiền 100%`,
      },
      {
        phase: 'cta',
        second_start: 55,
        duration_sec: 15,
        visual_query: `${COUNTRY_EN} city skyline sunset`,
        voiceover: `Đặt trước eSIM ngay hôm nay tại esimalls chấm com để chuyến đi ${COUNTRY} trọn vẹn nhất. Cần tư vấn chọn gói phù hợp, nhắn ngay Hotline Zalo 0 9 4 5, 9 0 0, 2 8 5 để được hỗ trợ 24 trên 7 nhé!`,
        on_screen_text: `esimalls.com | Hotline/Zalo: ${HOTLINE}`,
      },
    ],
    hashtags: ['#esim', '#dulich', '#esimalls'],
  };

  if (!OPENAI_KEY && !GEMINI_KEY) return defaultScript;

  const filledInput = [
    '=== THÔNG TIN ĐẦU VÀO THỰC TẾ ===',
    `1. Quốc gia / Khu vực: ${COUNTRY}`,
    `2. Sân bay nhập cảnh: ${AIRPORT}`,
    `3. Các điểm du lịch nổi bật: ${LANDMARKS}`,
    `4. Ứng dụng & Nhu cầu sử dụng mạng: ${POPULAR_APPS}`,
    `5. Thông tin gói cước & Giá khởi điểm: Gói eSIM ${COUNTRY} (${CARRIERS}), giá chỉ từ ${MIN_PRICE}`,
    `6. Điểm nhấn dịch vụ: ${HIGHLIGHTS}`,
    `7. Website & Hotline/Zalo: esimalls.com | ${HOTLINE}`,
    '- Lưu ý: KHÔNG nhắc mã giảm giá hay ESIM10.',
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
                ? `${filledInput}\n\nXào lại lời thoại mượt mà, tự nhiên như TVC chuyên nghiệp từ bản nháp sau và trả về đúng JSON hợp lệ:\n${geminiDraft}`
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
        // Ưu tiên clip ngang 16:9 cho YouTube
        const vidObj = hit.videos?.medium || hit.videos?.large || hit.videos?.small;
        if (!vidObj?.url) continue;
        if (vidObj.width && vidObj.height && vidObj.width < vidObj.height) continue;
        const vidRes = await fetch(vidObj.url, { signal: AbortSignal.timeout(30000) });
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
        `&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=1920&format=json`;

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
        if ((info.width || 0) < 1000 || (info.height || 0) < 600) continue;
        if (info.width < info.height) continue; // Ưu tiên ảnh ngang 16:9
        const imgUrl = info.thumburl || info.url;
        if (!imgUrl || usedUrls.has(imgUrl)) continue;

        const imgRes = await fetch(imgUrl, {
          headers: { 'User-Agent': 'EsimallsVideoBot/1.0 (https://esimalls.com)' },
          signal: AbortSignal.timeout(20000),
        });
        if (!imgRes.ok) continue;
        const buf = Buffer.from(await imgRes.arrayBuffer());
        if (buf.length < 30000) continue;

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
  const edgeArgs = [
    '--voice',
    VOICE,
    '--rate=+6%',
    '--text',
    fullVoiceover,
    '--write-media',
    voicePath,
    '--write-subtitles',
    vttPath,
  ];
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      execFileSync('edge-tts', edgeArgs, { stdio: 'inherit' });
      break;
    } catch (err) {
      if (attempt === 3) throw err;
      console.warn(`[edge-tts] Lần ${attempt} thất bại, thử lại sau 3 giây...`);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }

  const vttRaw = fs.readFileSync(vttPath, 'utf8');
  const subtitles = parseVttToKaraokeChunks(vttRaw, 7);
  const lastEnd = subtitles.length > 0 ? subtitles[subtitles.length - 1].endSec : 62;
  const totalDurationSec = Math.ceil(lastEnd + 2.5);

  const bgmFile = prepareBackgroundMusic(totalDurationSec);
  const customClips = getCustomClips();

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
        ? Math.max(6, Number((totalDurationSec - cursorSec).toFixed(2)))
        : Math.max(5, Number(((weights[i] / totalWeight) * totalDurationSec).toFixed(2)));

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
    title: String(script.title || `eSIM Du Lịch ${COUNTRY} Chỉ Từ ${MIN_PRICE} | ESIMALLS.COM`).slice(0, 85),
    hook_3s: String(script.hook_3s || '').trim(),
    country: COUNTRY,
    airport: AIRPORT,
    carriers: CARRIERS,
    minPrice: MIN_PRICE,
    hotline: HOTLINE,
    productUrl: PRODUCT_URL,
    benefits: Array.isArray(script.benefits) ? script.benefits.slice(0, 3) : [],
    scenes: scenesWithMedia,
    subtitles,
    hashtags: Array.isArray(script.hashtags) && script.hashtags.length > 0
      ? script.hashtags
      : ['#esim', '#dulich', '#esimalls'],
    audioFile: 'voice.mp3',
    bgmFile,
    durationSec: totalDurationSec,
  };

  fs.writeFileSync(path.join(SRC_DIR, 'props.json'), JSON.stringify(props, null, 2), 'utf8');
  console.log(`Prepared 16:9 YouTube video (${scenesWithMedia.length} scenes, ${totalDurationSec}s)`);
})();
