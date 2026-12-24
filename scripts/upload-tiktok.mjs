import fs from 'node:fs';
import path from 'node:path';

const VIDEO_PATH = path.resolve(process.cwd(), 'out/short-vertical.mp4');
const PROPS_PATH = path.resolve(process.cwd(), 'src/props.json');

const CLIENT_KEY = (process.env.TIKTOK_CLIENT_KEY || '').trim();
const CLIENT_SECRET = (process.env.TIKTOK_CLIENT_SECRET || '').trim();
const REFRESH_TOKEN = (process.env.TIKTOK_REFRESH_TOKEN || '').trim();
const POST_MODE = (process.env.TIKTOK_POST_MODE || 'inbox').trim().toLowerCase(); // 'inbox' | 'direct'
const TIKTOK_PROFILE_URL = (process.env.TIKTOK_PROFILE_URL || 'https://www.tiktok.com/@esimalls').trim();

const VIDEO_JOB_ID = (process.env.VIDEO_JOB_ID || '').trim();
const CALLBACK_URL = (process.env.CALLBACK_URL || '').trim();
const CALLBACK_SECRET = (process.env.CALLBACK_SECRET || '').trim();

async function sendCallback(payload) {
  if (!CALLBACK_URL || !VIDEO_JOB_ID || !CALLBACK_SECRET) return;
  try {
    await fetch(CALLBACK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cron-secret': CALLBACK_SECRET,
      },
      body: JSON.stringify({
        videoJobId: VIDEO_JOB_ID,
        platform: 'tiktok',
        ...payload,
      }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (err) {
    console.warn('[TikTok] Callback failed:', err instanceof Error ? err.message : err);
  }
}

async function getAccessToken() {
  const form = new URLSearchParams({
    client_key: CLIENT_KEY,
    client_secret: CLIENT_SECRET,
    grant_type: 'refresh_token',
    refresh_token: REFRESH_TOKEN,
  });

  const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
    signal: AbortSignal.timeout(20000),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.access_token) {
    throw new Error(`TikTok OAuth refresh failed (${res.status}): ${data?.error_description || data?.message || 'Unknown error'}`);
  }
  return data.access_token;
}

async function main() {
  if (!CLIENT_KEY || !CLIENT_SECRET || !REFRESH_TOKEN) {
    console.log('[TikTok] Chưa cấu hình TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET / TIKTOK_REFRESH_TOKEN -> bỏ qua bước đăng TikTok.');
    return;
  }

  if (!fs.existsSync(VIDEO_PATH)) {
    throw new Error(`Không tìm thấy file video dọc: ${VIDEO_PATH}`);
  }

  const props = fs.existsSync(PROPS_PATH)
    ? JSON.parse(fs.readFileSync(PROPS_PATH, 'utf8'))
    : {};

  const titleBase = String(props.title || `eSIM Du Lịch ${props.country || ''} 4G/5G | ESIMALLS.COM`).trim();
  const hashtags = Array.isArray(props.hashtags) ? props.hashtags.slice(0, 5).join(' ') : '#esim #dulich #esimalls';
  const caption = `${titleBase} ${hashtags}`.trim().slice(0, 2200);

  const stat = fs.statSync(VIDEO_PATH);
  const videoSize = stat.size;
  const MAX_SINGLE_CHUNK = 64 * 1024 * 1024; // TikTok cho phép 1 chunk duy nhất tới 64MB
  const chunkSize = videoSize <= MAX_SINGLE_CHUNK ? videoSize : 10 * 1024 * 1024;
  // TikTok API v2 bắt buộc dùng Math.floor(videoSize / chunkSize); chunk cuối chứa phần dư còn lại
  const totalChunkCount = videoSize <= MAX_SINGLE_CHUNK ? 1 : Math.floor(videoSize / chunkSize);

  const accessToken = await getAccessToken();

  const initEndpoint =
    POST_MODE === 'direct'
      ? 'https://open.tiktokapis.com/v2/post/publish/video/init/'
      : 'https://open.tiktokapis.com/v2/post/publish/inbox/video/init/';

  const initBody =
    POST_MODE === 'direct'
      ? {
          post_info: {
            title: caption,
            privacy_level: 'PUBLIC_TO_EVERYONE',
            disable_duet: false,
            disable_comment: false,
            disable_stitch: false,
          },
          source_info: {
            source: 'FILE_UPLOAD',
            video_size: videoSize,
            chunk_size: chunkSize,
            total_chunk_count: totalChunkCount,
          },
        }
      : {
          source_info: {
            source: 'FILE_UPLOAD',
            video_size: videoSize,
            chunk_size: chunkSize,
            total_chunk_count: totalChunkCount,
          },
        };

  console.log(`[TikTok] Init upload (${POST_MODE}) -> ${videoSize} bytes, ${totalChunkCount} chunk(s)...`);

  const initRes = await fetch(initEndpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
    },
    body: JSON.stringify(initBody),
    signal: AbortSignal.timeout(25000),
  });

  const initJson = await initRes.json().catch(() => ({}));
  if (!initRes.ok || initJson?.error?.code !== 'ok' && !initJson?.data?.upload_url) {
    throw new Error(
      `TikTok init failed (${initRes.status}): ${initJson?.error?.message || initJson?.error?.code || 'Unknown error'}`
    );
  }

  const uploadUrl = initJson.data.upload_url;
  const publishId = initJson.data.publish_id || '';

  // Upload từng chunk lên upload_url của TikTok (chunk cuối nhận toàn bộ phần dư đến hết file)
  const fd = fs.openSync(VIDEO_PATH, 'r');
  try {
    for (let i = 0; i < totalChunkCount; i++) {
      const start = i * chunkSize;
      const end = i === totalChunkCount - 1 ? videoSize - 1 : start + chunkSize - 1;
      const len = end - start + 1;
      const buffer = Buffer.alloc(len);
      fs.readSync(fd, buffer, 0, len, start);

      const upRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Length': String(len),
          'Content-Range': `bytes ${start}-${end}/${videoSize}`,
        },
        body: buffer,
        signal: AbortSignal.timeout(120000),
      });

      if (!upRes.ok && upRes.status !== 201 && upRes.status !== 206) {
        const errText = await upRes.text().catch(() => '');
        throw new Error(`TikTok chunk ${i + 1}/${totalChunkCount} failed (${upRes.status}): ${errText}`);
      }
      console.log(`[TikTok] Uploaded chunk ${i + 1}/${totalChunkCount} (${len} bytes)`);
    }
  } finally {
    fs.closeSync(fd);
  }

  console.log(`[TikTok] Upload hoàn tất! publish_id=${publishId} | mode=${POST_MODE}`);

  await sendCallback({
    tiktokStatus: 'published',
    tiktokPublishId: publishId,
    tiktokUrl: TIKTOK_PROFILE_URL,
  });
}

main().catch(async (err) => {
  const msg = err instanceof Error ? err.message : String(err);
  console.error('[TikTok] Lỗi:', msg);
  await sendCallback({
    tiktokStatus: 'failed',
    tiktokError: msg,
  });
  process.exit(1);
});
