import assert from "node:assert/strict";
import { test } from "node:test";
import { findCounterpart } from "../lib/match.ts";
import type { StoreApp } from "../lib/types.ts";

function app(name: string, developer = "", id = name): StoreApp {
  return { id, name, developer, icon: null, score: null, ratingCount: null, price: "무료", url: "" };
}

test("부제가 달라도 같은 앱을 찾는다", () => {
  const found = findCounterpart(app("배달의민족 - 배달팁 무료 배민클럽", "Woowa Bros Co., Ltd."), [
    app("배민커넥트 - 배달할 땐 누구나", "WoowaBrothers"),
    app("배달의민족", "WoowaBrothers"),
  ]);
  assert.equal(found?.name, "배달의민족");
});

test("이름이 같으면 개발사까지 같은 쪽을 고른다", () => {
  const found = findCounterpart(app("토스", "Viva Republica"), [
    app("토스", "다른 회사", "other"),
    app("토스", "Viva Republica", "real"),
  ]);
  assert.equal(found?.id, "real");
});

test("이름이 정확히 같은 앱이 앞부분만 같은 앱보다 우선한다", () => {
  const found = findCounterpart(app("YouTube", "Google"), [
    app("YouTube Music", "Google"),
    app("YouTube", "Google LLC"),
  ]);
  assert.equal(found?.name, "YouTube");
});

test("비슷한 앱이 없으면 null", () => {
  assert.equal(findCounterpart(app("Instagram"), [app("토스"), app("쿠팡")]), null);
  assert.equal(findCounterpart(app("Instagram"), []), null);
});

test("기호뿐인 이름은 서로 짝짓지 않는다", () => {
  assert.equal(findCounterpart(app("!!!"), [app("???")]), null);
});
