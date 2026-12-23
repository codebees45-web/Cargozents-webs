import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';

// While any action bar is mounted the bottom tab bar hides (see
// DashboardLayout), so the main action is never covered by it.
let mounted = 0;
const sync = () => {
  if (mounted > 0) document.body.dataset.actionbar = 'true';
  else delete document.body.dataset.actionbar;
};

/**
 * The one main action for a screen. Sticky, full width at the bottom on
 * phones; inline at the end of the content from 640px up.
 *
 * primary: { label, onClick?, type?, form?, disabled?, loading? }
 * secondary: same shape, optional, shown as a quieter button.
 * children: optional summary shown beside/above the button (e.g. price).
 * keepTabs: on a tab's first screen, sit just above the bottom tabs instead
 *   of hiding them, so the customer can still switch tabs.
 */
export default function StickyActionBar({ primary, secondary, children, keepTabs = false }) {
  useEffect(() => {
    if (keepTabs) return undefined;
    mounted += 1;
    sync();
    return () => {
      mounted -= 1;
      sync();
    };
  }, [keepTabs]);

  const busy = Boolean(primary?.loading);

  return (
    <>
      {/* Reserves space so the fixed bar never hides the last content on phones. */}
      <div aria-hidden="true" className={`${keepTabs ? 'h-40' : 'h-28'} sm:hidden`} />
      <div className={`fixed inset-x-0 z-50 ${keepTabs ? 'bottom-[calc(56px+env(safe-area-inset-bottom))]' : 'bottom-0'} border-t border-primary/10 bg-background px-4 ${keepTabs ? '' : 'pb-safe'} pt-3 shadow-[0_-8px_24px_rgb(0_0_0/0.08)] sm:static sm:z-auto sm:mt-6 sm:border-0 sm:bg-transparent sm:px-0 sm:pt-0 sm:shadow-none`}>
        <div className="mx-auto flex max-w-3xl flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-end sm:gap-3 sm:pb-0">
          {children && <div className="min-w-0 text-sm text-primary sm:mr-auto">{children}</div>}
          {secondary && (
            <button
              type={secondary.type || 'button'}
              onClick={secondary.onClick}
              disabled={secondary.disabled}
              className="min-h-[48px] rounded-xl border border-primary/20 px-5 text-base font-semibold text-primary transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {secondary.label}
            </button>
          )}
          <button
            type={primary.type || 'button'}
            form={primary.form}
            onClick={primary.onClick}
            disabled={primary.disabled || busy}
            aria-busy={busy || undefined}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-accent px-6 text-base font-bold text-navy transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:w-auto sm:min-w-[200px]"
          >
            {busy && <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
            {primary.label}
          </button>
        </div>
      </div>
    </>
  );
}
