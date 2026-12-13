import { clearCollection, collectionSummary, importCollection, setCollectionCard, setSeries } from '@/server/collection';
import { handle, json, readBody } from '@/server/http';

export const dynamic = 'force-dynamic';

export const GET = () => handle(() => json(collectionSummary()));

/** Import text, toggle one released card, or update an entire series. */
export const POST = (req: Request) =>
  handle(async () => {
    const body = await readBody(req);
    if ('defId' in body) return json({ summary: setCollectionCard(body.defId, body.owned) });
    if ('series' in body) return json({ summary: setSeries(body.series, body.owned) });
    return json(importCollection(body.text, body.mode ?? 'add'));
  });

export const DELETE = () => handle(() => json(clearCollection()));
