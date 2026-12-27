// google-play-scraper의 suggest()는 검색어를 JSON 문자열 안에 그대로 끼워 넣어요.
// 따옴표·역슬래시·제어 문자가 있으면 요청이 깨지므로 미리 빼요.
export function cleanSuggestTerm(raw: string): string {
  return raw
    .replace(/["\\\p{Cc}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
