// 사용량 카운터 (보험용 모니터링).
// /api/search 함수가 실제로 실행될 때(= CDN 캐시 미스, 즉 비용이 드는 호출)만 집계해요.
// Upstash Redis 환경 변수가 없으면 아무것도 하지 않아요 — 서비스 동작에는 영향 없음.

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;

export type UsageSource = "toss" | "web";

const DAY_TTL = 60 * 60 * 24 * 120; // 일별 기록은 120일 보관
const MONTH_TTL = 60 * 60 * 24 * 400; // 월별 기록은 400일 보관

export function usageSourceFromOrigin(origin: string | null): UsageSource {
  if (!origin) return "web";
  try {
    return /\.tossmini\.com$/i.test(new URL(origin).hostname) ? "toss" : "web";
  } catch {
    return "web"; // "null" 같은 비정상 Origin
  }
}

function kstDate(): string {
  return new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function recordSearch(source: UsageSource): Promise<void> {
  if (!REDIS_URL || !REDIS_TOKEN) return;

  const day = kstDate();
  const month = day.slice(0, 7);
  const dayKey = `usage:day:${day}:${source}`;
  const monthKey = `usage:month:${month}`;

  try {
    await fetch(`${REDIS_URL}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
      body: JSON.stringify([
        ["INCR", dayKey],
        ["EXPIRE", dayKey, String(DAY_TTL)],
        ["INCR", monthKey],
        ["EXPIRE", monthKey, String(MONTH_TTL)],
      ]),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // 집계 실패는 무시해요 — 검색 응답은 이미 나간 뒤예요.
  }
}
