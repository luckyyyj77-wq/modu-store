import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanSuggestTerm } from "../lib/suggest.ts";
import { withBackup, withTimeout } from "../lib/timeout.ts";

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

test("빨리 끝나면 한 번만 요청한다", async () => {
  let calls = 0;
  assert.equal(await withBackup(async () => ++calls, 20), 1);
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(calls, 1);
});

test("첫 요청이 멈추거나 실패하면 두 번째 결과를 쓴다", async () => {
  let calls = 0;
  const hang = () => (++calls === 1 ? new Promise<string>(() => {}) : Promise.resolve("둘째"));
  assert.equal(await withBackup(hang, 10), "둘째");
  calls = 0;
  const fail = () => (++calls === 1 ? Promise.reject(new Error("첫째")) : Promise.resolve("둘째"));
  assert.equal(await withBackup(fail, 1000), "둘째");
  assert.equal(calls, 2);
});

test("두 번 다 실패하면 오류를 전달하고 더 요청하지 않는다", async () => {
  let calls = 0;
  await assert.rejects(withBackup(() => Promise.reject(new Error(`실패 ${++calls}`)), 10), /실패 2/);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(calls, 2);
});
