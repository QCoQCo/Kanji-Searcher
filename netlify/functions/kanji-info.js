const axios = require('axios');

// 앱과 같은 출처에서만 호출하므로 CORS 헤더는 두지 않음 (다른 사이트의 브라우저 코드가 이 함수를 쓰지 못하게)
const jsonResponse = (statusCode, body, extraHeaders = {}) => ({
  statusCode,
  headers: { 'Content-Type': 'application/json', ...extraHeaders },
  body: JSON.stringify(body)
});

exports.handler = async (event) => {
  const { kanji } = event.queryStringParameters || {};

  if (!kanji) {
    return jsonResponse(400, { error: 'Kanji character is required' });
  }

  try {
    // Kanji API 호출
    const response = await axios.get(`https://kanjiapi.dev/v1/kanji/${encodeURIComponent(kanji)}`, {
      timeout: 10000
    });

    // 한자 정보는 거의 바뀌지 않으므로 브라우저 하루, CDN 일주일 캐싱
    return jsonResponse(200, response.data, {
      'Cache-Control': 'public, max-age=86400, s-maxage=604800'
    });
  } catch (error) {
    // 자세한 원인은 함수 로그에만 남기고 응답에는 넣지 않음
    console.error('Kanji API failed:', {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText
    });

    // 응답이 없으면(타임아웃·네트워크) 502로 업스트림 실패를 표시
    return jsonResponse(error.response?.status || 502, { error: 'Failed to fetch kanji data' });
  }
};
