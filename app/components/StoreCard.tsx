import type { Store, StoreApp } from "@/lib/types";

export function StoreCard({
  app,
  platform,
  index,
  onCompare,
}: {
  app: StoreApp;
  platform: Store;
  index: number;
  onCompare: (store: Store, id: string) => void;
}) {
  const accent =
    platform === "ios"
      ? "border-[var(--color-ios-line)] hover:border-[var(--color-ios)]"
      : "border-[var(--color-android-line)] hover:border-[var(--color-android)]";

  return (
    <div
      className={`card-enter flex items-center rounded-xl border bg-[var(--color-paper-raised)] transition-colors ${accent}`}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <a
        href={app.url}
        target="_blank"
        rel="noopener noreferrer"
        className="group flex min-w-0 flex-1 items-center gap-3 rounded-xl p-3"
      >
        {app.icon ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={app.icon}
            alt=""
            width={52}
            height={52}
            className="h-13 w-13 shrink-0 rounded-[14px] bg-[var(--color-paper)] object-cover"
            loading="lazy"
          />
        ) : (
          <span
            aria-hidden
            className="flex h-13 w-13 shrink-0 items-center justify-center rounded-[14px] bg-[var(--color-paper)] text-[20px] font-bold text-[var(--color-ink-soft)]"
          >
            {app.name.trim().charAt(0) || "?"}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium leading-tight text-[var(--color-ink)]">
            {app.name}
          </p>
          <p className="truncate text-[13px] text-[var(--color-ink-soft)]">
            {app.developer}
          </p>
          <div className="mt-1 flex items-center gap-2 font-[family-name:var(--font-mono)] text-[12px] text-[var(--color-ink-soft)]">
            {app.score !== null ? (
              <span className="flex items-center gap-1">
                <span aria-hidden>★</span>
                {app.score.toFixed(1)}
              </span>
            ) : (
              <span>평점 정보 없음</span>
            )}
            <span aria-hidden>·</span>
            <span>{app.price}</span>
          </div>
        </div>

        <span
          aria-hidden
          className="shrink-0 text-[var(--color-ink-soft)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--color-ink)]"
        >
          ↗
        </span>
      </a>
      <button
        type="button"
        onClick={() => onCompare(platform, app.id)}
        aria-label={`${app.name} 비교하기`}
        className="mr-3 shrink-0 rounded-full border border-[var(--color-ink-soft)]/25 px-3 py-2 text-[12px] font-medium text-[var(--color-ink)] transition-colors hover:border-[var(--color-seam)]"
      >
        비교
      </button>
    </div>
  );
}
