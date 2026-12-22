import { useEffect, useRef, useState, type ReactNode } from "react";
import type { AppDetail, SearchResponse, Store } from "@/lib/types";

export type Selection = Record<Store, string | null>;

type DetailState =
  | { status: "empty" | "loading" | "error" }
  | { status: "done"; detail: AppDetail };

const STORES: { key: Store; label: string }[] = [
  { key: "ios", label: "🍏 App Store" },
  { key: "android", label: "🤖 Play Store" },
];

function useAppDetail(store: Store, id: string | null, attempt: number): DetailState {
  const key = `${store}:${id}:${attempt}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    detail: AppDetail | null;
  } | null>(null);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    fetch(`/api/app?store=${store}&id=${encodeURIComponent(id)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`app detail ${res.status}`);
        const detail = (await res.json()) as AppDetail;
        if (!controller.signal.aborted) setLoaded({ key, detail });
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error(err);
        setLoaded({ key, detail: null });
      });
    return () => controller.abort();
  }, [store, id, key]);

  if (!id) return { status: "empty" };
  if (loaded?.key !== key) return { status: "loading" };
  return loaded.detail
    ? { status: "done", detail: loaded.detail }
    : { status: "error" };
}

const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  dateStyle: "medium",
  timeZone: "Asia/Seoul",
});

const ROWS: { label: string; render: (d: AppDetail) => ReactNode }[] = [
  {
    label: "앱",
    render: (d) => (
      <>
        <span className="block font-medium">{d.name}</span>
        <span className="block text-[12px] text-[var(--color-ink-soft)]">
          {d.developer}
        </span>
      </>
    ),
  },
  { label: "평점", render: (d) => (d.score ? `★ ${d.score.toFixed(1)}` : "정보 없음") },
  {
    label: "평가 수",
    render: (d) =>
      d.ratingCount === null ? "정보 없음" : `${d.ratingCount.toLocaleString("ko-KR")}개`,
  },
  { label: "가격", render: (d) => d.price },
  {
    label: "설치 수",
    render: (d) => d.installs ?? (d.store === "ios" ? "비공개" : "정보 없음"),
  },
  {
    label: "버전",
    render: (d) => d.version ?? (d.store === "android" ? "기기마다 다름" : "정보 없음"),
  },
  {
    label: "업데이트",
    render: (d) => (d.updatedAt ? dateFormat.format(new Date(d.updatedAt)) : "정보 없음"),
  },
  {
    label: "지원 OS",
    render: (d) => d.minOs ?? (d.store === "android" ? "기기마다 다름" : "정보 없음"),
  },
  { label: "분류", render: (d) => d.genre ?? "정보 없음" },
  {
    label: "화면",
    render: (d) =>
      d.screenshots.length === 0 ? (
        "정보 없음"
      ) : (
        <div
          className="flex gap-2 overflow-x-auto pb-2"
          tabIndex={0}
          role="group"
          aria-label={`${d.name} 스크린샷`}
        >
          {d.screenshots.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={src}
              src={src}
              alt={`${d.name} 스크린샷 ${i + 1}`}
              loading="lazy"
              className="h-44 w-auto max-w-none shrink-0 rounded-lg border border-[var(--color-ink-soft)]/15 md:h-64"
            />
          ))}
        </div>
      ),
  },
  {
    label: "새 소식",
    render: (d) =>
      d.releaseNotes ? (
        <p className="max-h-40 overflow-y-auto whitespace-pre-line text-[12px] leading-relaxed">
          {d.releaseNotes}
        </p>
      ) : (
        "정보 없음"
      ),
  },
];

export function CompareDialog({
  result,
  selection,
  onChange,
  onClose,
}: {
  result: SearchResponse;
  selection: Selection;
  onChange: (next: Selection) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [attempt, setAttempt] = useState(0);
  const states: Record<Store, DetailState> = {
    ios: useAppDetail("ios", selection.ios, attempt),
    android: useAppDetail("android", selection.android, attempt),
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    // 뒤쪽 결과 목록이 같이 스크롤되지 않게 막아요.
    const previous = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = previous;
      dialog?.close();
    };
  }, []);

  function cell(store: Store, render: (d: AppDetail) => ReactNode, first: boolean) {
    const state = states[store];
    if (state.status === "done") return render(state.detail);
    if (!first) return <span aria-hidden>–</span>;
    if (state.status === "loading") return <span role="status">불러오는 중…</span>;
    if (state.status === "empty") return "위에서 앱을 골라주세요.";
    return (
      <span role="alert">
        불러오지 못했어요.{" "}
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          className="underline underline-offset-2"
        >
          다시 시도
        </button>
      </span>
    );
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="compare-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(); // 바깥(배경) 클릭
      }}
      className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-3xl overflow-y-auto rounded-2xl bg-[var(--color-paper-raised)] text-[var(--color-ink)] backdrop:bg-black/50"
    >
      <div className="p-4 md:p-6">
        <div className="mb-1 flex items-center justify-between gap-3">
          <h2 id="compare-title" className="text-[18px] font-bold">
            앱 비교
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[var(--color-ink-soft)]/25 px-3 py-2 text-[12px] font-medium hover:border-[var(--color-seam)]"
          >
            닫기
          </button>
        </div>
        <p className="mb-4 text-[12px] text-[var(--color-ink-soft)]">
          반대편 앱은 이름으로 추정해 골라요. 다른 앱이면 목록에서 바꿔주세요.
        </p>

        <table className="w-full table-fixed border-collapse text-left text-[13px]">
          <thead>
            <tr className="align-top">
              <td className="w-14 md:w-20" />
              {STORES.map(({ key, label }) => (
                <th key={key} scope="col" className="px-1.5 pb-3 font-medium md:px-3">
                  <span className="mb-1.5 block text-[12px]">{label}</span>
                  <select
                    aria-label={`${label}에서 비교할 앱`}
                    value={selection[key] ?? ""}
                    disabled={result[key].length === 0}
                    onChange={(e) =>
                      onChange({ ...selection, [key]: e.target.value || null })
                    }
                    className="w-full truncate rounded-lg border border-[var(--color-ink-soft)]/25 bg-[var(--color-paper)] px-2 py-2 text-[16px] md:text-[13px]"
                  >
                    <option value="">
                      {result[key].length === 0 ? "검색 결과 없음" : "앱 선택"}
                    </option>
                    {result[key].map((app) => (
                      <option key={app.id} value={app.id}>
                        {app.name} · {app.developer}
                      </option>
                    ))}
                  </select>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row, i) => (
              <tr
                key={row.label}
                className="border-t border-[var(--color-ink-soft)]/15 align-top"
              >
                <th
                  scope="row"
                  className="py-2.5 text-[12px] font-normal text-[var(--color-ink-soft)]"
                >
                  {row.label}
                </th>
                {STORES.map(({ key }) => (
                  <td key={key} className="break-words px-1.5 py-2.5 md:px-3">
                    {cell(key, row.render, i === 0)}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="border-t border-[var(--color-ink-soft)]/15">
              <td />
              {STORES.map(({ key }) => {
                const state = states[key];
                return (
                  <td key={key} className="px-1.5 pt-3 md:px-3">
                    {state.status === "done" && (
                      <a
                        href={state.detail.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block rounded-lg bg-[var(--color-ink)] px-3 py-2 text-[12px] font-medium text-[var(--color-paper)] hover:opacity-90"
                      >
                        스토어 열기 ↗
                      </a>
                    )}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </dialog>
  );
}
