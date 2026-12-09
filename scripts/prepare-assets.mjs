import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';

const COUNTRY = (process.env.COUNTRY || 'Nhật Bản').trim();
const COUNTRY_EN = (process.env.COUNTRY_EN || 'Japan Tokyo Mount Fuji').trim();
const CARRIERS = (process.env.CARRIERS || 'SoftBank / KDDI').trim();
const MIN_PRICE = (process.env.MIN_PRICE || '28.000đ').trim();
const PROMO_CODE = (process.env.PROMO_CODE || 'ESIM10').trim();
const PRODUCT_URL = (process.env.PRODUCT_URL || 'https://esimalls.com').trim();
const VOICE = (process.env.VOICE || 'vi-VN-HoaiMyNeural').trim();
const GEMINI_KEY = (process.env.GEMINI_KEY || '').trim();
const OPENAI_KEY = (process.env.OPENAI_API_KEY || '').trim();
const PIXABAY_API_KEY = (process.env.PIXABAY_API_KEY || '').trim();

const PUBLIC_DIR = path.resolve('public');
const SRC_DIR = path.resolve('src');
fs.mkdirSync(PUBLIC_DIR, { recursive: true });
fs.mkdirSync(SRC_DIR, { recursive: true });

const SYSTEM_PROMPT = `Bạn là nhà sáng tạo nội dung video ngắn (TikTok / Reels / YouTube Shorts) cho esimalls.com.
Dựa trên esim_context_json, hãy viết kịch bản video dọc dài 30-40 giây.

QUY TẮC BẮT BUỘC:
1. Hook 3 giây đầu đánh thẳng vào nỗi đau mất mạng/roaming đắt đỏ tại quốc gia đó.
2. voiceover_script là văn xuôi liền mạch 85-115 từ để đọc thẳng qua TTS (tuyệt đối không ghi chỉ dẫn cảnh quay trong lời thoại).
3. Giá cước phải khớp 100% với esim_context_json.
4. Chia thành 6-7 scenes ngắn (mỗi cảnh 4-6 giây) để chuyển cảnh liên tục sinh động.
5. Chỉ xuất DUY NHẤT JSON hợp lệ:
{
  "title": "string (tối đa 80 ký tự)",
  "hook_3s": "string",
  "voiceover_script": "string",
  "scenes": [
    {
      "second_start": 0,
      "duration_sec": 5,
      "visual_query": "string (từ khóa tiếng Anh tìm ảnh/clip du lịch)",
      "on_screen_text": "string (tối đa 7 từ hiển thị giữa màn hình)"
    }
  ],
  "hashtags": ["#esim", "#dulich", "#esimalls"]
}`;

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
      chunks.push({
        text,
        startSec: Number(startSec.toFixed(2)),
        endSec: Number(endSec.toFixed(2)),
      });
      continue;
    }

    const totalSubChunks = Math.ceil(words.length / maxWordsPerChunk);
    const sliceDur = Math.max(0.35, (endSec - startSec) / totalSubChunks);
    for (let i = 0; i < totalSubChunks; i++) {
      const part = words.slice(i * maxWordsPerChunk, (i + 1) * maxWordsPerChunk).join(' ');
      if (!part) continue;
      const cStart = startSec + i * sliceDur;
      const cEnd = i === totalSubChunks - 1 ? endSec : startSec + (i + 1) * sliceDur;
      chunks.push({
        text: part,
        startSec: Number(cStart.toFixed(2)),
        endSec: Number(cEnd.toFixed(2)),
      });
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
      if (parsed.voiceover_script && Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        return parsed;
      }
    } catch {
      // Fallback
    }
  }

  const esimContext = {
    brand: 'esimalls.com',
    country: COUNTRY,
    country_en: COUNTRY_EN,
    carriers: CARRIERS,
    network_standard: '4G/5G tốc độ cao',
    min_price_formatted: MIN_PRICE,
    promo_code: PROMO_CODE,
    product_url: PRODUCT_URL,
  };

  const defaultScript = {
    title: `Đi ${COUNTRY} Đừng Để Mất Mạng! eSIM Chỉ Từ ${MIN_PRICE} #Shorts`.slice(0, 80),
    hook_3s: `Hạ cánh ${COUNTRY} mà mất mạng?`,
    voiceover_script: `Sắp bay ${COUNTRY} mà vừa hạ cánh đã không có mạng để tra bản đồ, gọi xe hay nhắn về nhà thì cực kỳ bất tiện. Thay vì tốn phí chuyển vùng quốc tế đắt đỏ hay xếp hàng dài mua sim ở sân bay, hãy dùng ngay eSIM du lịch ${COUNTRY} tại esimalls chấm com. Kết nối thẳng sóng 4G 5G tốc độ cao từ ${CARRIERS}, giá chỉ từ ${MIN_PRICE}. Cài đặt mã QR trong đúng 1 phút ngay tại nhà và giữ nguyên sim chính nhận OTP ngân hàng. Nhấn link ở phần mô tả, nhập mã ${PROMO_CODE} để nhận ưu đãi ngay hôm nay nhé!`,
    scenes: [
      { second_start: 0, duration_sec: 5, visual_query: `${COUNTRY_EN} airport city`, on_screen_text: `Hạ cánh ${COUNTRY} mất mạng?` },
      { second_start: 5, duration_sec: 5, visual_query: `${COUNTRY_EN} downtown street`, on_screen_text: `Bỏ ngay phí roaming đắt đỏ` },
      { second_start: 10, duration_sec: 5, visual_query: `${COUNTRY_EN} famous landmark`, on_screen_text: `4G/5G ${CARRIERS} siêu mượt` },
      { second_start: 15, duration_sec: 5, visual_query: `${COUNTRY_EN} scenic landscape`, on_screen_text: `Giá chỉ từ ${MIN_PRICE}` },
      { second_start: 20, duration_sec: 6, visual_query: `${COUNTRY_EN} architecture travel`, on_screen_text: `Quét mã QR cài 1 phút` },
      { second_start: 26, duration_sec: 6, visual_query: `${COUNTRY_EN} night skyline`, on_screen_text: `Nhập mã ${PROMO_CODE} ngay!` },
    ],
    hashtags: ['#esim', '#dulich', '#esimalls', '#Shorts'],
  };

  if (!OPENAI_KEY && !GEMINI_KEY) return defaultScript;

  const userPrompt = `esim_context_json:\n${JSON.stringify(esimContext, null, 2)}`;

  try {
    let geminiDraft = '';
    if (GEMINI_KEY) {
      const gRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(GEMINI_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.65 },
          }),
          signal: AbortSignal.timeout(35000),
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
            { role: 'system', content: SYSTEM_PROMPT },
            {
              role: 'user',
              content: geminiDraft
                ? `${userPrompt}\n\nXào lại mượt mà, tự nhiên hơn từ bản nháp sau và trả về đúng JSON hợp lệ:\n${geminiDraft}`
                : userPrompt,
            },
          ],
        }),
        signal: AbortSignal.timeout(35000),
      });
      const oJson = await oRes.json();
      const parsed = extractJson(oJson?.choices?.[0]?.message?.content || '');
      if (parsed.voiceover_script && Array.isArray(parsed.scenes) && parsed.scenes.length >= 3) {
        return parsed;
      }
    } else if (geminiDraft) {
      const parsed = extractJson(geminiDraft);
      if (parsed.voiceover_script && Array.isArray(parsed.scenes) && parsed.scenes.length >= 3) {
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

async function fetchOnePixabayVideo(query, filename) {
  if (!PIXABAY_API_KEY) return '';
  const queries = [query, COUNTRY_EN, `${COUNTRY_EN.split(' ')[0]} travel`, 'travel city airplane'];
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
  // Nếu người dùng có sẵn nhạc nền tùy chỉnh public/custom-bgm.mp3 thì dùng luôn
  if (fs.existsSync(path.join(PUBLIC_DIR, 'custom-bgm.mp3'))) {
    return 'custom-bgm.mp3';
  }
  const bgmPath = path.join(PUBLIC_DIR, 'bgm.mp3');
  try {
    // Tổng hợp nền hợp âm lo-fi ấm áp (C-E-G-B major7) êm dịu bằng FFmpeg (0đ, 100% không bản quyền)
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
  const voicePath = path.join(PUBLIC_DIR, 'voice.mp3');
  const vttPath = path.join(PUBLIC_DIR, 'voice.vtt');

  console.log('Title:', script.title);
  console.log('Generating voiceover via edge-tts:', VOICE);
  execFileSync(
    'edge-tts',
    [
      '--voice',
      VOICE,
      '--rate=+8%',
      '--text',
      script.voiceover_script,
      '--write-media',
      voicePath,
      '--write-subtitles',
      vttPath,
    ],
    { stdio: 'inherit' }
  );

  const vttRaw = fs.readFileSync(vttPath, 'utf8');
  const subtitles = parseVttToKaraokeChunks(vttRaw, 4);
  const lastEnd = subtitles.length > 0 ? subtitles[subtitles.length - 1].endSec : 30;
  const totalDurationSec = Math.ceil(lastEnd + 2.0);

  const bgmFile = prepareBackgroundMusic(totalDurationSec);

  // Đồng bộ thời lượng các scenes khớp với giọng đọc thực tế
  const rawScenes = script.scenes || [];
  const rawTotal = rawScenes.reduce((sum, s) => sum + Math.max(2, Number(s.duration_sec || 5)), 0) || totalDurationSec;
  let cursorSec = 0;
  const scenesWithImages = [];

  for (let i = 0; i < rawScenes.length; i++) {
    const s = rawScenes[i];
    const scaledDur =
      i === rawScenes.length - 1
        ? Math.max(3, Number((totalDurationSec - cursorSec).toFixed(2)))
        : Math.max(2.5, Number((((Number(s.duration_sec || 5) / rawTotal) * totalDurationSec)).toFixed(2)));

    const vidFile = await fetchOnePixabayVideo(s.visual_query || COUNTRY_EN, `clip-${i}.mp4`);
    const imgFile = vidFile ? '' : await fetchOneWikimediaImage(s.visual_query || COUNTRY_EN, `slide-${i}.jpg`);
    scenesWithImages.push({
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
    productUrl: PRODUCT_URL,
    scenes: scenesWithImages,
    subtitles,
    hashtags: Array.isArray(script.hashtags) && script.hashtags.length > 0
      ? script.hashtags
      : ['#esim', '#dulich', '#esimalls', '#Shorts'],
    audioFile: 'voice.mp3',
    bgmFile,
    durationSec: totalDurationSec,
  };

  fs.writeFileSync(path.join(SRC_DIR, 'props.json'), JSON.stringify(props, null, 2), 'utf8');
  console.log(`Prepared ${scenesWithImages.length} scenes, ${subtitles.length} karaoke cues — duration: ${totalDurationSec}s`);
})();
