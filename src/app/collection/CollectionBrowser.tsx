'use client';

import { useMemo, useState } from 'react';
import { CardArt } from '../components/card';
import type { CardView, CollectionSummary } from '../lib/api';

const PAGE_SIZE = 60;
type Sort = 'name-asc' | 'name-desc' | 'cost-asc' | 'cost-desc' | 'power-desc' | 'power-asc' | 'series-asc' | 'series-desc';
const DEFAULT_FILTERS = { q: '', ownership: 'all', series: '', costs: [] as number[], sort: 'name-asc' as Sort };
const fold = (text: string) => text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function CollectionBrowser({ cards, summary, busy, pendingId, onToggle }: {
  cards: CardView[];
  summary: CollectionSummary;
  busy: boolean;
  pendingId: string | null;
  onToggle: (card: CardView, owned: boolean) => void;
}) {
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [page, setPage] = useState(0);
  const owned = useMemo(() => new Set(summary.ownedIds), [summary.ownedIds]);
  const costs = useMemo(() => [...new Set(cards.map((c) => Math.min(c.cost, 7)))].sort((a, b) => a - b), [cards]);
  const set = (patch: Partial<typeof filters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(0);
  };
  const filtered = useMemo(() => {
    const q = fold(filters.q.trim());
    const rows = cards.filter((c) =>
      (!q || fold(`${c.name} ${c.text}`).includes(q)) &&
      (filters.ownership === 'all' || owned.has(c.defId) === (filters.ownership === 'owned')) &&
      (filters.series === '' || c.series === Number(filters.series)) &&
      (!filters.costs.length || filters.costs.includes(Math.min(c.cost, 7))),
    );
    const [field, direction] = filters.sort.split('-');
    const sign = direction === 'desc' ? -1 : 1;
    return rows.sort((a, b) => {
      const primary = field === 'name' ? a.name.localeCompare(b.name, 'en')
        : field === 'cost' ? a.cost - b.cost
          : field === 'power' ? a.power - b.power : a.series - b.series;
      return primary * sign || a.name.localeCompare(b.name, 'en') || a.defId.localeCompare(b.defId);
    });
  }, [cards, filters, owned]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages - 1);
  const start = currentPage * PAGE_SIZE;
  const visible = filtered.slice(start, start + PAGE_SIZE);
  const hasFilters = filters.q !== '' || filters.ownership !== 'all' || filters.series !== '' || filters.costs.length > 0;

  return (
    <section aria-label="Browse collection" className="mt-6">
      <div className="rounded-xl border border-line bg-panel p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-60 flex-1 text-[0.8rem] text-muted">
            Search collection
            <input className="field mt-1 block w-full" style={{ height: 44 }} type="search" value={filters.q} onChange={(e) => set({ q: e.target.value })} placeholder="Card name or ability text…" />
          </label>
          <label className="text-[0.8rem] text-muted">
            Ownership
            <select className="field mt-1 block" style={{ height: 44 }} value={filters.ownership} onChange={(e) => set({ ownership: e.target.value })}>
              <option value="all">All cards</option>
              <option value="owned">Owned</option>
              <option value="missing">Not owned</option>
            </select>
          </label>
          <label className="text-[0.8rem] text-muted">
            Series
            <select className="field mt-1 block" style={{ height: 44 }} value={filters.series} onChange={(e) => set({ series: e.target.value })}>
              <option value="">All series</option>
              {summary.bySeries.map((s) => <option key={s.series} value={s.series}>{s.label}</option>)}
            </select>
          </label>
          <label className="text-[0.8rem] text-muted">
            Sort collection
            <select className="field mt-1 block" style={{ height: 44 }} value={filters.sort} onChange={(e) => set({ sort: e.target.value as Sort })}>
              <option value="name-asc">Name: A–Z</option><option value="name-desc">Name: Z–A</option>
              <option value="cost-asc">Cost: low to high</option><option value="cost-desc">Cost: high to low</option>
              <option value="power-desc">Power: high to low</option><option value="power-asc">Power: low to high</option>
              <option value="series-asc">Series: low to high</option><option value="series-desc">Series: high to low</option>
            </select>
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by energy cost">
          <span className="mr-1 text-[0.8rem] text-muted">Energy</span>
          {costs.map((cost) => (
            <button key={cost} type="button" className="chip min-h-11 min-w-11 justify-center" aria-label={`${cost === 7 ? '7+' : cost} energy`} aria-pressed={filters.costs.includes(cost)} onClick={() => set({ costs: filters.costs.includes(cost) ? filters.costs.filter((n) => n !== cost) : [...filters.costs, cost] })}>
              {cost === 7 ? '7+' : cost}
            </button>
          ))}
          {hasFilters && <button type="button" className="btn btn-quiet ml-auto min-h-11" onClick={() => set(DEFAULT_FILTERS)}>Reset filters</button>}
        </div>
      </div>

      <div className="my-4 flex items-center justify-between gap-4 text-[0.85rem]">
        <p className="text-muted" role="status" data-testid="collection-results">{filtered.length ? `${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)}` : '0'} of {filtered.length} matching cards</p>
        <p className="text-muted" aria-live="polite">{busy ? 'Saving collection…' : 'Changes save automatically'}</p>
      </div>

      <div className="grid grid-cols-4 gap-3 lg:grid-cols-6 xl:grid-cols-8" aria-busy={busy}>
        {visible.map((card) => {
          const isOwned = owned.has(card.defId);
          return (
            <button
              type="button" key={card.defId} data-testid="collection-card" data-id={card.defId} data-name={card.name} data-cost={card.cost} data-series={card.series}
              aria-pressed={isOwned} aria-label={`${isOwned ? 'Remove' : 'Add'} ${card.name} ${isOwned ? 'from' : 'to'} collection`}
              title={`${card.name} · ${card.seriesLabel}\n${card.text}\nClick to ${isOwned ? 'remove from' : 'add to'} your collection`}
              disabled={busy} onClick={() => onToggle(card, !isOwned)}
              className={`group min-w-0 cursor-pointer rounded-xl border bg-panel pb-3 text-left transition-colors motion-reduce:transition-none disabled:cursor-wait ${isOwned ? 'border-nov-variant/60 hover:border-nov-variant' : 'border-line hover:border-muted'}`}
            >
              <div data-testid="collection-art" style={{ filter: isOwned ? 'none' : 'grayscale(1)', opacity: isOwned ? 1 : 0.55 }}><CardArt card={card} id={card.defId} /></div>
              <div className="px-3">
                <span className="block truncate font-semibold" title={card.name}>{card.name}</span>
                <span className="block truncate text-[0.75rem] text-muted">{card.seriesLabel}</span>
                <span className={`mt-2 block text-[0.8rem] font-semibold ${isOwned ? 'text-nov-variant' : 'text-muted group-hover:text-text'}`}>
                  {pendingId === card.defId ? 'Saving…' : isOwned ? '✓ Owned' : '+ Add to collection'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
      {filtered.length === 0 && (
        <div className="rounded-xl border border-dashed border-line p-12 text-center">
          <p className="font-semibold">No cards match your filters.</p>
          <p className="mt-1 text-muted">Try another search or reset the filters to see your full collection.</p>
        </div>
      )}
      <nav aria-label="Collection pages" data-testid="collection-pagination" className="mt-5 flex items-center justify-center gap-4">
        <button type="button" className="btn min-h-11" aria-label="Previous page" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>Previous</button>
        <span className="text-[0.85rem] text-muted">Page {currentPage + 1} of {pages}</span>
        <button type="button" className="btn min-h-11" aria-label="Next page" disabled={currentPage + 1 >= pages} onClick={() => setPage(currentPage + 1)}>Next</button>
      </nav>
    </section>
  );
}
