import { Download } from "lucide-react";
import { ANDROID_APP_URL } from "@/lib/bridge";
import { t } from "@/lib/strings";

/**
 * "Unduh Aplikasi": the app for Android (.apk) and for iPhone (.ipa), as the project owner asked on 18 Dec 2026. There
 * is no iPhone app yet: an iPhone only installs apps from the App Store, which needs an Apple developer account and
 * Xcode, so the .ipa choice says it is not there yet instead of leading nowhere.
 */
export default function GetApp({ testId }: { testId?: string }) {
  return (
    <div className="mt-3 grid grid-cols-1 gap-2" data-testid={testId}>
      <p className="text-sm font-semibold text-fg">{t.getApp.title}</p>
      <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
        <a href={ANDROID_APP_URL} target="_blank" rel="noreferrer" data-testid="get-apk" className="flex min-h-12 items-center gap-3 rounded-2xl bg-surface-2 px-4 py-2 text-fg hover:bg-line">
          <Download size={18} className="flex-none" />
          <span className="grid text-left leading-tight">
            <span className="font-semibold">{t.getApp.apk}</span>
            <span className="text-xs text-muted">{t.getApp.apkName}</span>
          </span>
        </a>
        <div aria-disabled="true" title={t.getApp.ipaLater} data-testid="get-ipa" className="flex min-h-12 cursor-not-allowed items-center gap-3 rounded-2xl border border-line px-4 py-2 text-muted">
          <Download size={18} className="flex-none opacity-50" />
          <span className="grid text-left leading-tight">
            <span className="font-semibold">{t.getApp.ipa}</span>
            <span className="text-xs">
              {t.getApp.ipaName} · {t.getApp.ipaLater}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
