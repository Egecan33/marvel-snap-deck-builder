# Collection browser

The owner wants to browse the full collection, sort and filter cards, and click cards to update ownership. Unowned cards should be greyed out. The existing project decision says to skip brainstorming questions and choose sensible defaults.

## Approach

Use a dedicated, unscored catalog endpoint and filter the released card catalog locally. Reusing the deck browser would unnecessarily score cards and couple collection management to deck legality and owned-only settings. Server-side filtering is unnecessary for the current catalog size.

## Behavior

- The collection page leads with an image grid of all released cards, including when owned-only building is enabled.
- Search names and card text; combine ownership (all/owned/missing), energy cost and series filters. Sort names, costs, power and series, with ascending/descending choices.
- Show 60 cards per page with counts and previous/next controls. Filter changes return to page one.
- Clicking a card adds or removes that single card. Missing art stays usable through the existing CardArt fallback. Unowned artwork is grey, with an explicit Add label; owned cards display a check and Owned label.
- Mutations persist through the existing SQLite collection and invalidate its cache. Disable collection mutations while saving to prevent stale summaries, show progress and report failures without changing ownership locally.
- Preserve imports, per-series bulk toggles, clearing, and the owned-only setting. Keep existing user edits to layout.tsx.
- No game rules or engine contracts change; catalog values come from synced data.

## Verification

API tests cover the complete released catalog independent of settings; single-card add/remove, idempotence, invalid payloads and cache refresh. Browser tests cover clicking and persistence, grey artwork, filtering/sorting/pagination, and failure recovery against a copied database. Run typecheck and the full unit suite.
