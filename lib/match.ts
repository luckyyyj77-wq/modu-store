import type { StoreApp } from "./types";

function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");
}

// "토스 - 금융이 쉬워진다"처럼 부제가 붙은 이름에서 앞부분만 써요.
function mainName(name: string): string {
  return normalize(name.split(/\s[-–—|]\s|[:：(（[]/)[0]) || normalize(name);
}

function similarity(a: StoreApp, b: StoreApp): number {
  const nameA = mainName(a.name);
  const nameB = mainName(b.name);
  if (!nameA || !nameB) return 0;

  const devA = normalize(a.developer);
  const sameDeveloper = devA !== "" && devA === normalize(b.developer);

  if (nameA === nameB) return sameDeveloper ? 4 : 3;
  const [short, long] =
    nameA.length <= nameB.length ? [nameA, nameB] : [nameB, nameA];
  if (short.length >= 2 && long.startsWith(short)) return sameDeveloper ? 2 : 1;
  return 0;
}

// 반대 마켓 결과에서 같은 앱으로 보이는 것을 찾아요. 점수가 같으면 검색 순위가 높은 쪽.
// 추정이므로 화면에서 사용자가 바꿀 수 있어야 해요.
export function findCounterpart(
  app: StoreApp,
  candidates: StoreApp[]
): StoreApp | null {
  let best: StoreApp | null = null;
  let bestScore = 0;
  for (const candidate of candidates) {
    const score = similarity(app, candidate);
    if (score > bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}
