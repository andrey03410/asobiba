import type { SortingView } from "@asobiba/game-sorting";
import type { YomifudaView } from "@asobiba/game-yomifuda";
import { type AssetRef, collectAssetRefs } from "@asobiba/sdk";

/** Only renderer-owned media containers. Answers can contain arbitrary field IDs,
 * including `asset`, so scanning an entire view would turn player input into ACL. */
export function quizorMediaRefs(view: unknown) {
  if (!view || typeof view !== "object") return [];
  const shown = view as { blocks?: unknown; preload?: unknown; fields?: unknown; reveal?: unknown; history?: unknown; roundVisual?: { background?: { asset?: unknown } } };
  const history = Array.isArray(shown.history) ? shown.history.map(entry => {
    if (!entry || typeof entry !== "object") return {};
    const item = entry as { blocks?: unknown; fields?: unknown; reveal?: unknown };
    return { blocks: item.blocks, fields: item.fields, reveal: item.reveal };
  }) : [];
  const background = shown.roundVisual?.background?.asset;
  // A round visual comes from the current safe view. Read its known background slot,
  // rather than scanning rules, arbitrary view data or unknown visual properties.
  const roundVisual = typeof background === "string" ? { background: { asset: background } } : undefined;
  return collectAssetRefs({ visual: { blocks: shown.blocks, preload: shown.preload, fields: shown.fields, reveal: shown.reveal, history, roundVisual } });
}

/** Whitelist only card image slots of the viewer-safe projection, never rules or raw state. */
export function yomifudaMediaRefs(view: unknown) {
  if (!view || typeof view !== "object") return [];
  const shown = view as Partial<YomifudaView>;
  const cards = [
    ...(shown.hand ?? []),
    ...(shown.table ?? []).flatMap(item => item.hidden === false ? [item.card] : []),
    ...(shown.phase === "finished" ? shown.finalDeck ?? [] : []),
  ];
  return collectAssetRefs({ visual: { images: cards.map(card => card.image) } });
}

/** Portraits of the current round and, after the match, of the finale. Never the pool. */
export function sortingMediaRefs(view: unknown) {
  if (!view || typeof view !== "object") return [];
  const shown = view as Partial<SortingView>;
  const people = [
    ...(shown.items ?? []),
    ...(shown.finale?.blocks ?? []).flatMap((block) => [
      ...block.leaders.flatMap((leader) => leader.items),
      ...(block.tiers ?? []).flatMap((tier) => tier.items),
      ...(block.contested?.item ? [block.contested.item] : []),
    ]),
  ];
  return collectAssetRefs({ visual: { images: people.map((person) => person.image) } });
}

const VIEW_REFS: Record<string, (view: unknown) => AssetRef[]> = { quizor: quizorMediaRefs, yomifuda: yomifudaMediaRefs, sorting: sortingMediaRefs };

/** Media of a viewer-safe projection for games with hidden media; null — the game keeps all media in its config. */
export function viewMediaRefs(gameId: string, view: unknown): AssetRef[] | null {
  const refs = Object.hasOwn(VIEW_REFS, gameId) ? VIEW_REFS[gameId] : undefined;
  return refs ? refs(view) : null;
}
export const hasViewMedia = (gameId: string) => Object.hasOwn(VIEW_REFS, gameId);
