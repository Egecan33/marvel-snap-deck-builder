'use client';

import { useEffect, useRef, useState } from 'react';
import { useNotify, useStatus } from '../components/Shell';
import { clearCollection, getCollection, getCollectionCards, getSettings, importCollection, setCollectionCard, setSeries, updateSettings, type CardView, type CollectionSummary, type Settings } from '../lib/api';
import { errText, isAbort } from '../lib/ui';
import { CollectionBrowser } from './CollectionBrowser';

export default function CollectionPage() {
  const notify = useNotify();
  const { refresh } = useStatus();
  const [sum, setSum] = useState<CollectionSummary | null>(null);
  const [cards, setCards] = useState<CardView[] | null>(null);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [settingsBusy, setSettingsBusy] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [report, setReport] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const saving = useRef(false);

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([getCollection(ctrl.signal), getCollectionCards(ctrl.signal)]).then(([summary, catalog]) => {
      setSum(summary);
      setCards(catalog.cards);
    }, (e) => !isAbort(e) && setLoadError(errText(e)));
    getSettings(ctrl.signal).then((r) => setSettings(r.settings), (e) => !isAbort(e) && notify.error(e));
    return () => ctrl.abort();
  }, [notify]);

  // Serialize all collection mutations: a late summary must never overwrite a newer update.
  const save = async (action: () => Promise<CollectionSummary>, cardId: string | null = null) => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setPendingId(cardId);
    try {
      setSum(await action());
      void refresh();
    } catch (e) {
      notify.error(e);
    } finally {
      saving.current = false;
      setBusy(false);
      setPendingId(null);
    }
  };

  const run = (mode: 'add' | 'replace') => save(async () => {
    setReport(null);
    const r = await importCollection(text, mode);
    setReport(`Read as ${r.kind}: ${r.added} cards added.${r.unresolved.length ? ` Not recognised (${r.unresolved.length}): ${r.unresolved.slice(0, 30).join(', ')}${r.unresolved.length > 30 ? '…' : ''}` : ''}`);
    return r.summary;
  });

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try { setText(await f.text()); } catch (e) { notify.error(e); }
  };

  return (
    <div className="mx-auto max-w-[1500px] p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="display text-[2.2rem] leading-none">Collection</h1>
          <p className="mt-2 max-w-[75ch] text-[0.88rem] text-muted">Browse every released card. Click to add or remove it from your collection. Grey cards are not owned.</p>
        </div>
        {sum && <div className="text-right" data-testid="collection-count" aria-live="polite">
          <p><b className="display text-[1.8rem] text-nov-variant">{sum.owned}</b> <span className="text-muted">owned · {sum.released - sum.owned} missing</span></p>
          <p className="text-[0.8rem] text-muted">{sum.owned} of {sum.released} released cards</p>
        </div>}
      </header>

      {settings && (
        <label className="mt-4 flex min-h-11 items-center gap-2 text-[0.9rem]">
          <input type="checkbox" checked={settings.ownedOnly} disabled={settingsBusy} data-testid="owned-only" onChange={async (e) => {
            const ownedOnly = e.target.checked;
            setSettingsBusy(true);
            try { setSettings((await updateSettings({ ownedOnly })).settings); } catch (err) { notify.error(err); } finally { setSettingsBusy(false); }
          }} />
          Build and browse with owned cards only by default
          <span className="text-[0.8rem] text-muted">(Your collection below always shows all cards.)</span>
        </label>
      )}

      {loadError ? <div role="alert" className="mt-6 rounded-xl border border-r-low bg-panel p-6">
        <p>Could not load the collection: {loadError}</p>
        <button type="button" className="btn mt-3" onClick={() => window.location.reload()}>Try again</button>
      </div> : sum && cards ? <CollectionBrowser cards={cards} summary={sum} busy={busy} pendingId={pendingId} onToggle={(card, owned) => { void save(async () => (await setCollectionCard(card.defId, owned)).summary, card.defId); }} />
        : <p role="status" className="py-12 text-center text-muted">Loading collection…</p>}

      <div className="mt-10 grid gap-8 border-t border-line pt-8 lg:grid-cols-[minmax(0,1fr)_460px]">
        <section aria-label="Import collection">
          <h2 className="display text-[1.4rem]">Import cards</h2>
          <p className="mt-1 max-w-[75ch] text-[0.85rem] text-muted">Add many cards at once: paste deck codes or a card list, or load a copy of the game&apos;s collection state file.</p>
          <textarea className="field mt-4 w-full" style={{ height: 160 }} value={text} onChange={(e) => setText(e.target.value)} placeholder="Deck codes, a card list (one name per line) or the state file contents" aria-label="Collection input" data-testid="collection-text" />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="btn btn-quiet relative min-h-11 cursor-pointer">
              Load a file
              <input type="file" aria-label="Load a collection file" className="absolute inset-0 w-full cursor-pointer opacity-0" disabled={busy} onChange={(e) => { void onFile(e.target.files?.[0]); }} />
            </label>
            <span className="flex-1" />
            <button type="button" className="btn min-h-11" disabled={busy || !sum || !text.trim()} onClick={() => { void run('replace'); }}>Replace collection</button>
            <button type="button" className="btn btn-primary min-h-11" disabled={busy || !sum || !text.trim()} onClick={() => { void run('add'); }} data-testid="collection-add">Add to collection</button>
          </div>
          {report && <p role="status" className="mt-3 max-w-[80ch] text-[0.85rem]" data-testid="collection-report">{report}</p>}
        </section>

        <section aria-label="By series">
          <h2 className="display text-[1.4rem]">By series</h2>
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-panel" data-testid="series-list">
            {sum?.bySeries.map((s) => (
              <li key={s.series} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-24 shrink-0 font-semibold">{s.label}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded bg-line"><span className="block h-full bg-nov-variant" style={{ width: `${s.total ? (s.owned / s.total) * 100 : 0}%` }} /></span>
                <span className="w-16 text-right text-[0.85rem] text-muted">{s.owned} / {s.total}</span>
                <button type="button" className="btn btn-sm min-h-11" disabled={busy} onClick={() => { void save(async () => (await setSeries(s.series, s.owned < s.total)).summary); }}>{s.owned < s.total ? 'Own all' : 'Own none'}</button>
              </li>
            ))}
          </ul>
          {sum && sum.owned > 0 && <button type="button" className="btn btn-quiet mt-3 min-h-11" disabled={busy} onClick={() => {
            if (window.confirm('Remove every card from the collection?')) void save(clearCollection);
          }}>Clear collection</button>}
        </section>
      </div>
    </div>
  );
}
