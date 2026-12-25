import { told, type PlayerActionForm, type PlayerGuide, type PlayerOutcome, type PlayerState } from "@asobiba/sdk";
import { LINE_NAMES, LINES, taken, type Choice } from "./choices";
import type { PlayedRound, PublicItem } from "./finale";
import type { SortingView } from "./game";
import type { SortingRules } from "./rules";

export function sortingGuide(rules: SortingRules): PlayerGuide {
  const modes = new Set(rules.blocks.map((block) => block.mode));
  return {
    state: {
      phase: "choose — все выбирают, countdown и reveal — раскрытие, review — таблица открыта, finale — итоги вечера",
      round: "номер раунда", totalRounds: "всего раундов",
      task: "вопрос или задание раунда",
      mode: "sort — разложить по категориям, pick — выбрать лучших, line — забрать линию сетки 3×3",
      categories: "категории раунда; one: true — в неё помещается только одна карточка",
      items: "карточки раунда: item — код для хода, имя, произведение, kind, картинка для agent_media. В режиме line они стоят в сетке 3×3 по порядку, слева направо и сверху вниз",
      mine: "ваш последний выбор",
      players: "кто готов и кто на связи",
      choices: "что выбрал каждый; открывается вместе с таблицей раунда",
      finale: "итоги вечера: любимцы и чем они отличились",
    },
    actions: {
      ...(modes.has("sort") ? { sort: "Разложить каждую карточку раунда ровно один раз: placements — список пар item и category. В категорию с one: true помещается только одна карточка." } : {}),
      ...(modes.has("pick") ? { pick: "Выбрать карточки без повторов. order — их коды; в топе порядок означает места, первая карточка на первом." } : {}),
      ...(modes.has("line") ? { line: "Забрать одну линию сетки, остальные шесть карточек теряются. line — номер линии." } : {}),
    },
    outcome: { name: "какая это линия", cards: "карточки, которые вы заберёте" },
    hidden: ["Выбор остальных до раскрытия. Карточки и вопросы следующих раундов."],
    strategy: [
      "Победителя нет: игра сравнивает вкусы. Выбирайте как живой участник, с ясным вкусом, и держитесь его весь вечер.",
      "Вспомните каждого персонажа или произведение по имени и названию и судите по вопросу раунда, а не по порядку карточек.",
      "agent_brief отдаёт history: что выбирали другие в открытых раундах. По ней видно их вкусы.",
    ],
  };
}

const label = (item: PublicItem) => item.name === item.title || !item.title ? item.name : `${item.name} (${item.title})`;

function choiceText(choice: Choice, items: PublicItem[], categories?: { id: string; label: string }[]): string | Record<string, string> {
  const name = (id: string) => label(items.find((item) => item.id === id)!);
  if (choice.mode === "sort") return Object.fromEntries(items.map((item) =>
    [label(item), categories?.find((c) => c.id === choice.placement[item.id])?.label ?? "не выбрано"]));
  const cards = taken(choice, items.map((item) => item.id)).map(name);
  if (!cards.length) return "не выбрано";
  return choice.mode === "line" ? `${LINE_NAMES[choice.line!]}: ${cards.join(", ")}` : cards.join(", ");
}

export function sortingState(view: SortingView, seat: number): PlayerState {
  const block = view.block, categories = block.mode === "sort" ? block.categories : undefined;
  const own = view.mine && taken(view.mine, view.items.map((item) => item.id)).length ? choiceText(view.mine, view.items, categories) : null;
  return {
    phase: view.phase, deadline: view.choiceEndsAt,
    ...told({
      round: view.round, totalRounds: view.totalRounds,
      ...(view.phase === "finale" ? {} : {
        task: view.title, mode: block.mode,
        categories: categories?.map((c) => told({ category: c.id, label: c.label, one: c.capacity === "one" || null })),
        items: view.items.map((item) => told({ item: item.id, name: item.name, title: item.title, kind: item.kind, imageAsset: "asset" in item.image ? item.image.asset : null })),
        mine: own,
      }),
      players: view.players.map((player) => ({ ...player, ...(player.seat === seat ? { you: true } : {}) })),
      choices: view.table?.map((choice, i) => ({ seat: i, choice: choiceText(choice, view.items, categories) })),
      finale: view.finale?.blocks.map((b) => ({ title: b.title, leaders: b.leaders.map((l) => told({ label: l.label, items: l.items.map(label), note: l.note })) })),
    }),
  };
}

/** A line round is a list of ready moves; the others are filled in by the player. */
export function sortingActions(view: SortingView, seat: number): PlayerActionForm[] {
  if (view.seat !== seat || view.phase !== "choose" || view.players[seat]?.ready) return [];
  const ids = view.items.map((item) => item.id), block = view.block, round = view.round;
  if (block.mode === "line") return LINES.map((_, line) => ({ type: "line", fields: { round, line, ready: true } }));
  if (block.mode === "pick") return [{ type: "pick", description: `${view.title}. Выберите карточек: ${block.pick}, без повторов.${block.ordered && block.pick > 1 ? " Порядок — это места, первая карточка на первом." : ""}`,
    fields: { round, order: { type: "array", minItems: block.pick, maxItems: block.pick, uniqueItems: true, items: { enum: ids } }, ready: true } }];
  return [{ type: "sort", description: "Разложите каждую карточку раунда ровно один раз." + (block.reveal === "category" ? " Все категории one: true должны быть заполнены, в остальные идут только лишние карточки." : ""),
    fields: { round, placements: { type: "array", minItems: ids.length, maxItems: ids.length, items: { type: "object", additionalProperties: false,
      required: ["item", "category"], properties: { item: { enum: ids }, category: { enum: block.categories.map((c) => c.id) } } } } } }];
}

export function sortingOutcome(view: SortingView, _seat: number, move: PlayerActionForm): PlayerOutcome | null {
  const line = move.type === "line" ? LINES[Number(move.fields?.line)] : undefined;
  return line ? { name: LINE_NAMES[Number(move.fields!.line)]!, cards: line.map((i) => label(view.items[i]!)).join(", ") } : null;
}

/** Tables the whole company has already seen. */
export function sortingHistory(rounds: PlayedRound[], blocks: SortingRules["blocks"]): unknown[] {
  return rounds.map((round) => {
    const block = blocks[round.block]!;
    return { task: round.title, choices: round.choices.map((choice, seat) => ({ seat, choice: choiceText(choice, round.items, block.mode === "sort" ? block.categories : undefined) })) };
  });
}
