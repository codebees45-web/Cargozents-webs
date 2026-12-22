import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { subscribeFlash, showFlash, inferFlashType } from '../../utils/flash';

const VARIANT_STYLES = {
  success: {
    wrap: 'border-emerald-500/40 bg-white dark:bg-[#102019] text-slate-900 dark:text-emerald-50',
    icon: 'text-emerald-500',
    bar: 'bg-emerald-500',
    title: 'Success',
    Icon: CheckCircle2,
  },
  error: {
    wrap: 'border-red-500/40 bg-white dark:bg-[#231215] text-slate-900 dark:text-red-50',
    icon: 'text-red-500',
    bar: 'bg-red-500',
    title: 'Action Failed',
    Icon: XCircle,
  },
  warning: {
    wrap: 'border-amber-500/40 bg-white dark:bg-[#221c10] text-slate-900 dark:text-amber-50',
    icon: 'text-amber-500',
    bar: 'bg-amber-500',
    title: 'Notice',
    Icon: AlertTriangle,
  },
  info: {
    wrap: 'border-sky-500/40 bg-white dark:bg-[#101c24] text-slate-900 dark:text-sky-50',
    icon: 'text-sky-500',
    bar: 'bg-sky-500',
    title: 'Notification',
    Icon: Info,
  },
};

export default function FlashContainer() {
  const [items, setItems] = useState([]);

  useEffect(() => {
    const unsubscribe = subscribeFlash((item) => {
      setItems((prev) => {
        if (prev.some((x) => x.type === item.type && x.message === item.message)) {
          return prev;
        }
        return [...prev.slice(-3), item];
      });
      if (item.duration > 0) {
        setTimeout(() => {
          setItems((prev) => prev.filter((x) => x.id !== item.id));
        }, item.duration);
      }
    });

    // Safety net: route any stray window.alert() into an in-site flash card
    // instead of a blocking Chrome "localhost:5173 says..." popup.
    const originalAlert = window.alert;
    window.alert = (msg) => {
      showFlash(msg, inferFlashType(msg), 5500);
    };

    return () => {
      unsubscribe();
      window.alert = originalAlert;
    };
  }, []);

  const dismiss = (id) => {
    setItems((prev) => prev.filter((x) => x.id !== id));
  };

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-4 right-4 z-[9999] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 pointer-events-none"
    >
      {items.map((item) => {
        const cfg = VARIANT_STYLES[item.type] || VARIANT_STYLES.info;
        const Icon = cfg.Icon;
        return (
          <div
            key={item.id}
            role="alert"
            className={`pointer-events-auto relative overflow-hidden rounded-xl border shadow-2xl backdrop-blur-md transition-all ${cfg.wrap}`}
          >
            <div className="flex items-start gap-3 p-4 pr-10">
              <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${cfg.icon}`} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wider opacity-70">{cfg.title}</p>
                <p className="mt-0.5 text-sm font-medium leading-snug break-words">{item.message}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-lg opacity-60 hover:opacity-100 hover:bg-black/5 dark:hover:bg-white/10 transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className={`h-1 w-full ${cfg.bar}`} />
          </div>
        );
      })}
    </div>
  );
}
