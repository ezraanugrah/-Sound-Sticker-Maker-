"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { canEncodeOpus } from "@/lib/audio";
import { isAndroidApp } from "@/lib/bridge";
import { canEncodeWebp } from "@/lib/sticker";
import { countStickers, packsWithDefault, type PackRecord } from "@/lib/store";
import { t } from "@/lib/strings";
import Collection from "./Collection";
import Editor from "./Editor";
import { Notice } from "./ui";

type Tab = "create" | "stickers";

function Logo() {
  return (
    <svg viewBox="0 0 64 64" className="size-9 flex-none" aria-hidden>
      <rect width="64" height="64" rx="16" fill="#8B5CF6" />
      <path d="M17 26h8l11-9v30l-11-9h-8z" fill="#fff" />
      <path d="M42 24a11 11 0 0 1 0 16" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>("create");
  // Each tab is its own page: opening one starts at its top, not wherever the other was scrolled to.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);
  const [platform, setPlatform] = useState<"web" | "android" | null>(null);
  const [support, setSupport] = useState({ webp: true, opus: true });
  const [packs, setPacks] = useState<PackRecord[]>([]);
  const [total, setTotal] = useState(0);
  const [activePack, setActivePack] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [storageBroken, setStorageBroken] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setPacks(await packsWithDefault());
      setTotal(await countStickers());
      setRefreshKey((n) => n + 1);
    } catch {
      setStorageBroken(true);
    }
  }, []);

  useEffect(() => {
    setPlatform(isAndroidApp() ? "android" : "web");
    const webp = canEncodeWebp();
    setSupport({ webp, opus: true });
    void canEncodeOpus().then((opus) => setSupport({ webp, opus }));
    void refresh();
  }, [refresh]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "create", label: t.tabs.create },
    { id: "stickers", label: total > 0 ? `${t.tabs.stickers} (${total})` : t.tabs.stickers },
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
      {/* One row on every screen: on a narrow phone the name is only read out, the logo and the tabs stay side by side. */}
      <header className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 bg-canvas px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Logo />
          <h1 className="sr-only whitespace-nowrap text-[17px] font-bold tracking-tight min-[480px]:not-sr-only">{t.appName}</h1>
        </div>
        <nav className="flex rounded-2xl bg-surface p-1" aria-label={t.appName}>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={tab === item.id ? "page" : undefined}
              data-testid={`tab-${item.id}`}
              onClick={() => setTab(item.id)}
              className={`min-h-10 whitespace-nowrap rounded-xl px-3.5 text-sm font-semibold transition sm:px-4 ${tab === item.id ? "bg-brand text-white" : "text-muted hover:text-fg"}`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 pt-2">
        {storageBroken && <Notice tone="warn" className="mb-4">{t.unsupported.storage}</Notice>}
        {/* Kept laid out, only out of sight, while the other tab is shown: stickers that are being made take their
            pictures from the editor's video, and a video that is not laid out stops giving pictures. */}
        <div className={tab === "create" ? "" : "pointer-events-none invisible fixed left-0 top-0 h-px w-full overflow-hidden"} aria-hidden={tab !== "create"}>
          <Editor
            active={tab === "create"}
            canWebp={support.webp}
            canOpus={support.opus}
            packs={packs}
            onSaved={refresh}
            onOpenPack={(packId) => {
              setActivePack(packId);
              setTab("stickers");
              window.scrollTo({ top: 0 });
            }}
          />
        </div>
        {tab === "stickers" && (
          <Collection platform={platform} packs={packs} activeId={activePack} onActive={setActivePack} onChanged={refresh} onCreate={() => setTab("create")} refreshKey={refreshKey} />
        )}
      </main>

      <footer className="mt-8 flex items-start justify-center gap-2 text-center text-xs leading-relaxed text-muted">
        <ShieldCheck size={14} className="mt-0.5 flex-none text-success" />
        <p>{t.footer}</p>
      </footer>
    </div>
  );
}
