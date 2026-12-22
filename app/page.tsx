"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { findCounterpart } from "@/lib/match";
import type { SearchResponse, Store } from "@/lib/types";
import { CompareDialog, type Selection } from "./components/CompareDialog";
import { ResultsColumn } from "./components/ResultsColumn";
import { SeamDivider } from "./components/SeamDivider";

type Status = "idle" | "loading" | "done" | "error";

const RECENT_KEY = "modu-store:recent";
const RECENT_MAX = 6;

function loadRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string").slice(0, RECENT_MAX)
      : [];
  } catch {
    return [];
  }
}

function saveRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list));
  } catch {
    // storage may be unavailable (private mode, quota) — recent list is optional
  }
}

function queryFromUrl(): string {
  return new URLSearchParams(window.location.search).get("q")?.trim() ?? "";
}

export default function Home() {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<SearchResponse | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [tab, setTab] = useState<"ios" | "android">("ios");
  const [recent, setRecent] = useState<string[]>([]);
  const [compare, setCompare] = useState<Selection | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Only the latest request may update the screen; slower, older responses
  // are aborted so they can't overwrite newer results.
  const abortRef = useRef<AbortController | null>(null);

  async function runSearch(raw: string, { pushUrl }: { pushUrl: boolean }) {
    const term = raw.trim();
    if (!term) return;

    if (pushUrl && queryFromUrl() !== term) {
      window.history.pushState(null, "", `?q=${encodeURIComponent(term)}`);
    }

    setRecent((prev) => {
      const next = [term, ...prev.filter((t) => t !== term)].slice(0, RECENT_MAX);
      saveRecent(next);
      return next;
    });

    setCompare(null); // 비교 대상은 이전 검색 결과에 속하므로 함께 닫아요
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStatus("loading");
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error("search failed");
      const data: SearchResponse = await res.json();
      setResult(data);
      setStatus("done");
    } catch (err) {
      if (controller.signal.aborted) return;
      console.error(err);
      setStatus("error");
    }
  }

  // Keep the latest runSearch reachable from listeners registered once.
  const runSearchRef = useRef(runSearch);
  useEffect(() => {
    runSearchRef.current = runSearch;
  });

  useEffect(() => {
    // Restore browser-only state after hydration.
    /* eslint-disable react-hooks/set-state-in-effect */
    setRecent(loadRecent());
    if (/android/i.test(navigator.userAgent)) setTab("android");

    function syncFromUrl() {
      const q = queryFromUrl();
      setInput(q);
      if (q) {
        runSearchRef.current(q, { pushUrl: false });
      } else {
        abortRef.current?.abort();
        setCompare(null);
        setResult(null);
        setStatus("idle");
      }
    }
    syncFromUrl();
    /* eslint-enable react-hooks/set-state-in-effect */

    // "/" focuses the search box from anywhere on the page.
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    }

    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    inputRef.current?.blur(); // hide the mobile keyboard so results are visible
    runSearch(input, { pushUrl: true });
  }

  function pickRecent(term: string) {
    setInput(term);
    runSearch(term, { pushUrl: true });
  }

  function openCompare(store: Store, id: string) {
    if (!result) return;
    const other: Store = store === "ios" ? "android" : "ios";
    const app = result[store].find((a) => a.id === id);
    const match = app ? findCounterpart(app, result[other]) : null;
    setCompare(
      store === "ios"
        ? { ios: id, android: match?.id ?? null }
        : { ios: match?.id ?? null, android: id }
    );
  }

  function clearRecent() {
    setRecent([]);
    saveRecent([]);
  }

  const isLoading = status === "loading";
  // Once any search has succeeded, keep showing counts/tabs for the last
  // result while a new search is in flight (results are dimmed instead).
  const hasSearched = result !== null;

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 pb-16 pt-10 md:pt-16">
      <header className="mb-8 text-center md:mb-12">
        <p className="mb-2 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.2em] text-[var(--color-seam)]">
          App Store × Play Store
        </p>
        <h1 className="text-[32px] font-black leading-tight md:text-[40px]">
          모두스토어
        </h1>
        <p className="mt-2 text-[14px] text-[var(--color-ink-soft)] md:text-[15px]">
          앱 이름 하나만 검색하면, 두 마켓의 정보를 한 화면에서 비교해요.
        </p>
      </header>

      <form
        onSubmit={handleSubmit}
        role="search"
        className={`flex gap-2 ${recent.length > 0 ? "mb-3" : "mb-8 md:mb-10"}`}
      >
        <input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          aria-label="앱 이름 검색"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          maxLength={100}
          placeholder="검색할 앱 이름을 입력하세요"
          className="min-w-0 flex-1 rounded-xl border border-[var(--color-ink-soft)]/25 bg-[var(--color-paper-raised)] px-4 py-3 text-[16px] outline-none placeholder:text-[var(--color-ink-soft)]/70 focus:border-[var(--color-seam)] md:text-[15px]"
        />
        <button
          type="submit"
          disabled={isLoading}
          className="rounded-xl bg-[var(--color-ink)] px-5 py-3 text-[14px] font-medium text-[var(--color-paper)] transition-opacity hover:opacity-90 disabled:opacity-50"
        >
          {isLoading ? "검색 중" : "검색"}
        </button>
      </form>

      {recent.length > 0 && (
        <div className="mb-8 flex flex-wrap items-center gap-1.5 md:mb-10">
          <span className="mr-1 text-[12px] text-[var(--color-ink-soft)]">
            최근
          </span>
          {recent.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => pickRecent(term)}
              className="max-w-[12rem] truncate rounded-full border border-[var(--color-ink-soft)]/20 bg-[var(--color-paper-raised)] px-3 py-1 text-[12px] text-[var(--color-ink)] transition-colors hover:border-[var(--color-seam)]"
            >
              {term}
            </button>
          ))}
          <button
            type="button"
            onClick={clearRecent}
            className="ml-1 text-[12px] text-[var(--color-ink-soft)] underline underline-offset-2 hover:text-[var(--color-ink)]"
          >
            지우기
          </button>
        </div>
      )}

      {/* mobile tab toggle */}
      {hasSearched && status !== "error" && (
        <div className="mb-5 flex gap-1 rounded-full border border-[var(--color-ink-soft)]/20 p-1 md:hidden">
          {(
            [
              { key: "ios", label: "🍏 App Store", count: result.ios.length },
              { key: "android", label: "🤖 Play Store", count: result.android.length },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              aria-pressed={tab === t.key}
              className={`flex-1 rounded-full py-2 text-[13px] font-medium transition-colors ${
                tab === t.key
                  ? "bg-[var(--color-ink)] text-[var(--color-paper)]"
                  : "text-[var(--color-ink-soft)]"
              }`}
            >
              {t.label}
              <span className="ml-1 font-[family-name:var(--font-mono)] text-[11px] opacity-70">
                {t.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {status === "error" && (
        <p className="rounded-lg border border-[var(--color-coral)]/30 bg-[var(--color-coral)]/5 p-4 text-[14px] text-[var(--color-coral)]">
          검색 중 문제가 생겼어요. 네트워크 연결을 확인하고 다시 시도해주세요.
        </p>
      )}

      {status === "idle" && (
        <div className="mt-6 rounded-2xl border border-dashed border-[var(--color-ink-soft)]/25 p-8 text-center">
          <p className="text-[14px] text-[var(--color-ink-soft)]">
            예: 카카오톡, 인스타그램, 배달의민족처럼 찾고 싶은 앱 이름을
            입력해보세요.
          </p>
          <p className="mt-2 hidden font-[family-name:var(--font-mono)] text-[11px] text-[var(--color-ink-soft)]/70 md:block">
            어디서든 <kbd className="rounded border border-[var(--color-ink-soft)]/30 px-1">/</kbd> 키를 누르면 검색창으로 이동해요.
          </p>
        </div>
      )}

      {isLoading && !result && (
        <p
          role="status"
          className="mt-6 text-center text-[14px] text-[var(--color-ink-soft)]"
        >
          두 마켓에서 검색하고 있어요…
        </p>
      )}

      {result && status !== "error" && (
        <div
          aria-busy={isLoading}
          className={`transition-opacity ${isLoading ? "pointer-events-none opacity-40" : ""}`}
        >
          {isLoading && (
            <p role="status" className="sr-only">
              새 검색 결과를 불러오는 중이에요.
            </p>
          )}
          {/* desktop: side by side with seam */}
          <div className="hidden md:flex">
            <ResultsColumn
              platform="ios"
              label="App Store"
              icon="🍏"
              apps={result.ios}
              error={result.errors.ios}
              hasSearched={hasSearched}
              onCompare={openCompare}
            />
            <SeamDivider />
            <ResultsColumn
              platform="android"
              label="Play Store"
              icon="🤖"
              apps={result.android}
              error={result.errors.android}
              hasSearched={hasSearched}
              onCompare={openCompare}
            />
          </div>

          {/* mobile: single column by active tab */}
          <div className="md:hidden">
            {tab === "ios" ? (
              <ResultsColumn
                platform="ios"
                label="App Store"
                icon="🍏"
                apps={result.ios}
                error={result.errors.ios}
                hasSearched={hasSearched}
                onCompare={openCompare}
              />
            ) : (
              <ResultsColumn
                platform="android"
                label="Play Store"
                icon="🤖"
                apps={result.android}
                error={result.errors.android}
                hasSearched={hasSearched}
                onCompare={openCompare}
              />
            )}
          </div>
        </div>
      )}

      {result && compare && (
        <CompareDialog
          result={result}
          selection={compare}
          onChange={setCompare}
          onClose={() => setCompare(null)}
        />
      )}

      <footer className="mt-auto pt-16 text-center font-[family-name:var(--font-mono)] text-[11px] text-[var(--color-ink-soft)]/70">
        <p>검색 결과는 각 마켓의 공식 다운로드 페이지로 연결됩니다.</p>
        <p className="mt-2">
          made by{" "}
          <a
            href="https://y2jnation.com"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-2 hover:text-[var(--color-ink)]"
          >
            y2jnation.com
          </a>
        </p>
      </footer>
    </main>
  );
}
