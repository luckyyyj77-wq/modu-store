// 매일 GitHub Actions에서 실행: Upstash에 쌓인 검색 API 실행 횟수를 읽고,
// 기준을 넘으면 GitHub 이슈를 열어 알려요 (이슈가 열리면 GitHub가 메일로 알려줌).
//
// 필요한 GitHub Secrets: UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
// 선택 Variables: USAGE_MONTHLY_WARN (기본 500000), USAGE_TOSS_DAILY_WARN (기본 1000)

import { appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
// Vercel Hobby의 월 함수 실행 한도(대시보드 Usage에서 확인)의 절반 정도를 기본값으로 잡았어요.
const MONTHLY_WARN = Number(process.env.USAGE_MONTHLY_WARN) || 500000;
// 미니앱 하루 검색(캐시 미스)이 이 수를 넘으면 "사용자가 늘고 있다"는 신호로 봐요.
const TOSS_DAILY_WARN = Number(process.env.USAGE_TOSS_DAILY_WARN) || 1000;

function summary(text) {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + "\n");
}

if (!REDIS_URL || !TOKEN) {
  summary("Upstash 환경 변수가 없어서 사용량 확인을 건너뛰어요.");
  process.exit(0);
}

const kst = (offsetDays) =>
  new Date(Date.now() + 9 * 3600e3 - offsetDays * 86400e3).toISOString().slice(0, 10);
const days = Array.from({ length: 7 }, (_, i) => kst(i + 1)); // 어제부터 7일
const month = kst(0).slice(0, 7);

const keys = [
  `usage:month:${month}`,
  ...days.flatMap((d) => [`usage:day:${d}:toss`, `usage:day:${d}:web`]),
];
const res = await fetch(`${REDIS_URL}/mget/${keys.map(encodeURIComponent).join("/")}`, {
  headers: { Authorization: `Bearer ${TOKEN}` },
});
if (!res.ok) throw new Error(`Upstash 응답 오류 ${res.status}`);
const values = (await res.json()).result.map((v) => Number(v) || 0);

const monthTotal = values[0];
const rows = days.map((d, i) => ({ day: d, toss: values[1 + i * 2], web: values[2 + i * 2] }));

summary(`## 모두스토어 검색 API 사용량 (${month})`);
summary(`이번 달 함수 실행: **${monthTotal.toLocaleString()}회** (경고 기준 ${MONTHLY_WARN.toLocaleString()})`);
summary("\n| 날짜 | 미니앱 | 웹 |\n|---|---|---|");
for (const r of rows) summary(`| ${r.day} | ${r.toss} | ${r.web} |`);

const alerts = [];
if (monthTotal >= MONTHLY_WARN) {
  alerts.push(`이번 달 함수 실행이 ${monthTotal.toLocaleString()}회로 경고 기준(${MONTHLY_WARN.toLocaleString()})을 넘었어요.`);
}
const yesterday = rows[0];
if (yesterday.toss >= TOSS_DAILY_WARN) {
  alerts.push(`어제(${yesterday.day}) 미니앱 검색이 ${yesterday.toss.toLocaleString()}회로 기준(${TOSS_DAILY_WARN.toLocaleString()})을 넘었어요.`);
}

if (alerts.length === 0) {
  summary("\n기준 이하 — 알림 없음.");
  process.exit(0);
}

const title = `[사용량 알림] ${month} 모두스토어 검색 API`;
const body = [
  ...alerts.map((a) => `- ${a}`),
  "",
  "최근 7일 (캐시 미스로 함수가 실제 실행된 횟수):",
  "",
  "| 날짜 | 미니앱 | 웹 |",
  "|---|---|---|",
  ...rows.map((r) => `| ${r.day} | ${r.toss} | ${r.web} |`),
  "",
  "대응 순서는 DEVELOPMENT.md의 '사용량 모니터링과 유료 전환' 절을 보세요.",
].join("\n");

summary(`\n⚠️ ${alerts.join(" ")}`);

// 같은 달 알림 이슈가 이미 열려 있으면 댓글로 추가하고, 없으면 새로 열어요.
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8" }).trim();
const existing = gh("issue", "list", "--state", "open", "--search", `"${title}" in:title`, "--json", "number", "--jq", ".[0].number");
if (existing) {
  gh("issue", "comment", existing, "--body", body);
} else {
  gh("issue", "create", "--title", title, "--body", body);
}
