import { loadCardDb } from '@/server/carddb';
import { cardView } from '@/server/context';
import { handle, json } from '@/server/http';

export const dynamic = 'force-dynamic';

/** Collection management always shows the full released pool, independent of deck gates. */
export const GET = () => handle(() => json({
  cards: loadCardDb().released().map(cardView).sort((a, b) => a.name.localeCompare(b.name, 'en') || a.defId.localeCompare(b.defId)),
}));
