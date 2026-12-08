const axios = require('axios');

const JISHO_SEARCH_URL = 'https://jisho.org/api/v1/search/words';
const MAX_ATTEMPTS = 2; // 일시적 오류(네트워크/5xx)에 한해 1회 재시도
const RETRY_DELAY_MS = 500;
const MAX_PAGE = 100;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 네트워크 오류(응답 없음)나 서버 오류(5xx)만 재시도 대상
const isRetryable = (error) => !error.response || error.response.status >= 500;

// 앱과 같은 출처에서만 호출하므로 CORS 헤더는 두지 않음 (다른 사이트의 브라우저 코드가 이 함수를 쓰지 못하게)
const jsonResponse = (statusCode, body, extraHeaders = {}) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', ...extraHeaders },
  body: JSON.stringify(body)
});

async function searchJisho(keyword, page) {
  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      const response = await axios.get(JISHO_SEARCH_URL, {
        params: { keyword, page },
        timeout: 10000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
          'Accept': 'application/json',
          'Accept-Language': 'en-US,en;q=0.9,ja;q=0.8',
        }
      });
      return response.data;
    } catch (error) {
      lastError = error;
      console.error(`Jisho API attempt ${attempt} failed:`, error.message);

      if (attempt < MAX_ATTEMPTS && isRetryable(error)) {
        await sleep(RETRY_DELAY_MS);
        continue;
      }
      break;
    }
  }

  throw lastError;
}

exports.handler = async (event) => {
  const { keyword, page = '1' } = event.queryStringParameters || {};

  if (!keyword) {
    return jsonResponse(400, { error: 'Keyword is required' });
  }

  const pageNumber = Number(page);
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > MAX_PAGE) {
    return jsonResponse(400, { error: 'Invalid page' });
  }

  try {
    const data = await searchJisho(keyword, pageNumber);

    // 사전 데이터는 자주 바뀌지 않으므로 CDN에서 하루 캐싱
    return jsonResponse(200, data, { 'Cache-Control': 'public, max-age=3600, s-maxage=86400' });
  } catch (error) {
    // 자세한 원인은 함수 로그에만 남기고 응답에는 넣지 않음
    console.error('Jisho API failed:', {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText
    });

    // 응답이 없으면(타임아웃·네트워크) 502로 업스트림 실패를 표시
    return jsonResponse(error.response?.status || 502, { error: 'Failed to fetch data from Jisho API' });
  }
};
