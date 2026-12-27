import { NextRequest, NextResponse } from "next/server";
import gplay from "google-play-scraper";
import { cleanSuggestTerm } from "@/lib/suggest";
import { withBackup, withTimeout } from "@/lib/timeout";
import type { SuggestResponse } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 10;

const MAX_QUERY_LENGTH = 100;
const TIMEOUT_MS = 4000;
const BACKUP_AFTER_MS = 1200; // 보통 0.3초면 와요

// 추천어가 하나도 없으면 라이브러리가 빈 배열 대신 null.map 오류를 던져요.
async function fetchSuggestions(term: string): Promise<string[]> {
  try {
    return await gplay.suggest({ term, lang: "ko", country: "kr" });
  } catch (err) {
    if (err instanceof TypeError && err.message.includes("reading 'map'")) return [];
    throw err;
  }
}

// 검색창 자동완성. Play Store의 검색어 제안을 써요 (Apple은 공개 API가 없어요).
export async function GET(request: NextRequest) {
  const term = cleanSuggestTerm(request.nextUrl.searchParams.get("q") ?? "");

  if (!term || term.length > MAX_QUERY_LENGTH) {
    return NextResponse.json(
      { error: `검색어(q)를 1~${MAX_QUERY_LENGTH}자로 입력해주세요.` },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const suggestions = await withTimeout(
      withBackup(() => fetchSuggestions(term), BACKUP_AFTER_MS),
      TIMEOUT_MS,
      "Play Store 자동완성"
    );
    const payload: SuggestResponse = { suggestions };
    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch (err) {
    console.error("suggest failed", err);
    return NextResponse.json(
      { error: "추천 검색어를 불러오지 못했어요." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
