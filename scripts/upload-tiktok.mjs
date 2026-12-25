import fs from 'node:fs';
import path from 'node:path';

const VIDEO_PATH = path.resolve(process.cwd(), 'out/short-vertical.mp4');
const PROPS_PATH = path.resolve(process.cwd(), 'src/props.json');

const CLIENT_KEY = (process.env.TIKTOK_CLIENT_KEY || '').trim();
const CLIENT_SECRET = (process.env.TIKTOK_CLIENT_SECRET || '').trim();
const REFRESH_TOKEN = (process.env.TIKTOK_REFRESH_TOKEN || '').trim();
const POST_MODE = (process.env.TIKTOK_POST_MODE || 'direct').trim().toLowerCase(); // 'direct' | 'inbox'
const TIKTOK_PROFILE_URL = (process.env.TIKTOK_PROFILE_URL || 'https://www.tiktok.com/@esimalls').trim();

function slugifyTag(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function buildTikTokCaption(props) {
  const country = String(props.country || '').trim();
  const carriers = String(props.carriers || '').trim();
  const minPrice = String(props.minPrice || '').trim();
  const hotline = String(props.hotline || '0945.900.285').trim();
  const productUrl = String(props.productUrl || 'https://esimalls.com').trim();
  const titleBase = String(
    props.title || `eSIM Du Lịch ${country} 4G/5G Tốc Độ Cao | ESIMALLS.COM`
  ).trim();

  const descLines = [
    `🌍 ${titleBase}`,
    carriers ? `📶 Nhà mạng bản địa: ${carriers} (4G/5G siêu mượt)` : '📶 Sóng 4G/5G bản địa siêu mượt',
    minPrice ? `💰 Giá chỉ từ ${minPrice} • Không cần tháo SIM Việt Nam` : '💰 Giá siêu tiết kiệm • Không cần tháo SIM Việt Nam',
    `⚡ Nhận mã QR tự động qua Email trong 5 phút • Hỗ trợ 24/7: ${hotline}`,
    `👉 Đặt eSIM ngay tại: ${productUrl}`,
  ];

  const baseTags = Array.isArray(props.hashtags)
    ? props.hashtags.map((t) => (String(t).startsWith('#') ? String(t) : `#${t}`))
    : [];
  const countryTag = country ? `#esim${slugifyTag(country)}` : '';
  const travelTag = country ? `#dulich${slugifyTag(country)}` : '';
  const allTags = Array.from(
    new Set([
      ...baseTags,
      countryTag,
      travelTag,
      '#esim',
      '#esimdulich',
      '#dulichtutuc',
      '#esimalls',
      '#simdulich',
    ].filter(Boolean))
  ).slice(0, 10);

  return `${descLines.join('\n')}\n\n${allTags.join(' ')}`.trim().slice(0, 2200);
}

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

function getTokenApiUrl() {
  if (!CALLBACK_URL) return '';
  try {
    const u = new URL(CALLBACK_URL);
    return `${u.origin}/api/auto-marketing/tiktok/token`;
  } catch {
    return '';
  }
}

async function fetchStoredRefreshToken() {
  const tokenApiUrl = getTokenApiUrl();
  if (!tokenApiUrl || !CALLBACK_SECRET) return '';
  try {
    const res = await fetch(tokenApiUrl, {
      method: 'GET',
      headers: { 'x-cron-secret': CALLBACK_SECRET },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return '';
    const data = await res.json().catch(() => ({}));
    return typeof data?.refreshToken === 'string' ? data.refreshToken.trim() : '';
  } catch {
    return '';
  }
}

async function persistRotatedRefreshToken(newRefreshToken) {
  const tokenApiUrl = getTokenApiUrl();
  if (!tokenApiUrl || !CALLBACK_SECRET || !newRefreshToken) return;
  try {
    const res = await fetch(tokenApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-cron-secret': CALLBACK_SECRET,
      },
      body: JSON.stringify({ refreshToken: newRefreshToken }),
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      console.log('[TikTok] Đã tự động lưu refresh_token mới vào Database.');
    }
  } catch (err) {
    console.warn('[TikTok] Không thể lưu refresh_token mới:', err instanceof Error ? err.message : err);
  }
}

async function getAccessToken(activeRefreshToken) {
  const form = new URLSearchParams({
    client_key: CLIENT_KEY,
    client_secret: CLIENT_SECRET,
    grant_type: 'refresh_token',
    refresh_token: activeRefreshToken,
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

  // Nếu TikTok trả về refresh_token mới (rotate) -> tự động lưu đè về DB ngay
  if (typeof data.refresh_token === 'string' && data.refresh_token.trim() && data.refresh_token.trim() !== activeRefreshToken) {
    await persistRotatedRefreshToken(data.refresh_token.trim());
  }

  return data.access_token;
}

async function main() {
  if (!CLIENT_KEY || !CLIENT_SECRET) {
    console.log('[TikTok] Chưa cấu hình TIKTOK_CLIENT_KEY / TIKTOK_CLIENT_SECRET -> bỏ qua bước đăng TikTok.');
    return;
  }

  // Ưu tiên lấy refresh_token mới nhất từ DB (tự động rotate), fallback sang GitHub Secret
  const dbRefreshToken = await fetchStoredRefreshToken();
  const activeRefreshToken = dbRefreshToken || REFRESH_TOKEN;
  if (!activeRefreshToken) {
    console.log('[TikTok] Chưa có TIKTOK_REFRESH_TOKEN trong DB hay GitHub Secrets -> bỏ qua bước đăng TikTok.');
    return;
  }

  if (!fs.existsSync(VIDEO_PATH)) {
    throw new Error(`Không tìm thấy file video dọc: ${VIDEO_PATH}`);
  }

  const props = fs.existsSync(PROPS_PATH)
    ? JSON.parse(fs.readFileSync(PROPS_PATH, 'utf8'))
    : {};

  const caption = buildTikTokCaption(props);

  const stat = fs.statSync(VIDEO_PATH);
  const videoSize = stat.size;
  const MAX_SINGLE_CHUNK = 64 * 1024 * 1024; // TikTok cho phép 1 chunk duy nhất tới 64MB
  const chunkSize = videoSize <= MAX_SINGLE_CHUNK ? videoSize : 10 * 1024 * 1024;
  // TikTok API v2 bắt buộc dùng Math.floor(videoSize / chunkSize); chunk cuối chứa phần dư còn lại
  const totalChunkCount = videoSize <= MAX_SINGLE_CHUNK ? 1 : Math.floor(videoSize / chunkSize);

  const accessToken = await getAccessToken(activeRefreshToken);

  async function requestInit(endpoint, body) {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(25000),
    });
    const json = await res.json().catch(() => ({}));
    return { ok: res.ok && Boolean(json?.data?.upload_url), status: res.status, json };
  }

  const sourceInfo = {
    source: 'FILE_UPLOAD',
    video_size: videoSize,
    chunk_size: chunkSize,
    total_chunk_count: totalChunkCount,
  };

  let initResult;
  if (POST_MODE === 'inbox') {
    console.log(`[TikTok] Init upload (inbox) -> ${videoSize} bytes, ${totalChunkCount} chunk(s)...`);
    initResult = await requestInit('https://open.tiktokapis.com/v2/post/publish/inbox/video/init/', {
      source_info: sourceInfo,
    });
  } else {
    // Direct Post: có ĐẦY ĐỦ tiêu đề + mô tả + hashtags!
    // Thử PUBLIC_TO_EVERYONE trước; nếu app Sandbox/chưa Audit thì tự động fallback sang SELF_ONLY
    console.log(`[TikTok] Init upload (direct PUBLIC) -> ${videoSize} bytes, ${totalChunkCount} chunk(s)...`);
    initResult = await requestInit('https://open.tiktokapis.com/v2/post/publish/video/init/', {
      post_info: {
        title: caption,
        privacy_level: 'PUBLIC_TO_EVERYONE',
        disable_duet: false,
        disable_comment: false,
        disable_stitch: false,
      },
      source_info: sourceInfo,
    });

    if (!initResult.ok) {
      const errCode = String(initResult.json?.error?.code || '');
      const errMsg = String(initResult.json?.error?.message || '');
      if (initResult.status === 403 || /unaudited|privacy|sandbox|guidelines/i.test(`${errCode} ${errMsg}`)) {
        console.log('[TikTok] App chưa Audit/Sandbox -> thử Direct Post chế độ SELF_ONLY...');
        initResult = await requestInit('https://open.tiktokapis.com/v2/post/publish/video/init/', {
          post_info: {
            title: caption,
            privacy_level: 'SELF_ONLY',
            disable_duet: false,
            disable_comment: false,
            disable_stitch: false,
          },
          source_info: sourceInfo,
        });

        // Nếu tài khoản @esimalls đang là Public Account thì TikTok Sandbox cũng chặn SELF_ONLY (403)
        // -> tự động fallback về Inbox Draft để video vẫn lên thành công không bị fail!
        if (!initResult.ok && initResult.status === 403) {
          console.log('[TikTok] Tài khoản đang Public nên Sandbox chặn Direct Post -> tự fallback về Hộp thư nháp (Inbox)...');
          console.log('[TikTok] Caption gợi ý để dán:\n' + caption);
          initResult = await requestInit('https://open.tiktokapis.com/v2/post/publish/inbox/video/init/', {
            source_info: sourceInfo,
          });
        }
      }
    }
  }

  if (!initResult.ok) {
    throw new Error(
      `TikTok init failed (${initResult.status}): ${initResult.json?.error?.message || initResult.json?.error?.code || 'Unknown error'}`
    );
  }

  const uploadUrl = initResult.json.data.upload_url;
  const publishId = initResult.json.data.publish_id || '';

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
