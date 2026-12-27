import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanSuggestTerm } from "../lib/suggest.ts";
import { withTimeout } from "../lib/timeout.ts";

test("요청을 깨뜨리는 문자를 검색어에서 뺀다", () => {
  assert.equal(cleanSuggestTerm('  카카오"],[\\"톡\n '), "카카오 ],[ 톡");
  assert.equal(cleanSuggestTerm('"\\"'), "");
  assert.equal(cleanSuggestTerm("네이버 지도"), "네이버 지도");
});

test("제시간에 끝난 결과와 오류는 그대로 전달한다", async () => {
  assert.equal(await withTimeout(Promise.resolve(1), 1000, "x"), 1);
  await assert.rejects(withTimeout(Promise.reject(new Error("원래 오류")), 1000, "x"), /원래 오류/);
});

test("시간이 넘으면 실패한다", async () => {
  await assert.rejects(withTimeout(new Promise(() => {}), 10, "느린 스토어"), /느린 스토어 응답 시간 초과/);
});
