import { seatMark, textBoard, type PlayerActionForm, type PlayerGuide, type PlayerOutcome, type PlayerState } from "@asobiba/sdk";
import type { TttView } from "./game";
import { allLines, BLOCKED, EMPTY, indexOf, landingRow, runThrough, type TttRules } from "./rules";

const DIRECTION = { horizontal: "по строке", vertical: "по столбцу", diagonal: "по диагонали ↘", antiDiagonal: "по диагонали ↙" };

export function tttGuide(rules: TttRules): PlayerGuide {
  const { line, mode, misere, directions } = rules.win;
  const per = rules.turns.movesPerTurn, first = rules.turns.firstTurnMoves ?? per;
  const gravity = rules.placement === "gravity", turn = `За ход ставится фигур: ${per}${first !== per ? `, на первом ходу раунда ${first}` : ""}.`;
  return {
    board: "Строки сверху вниз, столбцы слева направо, счёт с нуля. A — фигура места 0, B — места 1 и так далее. Точка — пусто, # — закрытая клетка.",
    state: {
      yourMark: "ваша буква на поле",
      turnOf: "буква того, кто ходит",
      movesLeft: "сколько фигур осталось поставить в этом ходу",
      lastMoves: "последние поставленные фигуры: буква, строка, столбец",
      ...(mode === "most-lines" ? { lines: "сколько линий уже собрал каждый" } : {}),
    },
    actions: gravity ? { drop: `Бросить фигуру в столбец col: она падает до нижней свободной клетки. ${turn}` } : { place: `Поставить фигуру в свободную клетку row, col. ${turn}` },
    outcome: {
      ...(gravity ? { row: "строка, куда упадёт фигура" } : {}),
      run: `самый длинный ряд ваших фигур через эту клетку; для линии нужно ${line}`,
      completes: misere ? "true — ход добавляет вам линию, в мизере это плохо для вас" : "true — ход добавляет вам линию",
      error: "почему сюда поставить нельзя",
      blocks: "буквы соперников, которые собрали бы линию, поставив сюда свою фигуру",
    },
    hidden: ["Планы соперников. Все фигуры и правила открыты."],
    strategy: [
      `Линия — ${line} своих фигур подряд ${directions.map((d) => DIRECTION[d]).join(", ")}.`,
      ...(misere
        ? ["Мизер: собранная линия вредит вам. Держите свои фигуры врозь и оставляйте соперникам клетки, где линия неизбежна."]
        : ["Сначала ищите ход с completes. Затем закройте клетку с blocks, если соперник ходит раньше, чем вы закончите линию.",
          "Стройте две угрозы сразу: одну клетку соперник закроет, две не успеет.",
          "Центр входит в большее число возможных линий, чем край."]),
      ...(mode === "most-lines" ? ["Раунд идёт до заполнения поля, считаются все линии: ценны клетки, которые продолжают несколько рядов."] : []),
      ...(gravity ? ["Фигура открывает клетку над собой. Перед ходом проверьте, что соперник не получит эту клетку для линии."] : []),
      ...(rules.players > 2 ? ["Соперников несколько: угрозу может закрыть и другой игрок, но рассчитывать на это рискованно."] : []),
    ],
  };
}

export function tttState(view: TttView, seat: number): PlayerState {
  const at = (index: number) => ({ row: Math.floor(index / view.width), col: index % view.width });
  return {
    board: textBoard(view.width, view.height, (x, y) => {
      const owner = view.cells[indexOf(view.width, y, x)]!;
      return owner === EMPTY ? "." : owner === BLOCKED ? "#" : seatMark(owner);
    }),
    yourMark: seatMark(seat),
    ...(view.result ? {} : { turnOf: seatMark(view.turnSeat), movesLeft: view.movesLeft }),
    ...(view.lastMoves.length ? { lastMoves: view.lastMoves.map((move) => ({ mark: seatMark(move.seat), ...at(move.index) })) } : {}),
    ...(view.win.mode === "most-lines" ? { lines: Object.fromEntries(view.lineCounts.map((count, i) => [seatMark(i), count])) } : {}),
  };
}

export function tttOutcome(view: TttView, seat: number, move: PlayerActionForm): PlayerOutcome | null {
  const col = Number(move.fields?.col);
  const row = view.placement === "gravity" ? landingRow(view.cells, view.width, view.height, col) : Number(move.fields?.row);
  const inside = Number.isInteger(row) && Number.isInteger(col) && row >= 0 && col >= 0 && row < view.height && col < view.width;
  const index = indexOf(view.width, row, col);
  if (!inside || view.cells[index] !== EMPTY) return { error: inside || view.placement === "gravity" ? "Клетка или столбец заняты" : "Нет такой клетки" };
  const place = (owner: number) => { const cells = [...view.cells]; cells[index] = owner; return cells; };
  const longest = (owner: number) => { const cells = place(owner); return Math.max(...view.win.directions.map((d) => runThrough(cells, view.width, view.height, row, col, d).length)); };
  // A longer run is still the same line, so the lines themselves are counted. Only a long enough run can add one.
  const lines = (cells: readonly number[], owner: number) => allLines(cells, view.width, view.height, view.win.line, view.win.directions).filter((line) => line.seat === owner).length;
  const adds = (owner: number) => longest(owner) >= view.win.line && lines(place(owner), owner) > lines(view.cells, owner);
  const run = longest(seat);
  return {
    ...(view.placement === "gravity" ? { row } : {}),
    run, completes: adds(seat),
    blocks: Array.from({ length: view.seats }, (_, other) => other).filter((other) => other !== seat && adds(other)).map(seatMark).join(""),
  };
}
