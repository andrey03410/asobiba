import { seatMark, textBoard, told, type PlayerActionForm, type PlayerGuide, type PlayerOutcome, type PlayerState } from "@asobiba/sdk";
import { captureTerritory } from "./capture";
import type { JinchiView } from "./game";
import { countPlacements, dimensions, eachPlacement, placementError } from "./placement";
import { diceSides, EMPTY, WALL, type EffectCell, type JinchiRules } from "./rules";

/** Objects listed with coordinates; the rest are still marked on the board. */
const OBJECT_LIMIT = 60;
/** A bigger board is drawn in scale; agent_board shows any part of it cell by cell. */
const FULL_BOARD_CELLS = 10_000;
const OVERVIEW_CELLS = 6_400;
const WINDOW = { width: 60, height: 40 };
/** Moves listed at once. A larger set is thinned evenly and any other cell can still be sent. */
const LIST_LIMIT = 1_200;
/** Cells an outcome page may flood on one request. */
const OUTCOME_BUDGET = 4_000_000;
const EFFECT_MARK: Record<EffectCell["kind"], string> = { cache: "+", trap: "-", reroll: "r", lock: "x", mystery: "?" };
const FLAG = "!";

export function jinchiGuide(rules: JinchiRules): PlayerGuide {
  const { capture, placement, end } = rules;
  // Lobbies created before flags and effects still play with their stored rules.
  const flags = rules.flags ?? { mode: "off" }, effects = rules.effects ?? { cells: [] };
  const [a, b] = diceSides(rules);
  const known = new Set(effects.cells.map((cell) => cell.kind));
  const big = rules.map.width * rules.map.height > FULL_BOARD_CELLS;
  return {
    board: `x — столбец слева направо, y — строка сверху вниз, счёт с нуля. Буква — территория места: A — место 0, B — место 1 и так далее. ${capture.opponents === "except-starts" ? "Строчная буква — защищённая стартовая клетка, её не захватить. " : ""}Точка — свободно, # — стена${flags.mode === "off" ? "" : `, ${FLAG} — флаг`}${known.size ? `. Спецклетки: ${[...known].map((kind) => `${EFFECT_MARK[kind]} — ${{ cache: "тайник", trap: "ловушка", reroll: "запасной бросок", lock: "скованность", mystery: "неизвестная" }[kind]}`).join(", ")}` : ""}.`
      + (big ? " Карта большая и показана в масштабе: один знак — квадрат overviewScale×overviewScale клеток. Точные клетки любого участка отдаёт agent_board." : ""),
    state: {
      yourMark: "ваша буква на карте",
      turnOf: "буква того, кто ходит",
      cycle: "номер круга: за круг ходит каждый оставшийся игрок",
      figure: "выпавшая фигура, ширина×высота без поворота",
      canRotate: "можно ли повернуть фигуру",
      players: "по местам: cells — клетки сейчас, points — очки, если они отличаются от cells: клетки, баланс спецклеток и флаги, flags — захваченные флаги, rerolls — запасные броски, noRotationNext — следующий свой ход без поворота, out — выбыл",
      freeCells: "сколько клеток ещё никому не принадлежит",
      objects: "флаги и спецклетки, которые ещё можно взять, ближайшие к вам: kind, x, y, value",
      moreObjects: "сколько ещё таких объектов дальше; они отмечены на карте",
      events: "что случилось с вашего прошлого хода, по порядку",
      overviewScale: "масштаб карты board",
    },
    actions: {
      roll: `Бросить два кубика d${a} и d${b}.`,
      place: `Поставить выпавший прямоугольник: x, y — левый верхний угол, rotated — повернуть. Он целиком лежит на карте, не накрывает стены${placement.overlapOwn ? " и чужие клетки, свои накрывать можно, если есть хотя бы одна новая клетка" : ", чужие и свои клетки"}, касается вашей территории ${placement.adjacency === "side" ? "стороной" : "стороной или углом"}. Сразу после постановки срабатывает окружение.`,
      reroll: "Потратить запасной бросок и перебросить оба кубика, не больше раза за ход.",
      "skip-impossible": "Пропустить ход: фигуру некуда поставить. Запасной бросок сохраняется.",
    },
    outcome: {
      size: "ширина×высота фигуры с учётом поворота",
      placed: "новых клеток под фигурой",
      captured: "клеток, которые заберёт окружение",
      zone: "в каких пределах лежат эти клетки",
      enemy: "сколько из них сейчас чужие",
      out: "буквы игроков, которые потеряют все клетки и выбудут",
      flags: "сколько флагов возьмёт ход",
      effects: "известные спецклетки, которые возьмёт ход",
      mystery: "сколько неизвестных клеток возьмёт ход; их исход случаен",
      points: "ваши очки после хода без учёта неизвестных клеток",
      unknown: "что нельзя посчитать заранее",
      error: "почему сюда поставить нельзя",
    },
    hidden: [
      "Будущие броски всех игроков и ответы соперников.",
      ...(known.has("mystery") ? ["Исход неизвестной клетки. Известны только шансы из правил партии."] : []),
    ],
    strategy: [
      capture.walls
        ? "Окружение: ваши клетки, стены и края делят карту на области. Среди областей, которых касается ваша территория, самая большая остаётся открытой, все меньшие становятся вашими. Поэтому отрезайте карман поменьше, а не пытайтесь обвести всё."
        : "Окружение: область ваша, если из неё нельзя дойти до края карты, не проходя по вашим клеткам. Стены не помогают замкнуть кольцо.",
      capture.diagonal ? `Кольцо замыкает и касание углами${capture.walls ? ", в том числе своей клетки со стеной" : ""}: диагональная линия своих клеток дешевле прямой.` : "Кольцо должно быть сплошным по сторонам: через угол область вытекает.",
      ...(capture.opponents === "all" ? ["Чужие клетки не служат границей: они входят в область и захватываются вместе с ней. Один ход может забрать большую часть карты, поэтому следите, где соперник вот-вот замкнёт линию. Ищите узкие места соперника, где он зажат у края или стены, и проверяйте, не отрежет ли он вас."] : []),
      "В начале тяните линию к середине и к проходам: длинный фронт даёт больше позиций и перекрывает путь соперникам. Заполнять безопасный тыл выгоднее в конце.",
      "Перед ходом представьте следующий бросок: удачная фигура оставляет место и для больших, и для узких прямоугольников. Некуда поставить — ход пропадает.",
      ...(flags.mode === "primary" ? [`Флаги важнее клеток${flags.target ? `: ${flags.target} дают победу сразу` : ""}. Считайте, кто дойдёт до каждого флага раньше.`] : flags.mode === "bonus" ? [`Флаг стоит ${flags.value} очков, сравнивайте крюк к нему с приростом клеток.`] : []),
      ...(effects.cells.length ? ["Спецклетку можно взять и окружением, не наступая фигурой."] : []),
      ...(end.maxRounds ? [`Партия кончится после круга ${end.maxRounds}: ближе к концу берите клетки, а не позицию.`] : []),
    ],
  };
}

function symbols(view: JinchiView): (x: number, y: number) => string {
  const objects = new Map<number, string>();
  for (const cell of view.effects) objects.set(cell.y * view.width + cell.x, EFFECT_MARK[cell.kind]);
  for (const cell of view.flags) objects.set(cell.y * view.width + cell.x, FLAG);
  return (x, y) => {
    const index = y * view.width + x, owner = view.cells[index]!;
    const safe = view.rules.capture.opponents === "except-starts" && view.bases[index]! >= 0;
    return owner >= 0 ? safe ? seatMark(owner).toLowerCase() : seatMark(owner) : owner === WALL ? "#" : objects.get(index) ?? ".";
  };
}

/** One sign per square: an object first, then whatever covers most of it. */
function overview(view: JinchiView, scale: number): string {
  const at = symbols(view);
  return textBoard(Math.ceil(view.width / scale), Math.ceil(view.height / scale), (bx, by) => {
    const count = new Map<string, number>();
    for (let y = by * scale; y < Math.min(view.height, (by + 1) * scale); y++)
      for (let x = bx * scale; x < Math.min(view.width, (bx + 1) * scale); x++) count.set(at(x, y), (count.get(at(x, y)) ?? 0) + 1);
    for (const object of [FLAG, ...Object.values(EFFECT_MARK)]) if (count.has(object)) return object;
    return [...count].reduce((best, entry) => entry[1] > best[1] ? entry : best)[0];
  });
}

export function jinchiBoard(view: JinchiView, x: number, y: number): string {
  const width = Math.min(WINDOW.width, view.width), height = Math.min(WINDOW.height, view.height);
  const left = Math.min(Math.max(0, x), view.width - width), top = Math.min(Math.max(0, y), view.height - height);
  const at = symbols(view);
  return `Участок: x от ${left} до ${left + width - 1}, y от ${top} до ${top + height - 1}. Номера на осях — от угла участка.\n${textBoard(width, height, (dx, dy) => at(left + dx, top + dy))}`;
}

function nearObjects(view: JinchiView, seat: number) {
  const all = [...view.flags.map(({ x, y }) => ({ kind: "flag", x, y })), ...view.effects.map(({ kind, x, y, value }) => ({ kind, x, y, ...(value === undefined ? {} : { value }) }))];
  if (all.length <= OBJECT_LIMIT) return { objects: all };
  let left = view.width, right = 0, top = view.height, bottom = 0;
  view.cells.forEach((owner, i) => { if (owner !== seat) return; const x = i % view.width, y = Math.floor(i / view.width);
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); });
  const distance = ({ x, y }: { x: number; y: number }) => Math.max(left - x, x - right, 0) + Math.max(top - y, y - bottom, 0);
  return { objects: all.sort((a, b) => distance(a) - distance(b)).slice(0, OBJECT_LIMIT), moreObjects: all.length - OBJECT_LIMIT };
}

const RECENT_EVENTS = 24;
export function jinchiState(view: JinchiView, seat: number): PlayerState {
  const own = view.events.findLastIndex((event) => event.seat === seat && (event.type === "place" || event.type === "skip"));
  const recent = view.events.slice(Math.max(0, own)).filter((event) => event.type !== "roll" || event === view.events.at(-1));
  const scale = view.width * view.height > FULL_BOARD_CELLS ? Math.ceil(Math.sqrt(view.width * view.height / OVERVIEW_CELLS)) : 1;
  const locked = (player: number) => view.rotationLocked[player] ?? false;
  return {
    board: scale === 1 ? textBoard(view.width, view.height, symbols(view)) : overview(view, scale),
    ...told({
      yourMark: seatMark(seat), turnOf: view.result ? null : seatMark(view.currentSeat), cycle: view.cycle,
      figure: view.dice && !view.result ? `${view.dice[0]}×${view.dice[1]}` : null,
      canRotate: view.dice && view.currentSeat === seat ? view.canRotate : null,
      players: view.scores.map((cells, player) => told({ seat: player, mark: seatMark(player), cells, points: view.points[player] !== cells ? view.points[player] : null,
        flags: view.flagCounts[player] || null, rerolls: view.rerollCharges[player] || null, noRotationNext: locked(player) || null, out: view.eliminated[player] || null })),
      freeCells: view.area - view.scores.reduce((sum, cells) => sum + cells, 0),
      ...nearObjects(view, seat),
      events: recent.slice(-RECENT_EVENTS).map((event) => `${seatMark(event.seat)}: ${event.text}${event.x === undefined ? "" : ` в x ${event.x}, y ${event.y}`}`),
      overviewScale: scale > 1 ? scale : null,
    }),
  };
}

export function jinchiActions(view: JinchiView, seat: number): PlayerActionForm[] {
  if (view.currentSeat !== seat || !view.canAct) return [];
  if (!view.dice) return [{ type: "roll" }];
  const total = countPlacements(view, seat), step = Math.ceil(total / LIST_LIMIT);
  const places: PlayerActionForm[] = [];
  let index = 0;
  if (total) eachPlacement(view, seat, ({ type, x, y, rotated }) => { if (index++ % step === 0) places.push({ type, fields: { x, y, rotated } }); });
  return [
    ...places,
    ...(step > 1 ? [{ type: "place", description: `Всего допустимых позиций ${total}, готовыми показана каждая ${step}-я. Можно назвать любую другую; проверить её поможет agent_moves с action.`, fields: {
      x: { type: "integer", minimum: 0, maximum: view.width - 1 }, y: { type: "integer", minimum: 0, maximum: view.height - 1 },
      rotated: view.canRotate ? { type: "boolean" } : false,
    } }] : []),
    ...(view.canReroll ? [{ type: "reroll" }] : []),
    ...(view.canSkip ? [{ type: "skip-impossible" }] : []),
  ];
}

export const jinchiMovesPerPage = (view: JinchiView): number => Math.max(8, Math.floor(OUTCOME_BUDGET / (view.width * view.height)));

export function jinchiOutcome(view: JinchiView, seat: number, move: PlayerActionForm): PlayerOutcome | null {
  if (move.type === "roll" || move.type === "reroll") return { unknown: "что выпадет на кубиках" };
  const { x, y, rotated } = move.fields ?? {};
  if (move.type !== "place" || typeof x !== "number" || typeof y !== "number" || typeof rotated !== "boolean") return null;
  const error = placementError(view, seat, x, y, rotated);
  if (error) return { error };
  const [width, height] = dimensions(view, rotated)!;
  const cells = [...view.cells];
  let placed = 0;
  for (let row = y; row < y + height; row++) for (let col = x; col < x + width; col++) {
    const index = row * view.width + col;
    if (cells[index] === EMPTY) placed++;
    cells[index] = seat;
  }
  const { captured, enemies } = captureTerritory({ width: view.width, height: view.height, cells, bases: view.bases, rules: view.rules }, seat);
  const lost = new Map<number, number>();
  for (const index of captured) { const owner = view.cells[index]!; if (owner >= 0) lost.set(owner, (lost.get(owner) ?? 0) + 1); }
  const taken = (cell: { x: number; y: number }) => cells[cell.y * view.width + cell.x] === seat;
  const effects = view.effects.filter(taken), flags = view.flags.filter(taken).length;
  const value = (cell: EffectCell) => cell.kind === "cache" ? cell.value ?? 25 : cell.kind === "trap" ? -(cell.value ?? 15) : 0;
  const known = effects.filter((cell) => cell.kind !== "mystery");
  // Every column is present in every row, so the moves of a turn read as one table.
  const span = (axis: (index: number) => number) => { const all = captured.map(axis); return `${all.reduce((a, b) => Math.min(a, b))}–${all.reduce((a, b) => Math.max(a, b))}`; };
  return {
    size: `${width}×${height}`, placed, captured: captured.length,
    zone: captured.length ? `x ${span((i) => i % view.width)}, y ${span((i) => Math.floor(i / view.width))}` : "",
    ...(view.rules.capture.opponents === "none" ? {} : { enemy: enemies, out: [...lost].filter(([owner, count]) => view.scores[owner] === count).map(([owner]) => seatMark(owner)).join("") }),
    ...(view.flags.length ? { flags } : {}),
    ...(view.effects.length ? { effects: known.map((cell) => value(cell) ? `${value(cell) > 0 ? "+" : "−"}${Math.abs(value(cell))}` : cell.kind === "reroll" ? "запасной бросок" : "скованность").join(", "),
      mystery: effects.length - known.length } : {}),
    points: view.points[seat]! + placed + captured.length + effects.reduce((sum, cell) => sum + value(cell), 0) + (view.rules.flags?.mode === "bonus" ? flags * view.rules.flags.value : 0),
  };
}
