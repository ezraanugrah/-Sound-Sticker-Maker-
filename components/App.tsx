"use client";

import { useCallback, useEffect, useState } from "react";
import { Languages, ShieldCheck } from "lucide-react";
import { canEncodeOpus } from "@/lib/audio";
import { isAndroidApp } from "@/lib/bridge";
import { canEncodeWebp } from "@/lib/sticker";
import { countStickers, packsWithDefault, type PackRecord } from "@/lib/store";
import { LANGUAGES, preferredLanguage, rememberLanguage, setLanguage, t, type Language } from "@/lib/strings";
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
  // Unknown until the page runs on the device: the saved choice and the device's language are only readable there.
  const [language, setShownLanguage] = useState<Language | null>(null);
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

  const showLanguage = useCallback((next: Language) => {
    setLanguage(next);
    document.documentElement.lang = next;
    // Every part of the screen is drawn again from here down, so all of it changes language at once.
    setShownLanguage(next);
  }, []);

  useEffect(() => {
    // Before anything is created, so the first pack gets its name in the right language.
    showLanguage(preferredLanguage());
    setPlatform(isAndroidApp() ? "android" : "web");
    const webp = canEncodeWebp();
    setSupport({ webp, opus: true });
    void canEncodeOpus().then((opus) => setSupport({ webp, opus }));
    void refresh();
  }, [refresh, showLanguage]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "create", label: t.tabs.create },
    { id: "stickers", label: total > 0 ? `${t.tabs.stickers} (${total})` : t.tabs.stickers },
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
      <header className="sticky top-0 z-20 -mx-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-canvas px-4 py-3">
        <div className="flex items-center gap-2.5">
          <Logo />
          <h1 className="whitespace-nowrap text-[17px] font-bold tracking-tight">{t.appName}</h1>
        </div>
        <nav className={`flex rounded-2xl bg-surface p-1 ${language ? "" : "invisible"}`} aria-label={t.appName}>
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={tab === item.id ? "page" : undefined}
              data-testid={`tab-${item.id}`}
              onClick={() => setTab(item.id)}
              className={`min-h-10 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition ${tab === item.id ? "bg-brand text-white" : "text-muted hover:text-fg"}`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className={`flex-1 pt-2 ${language ? "" : "invisible"}`}>
        {storageBroken && <Notice tone="warn" className="mb-4">{t.unsupported.storage}</Notice>}
        <div className={tab === "create" ? "" : "hidden"}>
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

      <footer className={`mt-8 grid grid-cols-1 justify-items-center gap-2 text-xs text-muted ${language ? "" : "invisible"}`}>
        <div className="flex items-start justify-center gap-2 text-center leading-relaxed">
          <ShieldCheck size={14} className="mt-0.5 flex-none text-success" />
          <p>{t.footer}</p>
        </div>
        <div className="flex items-center gap-1" role="group" aria-label={t.language}>
          <Languages size={14} className="mr-1 flex-none" aria-hidden />
          {(Object.keys(LANGUAGES) as Language[]).map((code) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={language === code}
              data-testid={`language-${code}`}
              onClick={() => {
                rememberLanguage(code);
                showLanguage(code);
              }}
              className={`min-h-10 rounded-xl px-3 text-sm font-semibold transition ${language === code ? "bg-surface text-fg" : "hover:text-fg"}`}
            >
              {LANGUAGES[code].name}
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}
