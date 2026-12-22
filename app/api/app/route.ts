import { NextRequest, NextResponse } from "next/server";
import gplay from "google-play-scraper";
import type { AppDetail } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 15;

const IOS_ID = /^\d{1,15}$/;
const ANDROID_ID = /^[A-Za-z]\w*(\.[A-Za-z]\w*)+$/;
const MAX_ANDROID_ID_LENGTH = 150;
const MAX_SCREENSHOTS = 6;

type ItunesApp = {
  trackId: number;
  trackName: string;
  artistName: string;
  averageUserRating?: number;
  userRatingCount?: number;
  formattedPrice?: string;
  version?: string;
  currentVersionReleaseDate?: string;
  primaryGenreName?: string;
  minimumOsVersion?: string;
  releaseNotes?: string;
  screenshotUrls?: string[];
  ipadScreenshotUrls?: string[];
  trackViewUrl: string;
};

async function iosDetail(id: string): Promise<AppDetail | null> {
  const url = new URL("https://itunes.apple.com/lookup");
  url.searchParams.set("id", id);
  url.searchParams.set("country", "kr");
  url.searchParams.set("entity", "software");
  url.searchParams.set("lang", "ko_kr"); // 분류 이름을 한국어로

  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`iTunes API 응답 오류 (${res.status})`);

  const data = (await res.json()) as { results: ItunesApp[] };
  const app = data.results.find((item) => String(item.trackId) === id);
  if (!app) return null;

  const shots = app.screenshotUrls?.length
    ? app.screenshotUrls
    : (app.ipadScreenshotUrls ?? []);

  return {
    store: "ios",
    id,
    name: app.trackName,
    developer: app.artistName,
    score: app.averageUserRating ?? null,
    ratingCount: app.userRatingCount ?? null,
    price: app.formattedPrice || "무료",
    version: app.version ?? null,
    updatedAt: app.currentVersionReleaseDate ?? null,
    genre: app.primaryGenreName ?? null,
    minOs: app.minimumOsVersion ? `iOS ${app.minimumOsVersion} 이상` : null,
    installs: null,
    releaseNotes: app.releaseNotes?.trim() || null,
    screenshots: shots.slice(0, MAX_SCREENSHOTS),
    url: app.trackViewUrl,
  };
}

// Play Store의 "새로운 기능"은 <br>과 HTML 엔티티가 섞여 있어 일반 글자로 바꿔요.
// 화면에는 텍스트로만 출력해요.
function htmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function androidDetail(id: string): Promise<AppDetail | null> {
  let app;
  try {
    app = await gplay.app({ appId: id, lang: "ko", country: "kr" });
  } catch (err) {
    if ((err as { status?: number }).status === 404) return null;
    throw err;
  }

  return {
    store: "android",
    id,
    name: app.title,
    developer: app.developer,
    score: app.score ?? null,
    ratingCount: app.ratings ?? null,
    price: app.free ? "무료" : app.priceText || "유료",
    version: app.version && app.version !== "VARY" ? app.version : null,
    updatedAt: app.updated ? new Date(app.updated).toISOString() : null,
    genre: app.genre ?? null,
    minOs:
      app.androidVersion && app.androidVersion !== "VARY"
        ? `Android ${app.androidVersion} 이상`
        : null,
    installs: app.installs ?? null,
    releaseNotes: app.recentChanges ? htmlToText(app.recentChanges) || null : null,
    screenshots: (app.screenshots ?? []).slice(0, MAX_SCREENSHOTS),
    url: app.url,
  };
}

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    { error: message },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET(request: NextRequest) {
  const store = request.nextUrl.searchParams.get("store");
  const id = request.nextUrl.searchParams.get("id") ?? "";

  const valid =
    (store === "ios" && IOS_ID.test(id)) ||
    (store === "android" &&
      id.length <= MAX_ANDROID_ID_LENGTH &&
      ANDROID_ID.test(id));
  if (!valid) return errorResponse("앱 정보 요청이 올바르지 않아요.", 400);

  try {
    const detail = store === "ios" ? await iosDetail(id) : await androidDetail(id);
    if (!detail) return errorResponse("앱을 찾을 수 없어요.", 404);
    return NextResponse.json(detail, {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    });
  } catch (err) {
    console.error("app detail failed", store, id, err);
    return errorResponse("앱 정보를 불러오지 못했어요.", 502);
  }
}
