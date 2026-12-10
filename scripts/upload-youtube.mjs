import fs from 'fs';
import path from 'path';

const CLIENT_ID = (process.env.YOUTUBE_CLIENT_ID || '').trim();
const CLIENT_SECRET = (process.env.YOUTUBE_CLIENT_SECRET || '').trim();
const REFRESH_TOKEN = (process.env.YOUTUBE_REFRESH_TOKEN || '').trim();
const PRIVACY = (process.env.YOUTUBE_PRIVACY || 'private').trim(); // 'private' | 'unlisted' | 'public'

if (!CLIENT_ID || !CLIENT_SECRET || !REFRESH_TOKEN) {
  console.log('Skipping YouTube upload (YOUTUBE_* secrets not configured yet).');
  process.exit(0);
}

const props = JSON.parse(fs.readFileSync(path.resolve('src/props.json'), 'utf8'));
const videoBuffer = fs.readFileSync(path.resolve('out/short.mp4'));

async function getAccessToken() {
  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    refresh_token: REFRESH_TOKEN,
    grant_type: 'refresh_token',
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });
  const json = await res.json();
  if (!res.ok || !json.access_token) {
    throw new Error(`OAuth refresh failed: ${JSON.stringify(json)}`);
  }
  return json.access_token;
}

(async () => {
  const accessToken = await getAccessToken();
  const baseTitle = props.title || `eSIM Du Lịch ${props.country} 4G/5G Chỉ Từ ${props.minPrice}`;
  const title = (baseTitle.includes('#Shorts') ? baseTitle : `${baseTitle} #Shorts`).slice(0, 100);
  const hashtagsLine = Array.isArray(props.hashtags) && props.hashtags.length > 0
    ? props.hashtags.join(' ')
    : `#esim #dulich #esimalls #Shorts`;

  const description = [
    `Mua eSIM du lịch ${props.country} tốc độ cao 4G/5G (${props.carriers}) nhận mã QR tự động sau 1 phút:`,
    `👉 ${props.productUrl}?utm_source=youtube&utm_medium=shorts`,
    `📞 Hotline / Zalo: ${props.hotline || '0945.900.285'}`,
    '',
    hashtagsLine,
  ].join('\n');

  const initRes = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(videoBuffer.length),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify({
        snippet: {
          title,
          description,
          categoryId: '19', // Travel & Events
          defaultLanguage: 'vi',
        },
        status: {
          privacyStatus: PRIVACY,
          selfDeclaredMadeForKids: false,
        },
      }),
    }
  );

  const uploadUrl = initRes.headers.get('location');
  if (!initRes.ok || !uploadUrl) {
    throw new Error(`YouTube init failed (${initRes.status}): ${await initRes.text()}`);
  }

  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'video/mp4',
      'Content-Length': String(videoBuffer.length),
    },
    body: videoBuffer,
  });

  const data = await uploadRes.json();
  if (!uploadRes.ok || !data.id) {
    throw new Error(`YouTube upload failed (${uploadRes.status}): ${JSON.stringify(data)}`);
  }

  console.log(`Uploaded to YouTube: https://youtube.com/shorts/${data.id}`);
})();
