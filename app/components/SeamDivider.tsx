// The divider is as wide as the "모두" badge so the badge never spills over
// the column headers on either side (it used to cover the Play Store icon).
export function SeamDivider() {
  return (
    <div className="relative hidden w-14 shrink-0 self-stretch md:block">
      <div className="seam-line mx-auto h-full" aria-hidden />
      <span
        className="seam-badge absolute left-1/2 top-3.5 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full px-2.5 py-1 font-[family-name:var(--font-mono)] text-[11px] font-medium leading-none text-[var(--color-seam-ink)]"
        aria-hidden
      >
        모두
      </span>
    </div>
  );
}
