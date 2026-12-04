import { BrandIcon } from "~/components/ui/BrandIcon";
import { Icon } from "~/components/ui/Icon";
import { APP_STORE_URL, PLAY_STORE_URL } from "./store-links";

const BUTTON =
  "flex items-center gap-3 rounded-2xl bg-primary px-5 py-3.5 transition-all hover:bg-primary-hover active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/** The App Store and Google Play buttons, stacked, or side by side from `sm` with `row`. */
export function StoreButtons({ row = false }: { row?: boolean }) {
  return (
    <div className={`flex flex-col gap-3 ${row ? "sm:flex-row" : ""}`}>
      <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className={`${BUTTON} ${row ? "sm:flex-1" : ""}`}>
        <BrandIcon name="apple" className="h-7 w-7 shrink-0 fill-on-primary" />
        <div className="flex-1 text-left">
          <p className="text-[11px] font-medium text-fg-faint">Download on the</p>
          <p className="text-base font-bold text-on-primary leading-tight">App Store</p>
        </div>
        <Icon name="chevron-right" className="h-4 w-4 text-fg-muted" strokeWidth={2} />
      </a>

      <a href={PLAY_STORE_URL} target="_blank" rel="noopener noreferrer" className={`${BUTTON} ${row ? "sm:flex-1" : ""}`}>
        <BrandIcon name="google-play" className="h-7 w-7 shrink-0" />
        <div className="flex-1 text-left">
          <p className="text-[11px] font-medium text-fg-faint">Get it on</p>
          <p className="text-base font-bold text-on-primary leading-tight">Google Play</p>
        </div>
        <Icon name="chevron-right" className="h-4 w-4 text-fg-muted" strokeWidth={2} />
      </a>
    </div>
  );
}
