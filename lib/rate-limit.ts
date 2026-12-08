// IP별 레이트리밋 (고정 1분 창).
// /api/search 함수가 실제로 실행될 때(= CDN 캐시 미스)만 거치므로, 같은 검색어 반복은
// CDN이 받아 주고 여기서는 "검색어를 바꿔 가며 대량으로 긁는" 호출만 걸러져요.
// Upstash Redis 환경 변수가 없거나 Redis가 느리거나 실패하면 통과시켜요(fail-open).

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

export const RATE_LIMIT_PER_MINUTE = 30;
const WINDOW_SECONDS = 60;

export function clientIp(headers: Headers): string | null {
  // Vercel은 x-forwarded-for 맨 앞에 실제 접속 IP를 넣어 줘요.
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip") || null;
}

export async function isRateLimited(ip: string | null): Promise<boolean> {
  if (!REDIS_URL || !REDIS_TOKEN || !ip) return false;

  const window = Math.floor(Date.now() / 1000 / WINDOW_SECONDS);
  const key = `ratelimit:search:${ip}:${window}`;

  try {
    const res = await fetch(`${REDIS_URL}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
      body: JSON.stringify([
        ["INCR", key],
        ["EXPIRE", key, String(WINDOW_SECONDS * 2)],
      ]),
      signal: AbortSignal.timeout(500),
    });
    if (!res.ok) return false;
    const [incr] = (await res.json()) as [{ result?: number }];
    return (incr?.result ?? 0) > RATE_LIMIT_PER_MINUTE;
  } catch {
    return false; // 레이트리밋 장애로 검색이 막히면 안 돼요.
  }
}
