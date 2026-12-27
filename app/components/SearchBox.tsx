import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type RefObject,
} from "react";
import type { SuggestResponse } from "@/lib/types";

const DEBOUNCE_MS = 250;
const LIST_ID = "search-suggestions";

export function SearchBox({
  inputRef,
  value,
  isLoading,
  onChange,
  onSearch,
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  value: string;
  isLoading: boolean;
  onChange: (value: string) => void;
  onSearch: (term: string) => void;
}) {
  const [items, setItems] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const cacheRef = useRef(new Map<string, string[]>());

  const open = items.length > 0;

  function cancelPending() {
    if (timerRef.current) clearTimeout(timerRef.current);
    abortRef.current?.abort();
  }

  function close() {
    cancelPending();
    setItems([]);
    setActive(-1);
  }

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      abortRef.current?.abort();
    },
    []
  );

  // 자동완성은 보조 기능이라 실패하면 조용히 목록만 닫아요.
  async function loadSuggestions(term: string) {
    const cached = cacheRef.current.get(term);
    if (cached) {
      setItems(cached);
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const res = await fetch(`/api/suggest?q=${encodeURIComponent(term)}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`suggest ${res.status}`);
      const { suggestions } = (await res.json()) as SuggestResponse;
      if (controller.signal.aborted) return;
      cacheRef.current.set(term, suggestions);
      setItems(suggestions);
    } catch {
      if (!controller.signal.aborted) setItems([]);
    }
  }

  function handleChange(next: string) {
    onChange(next);
    cancelPending();
    setActive(-1);
    const term = next.trim();
    if (!term) {
      setItems([]);
      return;
    }
    timerRef.current = setTimeout(() => loadSuggestions(term), DEBOUNCE_MS);
  }

  function search(term: string) {
    close();
    onChange(term);
    inputRef.current?.blur(); // hide the mobile keyboard so results are visible
    onSearch(term);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    search(items[active] ?? value);
  }

  function handleKeyDown(e: KeyboardEvent) {
    // 한글 조합 중의 방향키·Esc는 입력기가 처리해요.
    if (!open || e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      // -1은 "직접 입력한 검색어"예요. 목록 끝을 지나면 그 자리로 돌아와요.
      const slots = items.length + 1;
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((prev) => ((prev + 1 + step + slots) % slots) - 1);
    } else if (e.key === "Escape") {
      e.preventDefault();
      close();
    }
  }

  return (
    <form onSubmit={handleSubmit} role="search" className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={LIST_ID}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${LIST_ID}-${active}` : undefined}
          aria-label="앱 이름 검색"
          autoComplete="off"
          enterKeyHint="search"
          value={value}
          onChange={(e) => handleChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={close}
          maxLength={100}
          placeholder="검색할 앱 이름을 입력하세요"
          className="w-full rounded-xl border border-[var(--color-ink-soft)]/25 bg-[var(--color-paper-raised)] px-4 py-3 text-[16px] outline-none placeholder:text-[var(--color-ink-soft)] focus:border-[var(--color-seam)] md:text-[15px]"
        />
        <ul
          id={LIST_ID}
          role="listbox"
          aria-label="추천 검색어"
          hidden={!open}
          className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-xl border border-[var(--color-ink-soft)]/25 bg-[var(--color-paper-raised)] py-1 shadow-lg"
        >
          {items.map((item, i) => (
            <li
              key={item}
              id={`${LIST_ID}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()} // 누르는 순간 blur로 목록이 닫히지 않게
              onClick={() => search(item)}
              className={`cursor-pointer truncate px-4 py-2.5 text-[14px] ${
                i === active ? "bg-[var(--color-paper)]" : "hover:bg-[var(--color-paper)]"
              }`}
            >
              {item}
            </li>
          ))}
        </ul>
      </div>
      <button
        type="submit"
        disabled={isLoading}
        className="rounded-xl bg-[var(--color-ink)] px-5 py-3 text-[14px] font-medium text-[var(--color-paper)] transition-opacity hover:opacity-90 disabled:opacity-50"
      >
        {isLoading ? "검색 중" : "검색"}
      </button>
    </form>
  );
}
