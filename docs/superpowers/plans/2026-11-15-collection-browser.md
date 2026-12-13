# Collection Browser Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans for inline execution. Steps use checkbox syntax for tracking.

**Goal:** Browse, filter, sort and click cards to manage collection ownership.

**Architecture:** A released-card catalog endpoint feeds a local image browser. Individual updates share the existing collection mutation route and cache invalidation. The parent page serializes mutations and owns the authoritative summary.

**Tech Stack:** Existing Next.js, React, TypeScript, SQLite, Vitest and Playwright.

**Spec:** docs/superpowers/specs/2026-11-15-collection-browser-design.md

## Global Constraints

- Use synced card data and the existing CardArt and theme tokens.
- Preserve imports, series controls and owned-only defaults; the collection catalog always includes unowned cards.
- Do not modify the existing user change in src/app/layout.tsx.

## Review Focus

- Invalid IDs and non-boolean ownership must fail without changing the collection.
- Repeated updates must be idempotent and refresh the owned cache.
- Owned-only settings must not hide missing cards in collection management.
- Filter changes and removals on the final page must keep pagination valid.
- Failed saves and rapid clicks must not lose ownership updates.

### Task 1: Catalog and single-card mutation

**Files:** src/server/collection.ts, src/app/api/collection/route.ts, src/app/api/collection/cards/route.ts, src/app/lib/api.ts, tests/server/api.test.ts.

**Interfaces:** GET /api/collection/cards returns { cards: CardView[] }; POST /api/collection accepts { defId: string, owned: boolean } and returns { summary: CollectionSummary }.

- [x] Add API tests for catalog completeness and validated, idempotent single-card updates; observe failure.
- [x] Implement catalog and setCollectionCard(defId: unknown, owned: unknown), reusing collection invalidation.
- [x] Run focused API tests.

### Task 2: Collection UI

**Files:** src/app/collection/page.tsx, src/app/collection/CollectionBrowser.tsx, tests/e2e/collection.spec.ts.

**Interfaces:** Browser receives CardView[] and CollectionSummary, busy/pending state and an onToggle(card, owned) callback.

- [x] Add browser tests for persisted clicks, ownership filters, combined cost/series/text filters, sorting, pagination and failed saves; observe missing-grid failure.
- [x] Implement the grid and controls, then integrate serialized updates with imports and bulk controls.
- [x] Run browser tests against a copied database, inspect the rendered page, run pnpm typecheck and pnpm test.
- [x] Review the final diff and record verification in docs/STATUS.md.
