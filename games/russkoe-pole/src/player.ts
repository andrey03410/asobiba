import { told, type PlayerActionForm, type PlayerGuide, type PlayerOutcome, type PlayerState } from "@asobiba/sdk";
import type { PoleState, PoleView } from "./game";
import type { PoleRules, Sector } from "./rules";

export function polePlayerActions(view: PoleView, seat: number): PlayerActionForm[] {
  if (view.you !== seat || !view.input || view.result) return [];
  const actions = phaseInputs(view, seat, view.input);
  if (view.spin && !view.spin.skipped) actions.push({ type: "skip-spin" });
  return actions;
}

function phaseInputs(view: PoleView, seat: number, limits: NonNullable<PoleView["input"]>): PlayerActionForm[] {
  const text = { type: "string", minLength: 1, maxLength: 80 };
  switch (view.phase) {
    case "spin":
    case "wheel":
      return [{ type: "spin" }];
    case "guess": {
      const solve = { type: "solve", fields: { text } };
      if (limits.mustSolve) return [solve];
      return [{ type: "letter", fields: { letter: { enum: view.alphabet.filter(l => !view.called.includes(l)) } } }, solve];
    }
    case "plus":
      return view.tiles.flatMap((tile, index) => tile.open ? [] : [{ type: "plus", fields: { index } }]);
    case "prize":
      return ["cash", "box"].map((choice) => ({ type: "prize", fields: { choice } }));
    case "detector":
      return (limits.canDetect ? [true, false] : [false]).map((buy) => ({ type: "detector", fields: { buy } }));
    case "roulette":
      return Array.from({ length: limits.capacity }, (_, i) => ({ type: "roulette", fields: { bullets: i + 1 } }));
    case "math":
      return [{ type: "math", fields: { value: { type: "number" } } }];
    case "steal":
    case "swap":
      return view.players.flatMap((p, i) => i === seat || p.out || p.outRound ? [] : [{ type: "target", fields: { seat: i } }]);
    case "chests":
      return Array.from({ length: view.chests ?? 0 }, (_, index) => ({ type: "chest", fields: { index } }));
    case "offer":
      return [true, false].map((accept) => ({ type: "super", fields: { accept } }));
    case "letters":
    case "sk-letters":
      return [{ type: "letters", fields: { letters: { type: "array", items: { enum: view.alphabet },
        maxItems: view.phase === "letters" && view.oneByOne ? Math.min(view.lettersLeft, 1) : view.lettersLeft } } },
        ...(limits.canBuy ? [{ type: "buy-letter" }] : [])];
    case "answer":
      return [{ type: "answer", fields: { answers: { type: "array", items: { type: "string", maxLength: 60 }, minItems: 1, maxItems: view.words.length } },
        description: "Ответы по порядку слов кроссворда. Главное слово первое." }];
    case "sk-sabotage":
      return [{ type: "sabotage", fields: { kind: "none" } }, ...(limits.canSabotage
        ? [{ type: "sabotage", fields: { kind: "shield" } }, { type: "sabotage", fields: {
          kind: { enum: ["freeze", "fog", "peek"] }, target: { enum: view.finalists.filter(i => i !== seat) },
        } }] : [])];
    case "race":
      return view.words.flatMap((word, i) => word.owner === null
        ? [{ type: "claim", fields: { word: i, text: { type: "string", minLength: 1, maxLength: 60 } } }] : []);
    case "done":
      return [];
  }
}

const PHASES: Record<Exclude<PoleView["phase"], "done">, string> = {
  spin: "пора крутить барабан", guess: "назвать букву или слово", plus: "открыть любую клетку", prize: "деньги или чёрный ящик", detector: "купить ли детектор знаков",
  roulette: "сколько патронов зарядить", math: "решить пример", steal: "у кого украсть", swap: "с кем обменяться", chests: "выбрать шкатулку", offer: "играть ли суперигру",
  wheel: "барабан суперприза", letters: "буквы для суперигры", answer: "ответ в суперигре", "sk-letters": "тайный выбор букв перед Схваткой", "sk-sabotage": "пакости перед Схваткой", race: "Схватка: кто первым назовёт слова",
};

function sectorText(sector: Sector): string {
  switch (sector.type) {
    case "points": return `Очки: ${sector.value} за каждую такую букву`;
    case "multiplier": return `Множитель: ${sector.base === "round" ? "очки раунда" : "все очки"} ×(1 + ${sector.k - 1} за каждую такую букву)${sector.miss === "half" ? `, при промахе ${sector.base === "round" ? "очки раунда" : "общие очки"} делятся пополам` : ""}`;
    case "bankrupt": return `Банкрот: сгорают ${sector.loss === "round" ? "очки раунда" : sector.loss === "all" ? "все очки" : `${Math.round(sector.share * 100)} % всех очков`}`;
    case "zero": return `Ноль${sector.penalty ? `: штраф ${sector.penalty}` : ""}`;
    case "plus": return "Плюс: открыть любую клетку";
    case "prize": return `Приз: от ${sector.min} до ${Math.max(sector.min, sector.max)} деньгами или чёрный ящик`;
    case "chance": return `Шанс: +${sector.amount}`;
    case "roulette": return `Рулетка: ${sector.bulletValue} за патрон, гнёзд ${sector.capacity}${sector.hostChance ? `, после удачи ведущий стреляет сам с шансом ${Math.round(sector.hostChance * 100)} %` : ""}. Выстрел: ${{
      "eliminate-round": "вы выбываете до следующего слова", "lose-match": "вы выбываете из партии и теряете все очки", "zero-round": "сгорают очки раунда", "zero-all": "сгорают все очки" }[sector.consequence]}`;
    case "math": return `Счёт: верный ответ умножает очки раунда, самый быстрый — на ${sector.maxMultiplier}, в конце времени — на 1; без очков раунда основа 100. Времени ${sector.seconds} с, ошибка или таймаут — минус ${sector.penalty}`;
    case "steal": return `Кража: ${Math.round(sector.share * 100)} % общих очков соперника`;
    case "swap": return "Обмен очками раунда с соперником";
    case "hint": return "Подсказка: буква, которая есть в слове, видна только вам";
  }
}
const THEN = { guess: "затем буква или слово", pass: "ход переходит", again: "затем снова барабан" };
const USUAL_THEN: Partial<Record<Sector["type"], keyof typeof THEN>> = { points: "guess", multiplier: "guess", bankrupt: "pass", zero: "pass" };
/** Everything the open rules say about a sector, the next step included. */
const sectorRule = (sector: Sector) => `${sectorText(sector)}; ${sector.type === "roulette" ? "если повезло, " : ""}${THEN[sector.then ?? USUAL_THEN[sector.type] ?? "again"]}`;

export function poleGuide(rules: PoleRules): PlayerGuide {
  const { scoring, chests, wheel } = rules, final = rules.super;
  const has = (type: Sector["type"]) => wheel.some((sector) => sector.type === type);
  const wrong = { eliminate: "вы выбываете до следующего слова", pass: "ход переходит", penalty: `минус ${scoring.wrongWordPenalty} и ход переходит`, "lose-match": "вы выбываете из партии и теряете очки" }[scoring.wrongWord];
  const miss = `${scoring.miss === "penalty" ? "минус номинал сектора, " : ""}${scoring.lives ? "минус жизнь, " : ""}ход переходит`;
  const boxes = wheel.flatMap((sector) => sector.type === "prize" ? sector.events : []);
  const crossword = final.enabled, race = crossword && final.mode !== "solo";
  return {
    state: {
      phase: `чего ждёт игра: ${Object.entries(PHASES).map(([phase, text]) => `${phase} — ${text}`).join("; ")}; done — конец`,
      turnOf: "место, которое ходит",
      wordNumber: "номер слова", wordCount: "всего слов до суперигры",
      question: "вопрос к загаданному слову",
      word: "слово по клеткам: _ — закрытая. Номер клетки считается с нуля",
      called: "буквы, которые уже называли",
      sector: "сектор, который выпал",
      players: "по местам: total — общие очки, round — очки этого слова, они уходят в общие после слова; lives — жизни; words — отгаданные слова; outRound — выбыл до следующего слова; out — выбыл совсем; pausedUntil — пауза до этого значения clock",
      note: "буква из записки или подсказки, видите только вы: она есть в слове",
      math: "пример",
      chests: "сколько шкатулок закрыто",
      lastWord: "прошлое слово, его ответ и кто отгадал",
      events: "последние события за столом",
      finalists: "кто играет финал",
      lettersLeft: "сколько букв вы ещё можете взять", letters: "ваши буквы", peeked: "буквы соперника, которые вы подглядели",
      attemptsLeft: "сколько попыток ответа осталось",
      crossword: "слова кроссворда: word — номер, pattern — буквы и закрытые клетки, crosses — общие клетки «моя позиция = слово:позиция», price — цена слова в Схватке до множителя суперприза, takenBy — кто забрал",
    },
    actions: {
      spin: `Крутить барабан. Все секторы равновероятны. На нём ${wheel.length}: ${[...wheel.reduce((all, sector) => all.set(sectorRule(sector), (all.get(sectorRule(sector)) ?? 0) + 1), new Map<string, number>())].map(([text, count]) => count > 1 ? `[${text}] ×${count}` : `[${text}]`).join(", ")}.${final.enabled && final.modifiers.prizeWheel ? ` В суперигре барабан выбирает множитель приза: ${final.modifiers.wheel.join(", ")}.` : ""}`,
      "skip-spin": "Пропустить анимацию барабана. На игру не влияет.",
      letter: `Назвать букву. Есть в слове — открываются все такие, начисляется сектор, ход остаётся. Нет — ${miss}. Повтор — ${scoring.repeat === "half" ? "минус половина очков и " : ""}ход переходит.${rules.alphabet.yoAsYe ? " Ё считается буквой Е." : ""}`,
      solve: `Назвать слово целиком. Верно — очки раунда и ещё ${scoring.wordBonus} ваши. Неверно — ${wrong}.${scoring.threeGuesses ? " Если вы один в раунде и уже угадали три буквы, можно только назвать слово." : ""}`,
      ...(has("plus") ? { plus: "Открыть клетку по номеру, вместе с ней откроются все такие же буквы." } : {}),
      ...(has("prize") ? { prize: "cash — случайная сумма, box — случайное событие чёрного ящика." } : {}),
      ...(boxes.includes("detector") ? { detector: "Купить детектор: он откроет все знаки, которых нет в алфавите." } : {}),
      ...(has("roulette") ? { roulette: "Зарядить патроны и выстрелить. Очки за патроны даются сразу, выстрел наказывает по правилам сектора." } : {}),
      ...(has("math") ? { math: "Ответить на пример. Чем быстрее верный ответ, тем больше множитель очков раунда, ошибка штрафуется." } : {}),
      ...(has("steal") || has("swap") ? { target: "Выбрать соперника для кражи части общих очков или обмена очками раунда." } : {}),
      ...(chests.enabled ? { chest: "Открыть одну шкатулку. Приз только в одной." } : {}),
      ...(crossword ? {
        super: "Играть суперигру или закончить партию со своими очками.",
        letters: "Назвать буквы, которые откроются в кроссворде. Если буквы называют по одной, пустой список сразу переводит к ответу." + (final.modifiers.vowelLimit ? ` Гласных среди них не больше ${final.modifiers.vowelLimit}.` : ""),
        "buy-letter": `Купить право ещё на одну букву за ${final.modifiers.buyLetterCost}.`,
        answer: "Ответить на кроссворд: один ответ на слово, по порядку, главное первым. Лишние варианты не помогают. Верное главное слово выигрывает суперигру." + ` За каждое другое верное слово ещё ${final.prices.other}.`,
      } : {}),
      ...(race ? {
        sabotage: `Пакость за ${final.sabotage.cost}: freeze — пауза сопернику ${final.sabotage.freezeSeconds} с, fog — закрыть ему букву, peek — видеть его буквы, shield — отбить одну пакость, none — ничего.`,
        claim: `Назвать слово кроссворда и забрать его цену. Ошибка — пауза ${final.wrongPauseSeconds} с.`,
      } : {}),
    },
    outcome: {
      gain: "сколько очков принесёт ход", risk: "шанс выстрела, без учёта удачи из чёрного ящика: она вдвое уменьшает шанс от патронов, но не выстрел ведущего", chance: "шанс приза",
      cost: "цена", win: "ваши очки при победе без доплаты за дополнительные слова", lose: "ваши очки при проигрыше", total: "ваши очки, если закончить", round: "ваши очки раунда после обмена", unknown: "что нельзя узнать заранее",
    },
    hidden: ["Закрытые буквы и ответ. Догадайтесь сами по вопросу, длине и открытым буквам.", "Что выпадет на барабане, в ящике и в шкатулке.", ...(race ? ["Буквы и пакости соперников до начала Схватки."] : [])],
    strategy: [
      "На каждом ходу составьте список слов, которые подходят к вопросу, длине и открытым буквам. Названные буквы, которых нет в слове, вычёркивают варианты.",
      "Если вариант один, называйте слово. Если несколько, берите букву, которая есть в большинстве вариантов и сильнее их делит.",
      "Без вариантов начинайте с частых букв: О, Е, А, И, Н, Т, С, Р.",
      `Сравнивайте риск: очки раунда сгорают на банкроте, а неверное слово означает — ${wrong}. С большими очками раунда называйте слово раньше.`,
      ...(chests.enabled ? [`${chests.streak} верных букв подряд открывают шкатулки с ${chests.prize}.`] : []),
      ...(crossword ? ["В суперигре берите буквы, которые есть в ваших догадках сразу для нескольких слов. Общие клетки подсказывают соседнее слово."] : []),
    ],
  };
}

const RECENT_EVENTS = 12;
export function poleState(view: PoleView, seat: number): PlayerState {
  const wheel = view.tableRules?.wheel ?? [], cellsOf = (word: number) => view.cells.filter((cell) => cell.words.includes(word))
    .sort((a, b) => a.row - b.row || a.col - b.col);
  const crossword = view.words.map((word, i) => {
    const cells = cellsOf(i);
    return told({ word: i, main: word.main || null, question: word.question, length: word.length, price: view.finalists.length > 1 ? word.price : null, takenBy: word.owner,
      pattern: cells.map((cell) => cell.open ? cell.ch : "_").join(""),
      crosses: cells.flatMap((cell, at) => cell.words.filter((other) => other !== i).map((other) => `${at} = ${other}:${cellsOf(other).indexOf(cell)}`)) });
  });
  const sector = view.sector === null ? undefined : wheel[view.sector];
  return {
    phase: view.phase,
    ...told({
      turnOf: view.phase === "race" || view.phase.startsWith("sk-") || view.result ? null : view.turn,
      ...(crossword.length ? { crossword } : {
        wordNumber: view.wordIndex + 1, wordCount: view.wordCount, question: view.question,
        word: view.tiles.map((tile) => tile.open ? tile.ch : "_").join(""), called: view.called.join(""),
        sector: sector ? sectorRule(sector) : null,
      }),
      players: view.players.map(({ total, round, lives, words, out, outRound, pausedUntil }, i) => told({ seat: i, total, round, lives: lives || null, words, out: out || null, outRound: outRound || null, pausedUntil: pausedUntil || null })),
      note: view.players[seat]?.note,
      math: view.math?.text, chests: view.chests, finalists: view.finalists,
      lettersLeft: view.phase === "letters" || view.phase === "sk-letters" ? view.lettersLeft : null, letters: view.yours.join(""), peeked: view.peeked,
      attemptsLeft: view.phase === "answer" ? view.attemptsLeft : null,
      lastWord: view.reveal ? { question: view.reveal.question, answer: view.reveal.answer, solver: view.reveal.solver } : null,
      events: view.events.slice(-RECENT_EVENTS).map((event) => event.seat === null ? event.text : `место ${event.seat}: ${event.text}`),
    }),
  };
}

export function poleOutcome(view: PoleView, seat: number, move: PlayerActionForm): PlayerOutcome | null {
  const me = view.players[seat], rules = view.tableRules, fields = move.fields ?? {};
  const sector = view.sector === null ? undefined : rules?.wheel[view.sector];
  if (!me || !rules) return null;
  switch (move.type) {
    case "prize": return sector?.type !== "prize" ? null : fields.choice === "cash"
      ? { gain: `от ${sector.min} до ${Math.max(sector.min, sector.max)}` }
      : { unknown: `одно из: ${[...new Set(sector.events)].map((event) => ({ tax: "налог от 1 до 99 % очков", note: "записка с буквой", luck: "удача в рулетке",
        anchor: `общие очки станут ${sector.anchorScore}, очки раунда сгорят`, detector: `детектор за ${sector.detectorCost}` })[event]).join(", ")}` };
    case "detector": return sector?.type === "prize" ? { cost: fields.buy ? sector.detectorCost : 0 } : null;
    case "roulette": {
      if (sector?.type !== "roulette") return null;
      const bullets = Number(fields.bullets);
      if (!Number.isInteger(bullets) || bullets < 1 || bullets > sector.capacity) return null;
      const survive = (1 - bullets / sector.capacity) * (1 - sector.hostChance);
      return { gain: sector.bulletValue * bullets, risk: `${Math.round((1 - survive) * 100)} %` };
    }
    case "target": {
      const other = view.players[Number(fields.seat)];
      if (!other) return null;
      return view.phase === "swap" ? { round: other.round } : sector?.type === "steal" ? { gain: Math.floor(other.total * sector.share) } : null;
    }
    case "chest": return { gain: rules.chests.prize, chance: `1 из ${view.chests}` };
    case "super": {
      if (!fields.accept) return { total: me.total };
      const { stake, modifiers } = rules.super;
      return { win: modifiers.prizeWheel ? `${me.total} × множитель барабана` : Math.round(me.total * stake.winMultiplier), lose: Math.round(me.total * (1 - stake.loseShare)) };
    }
    default: return null;
  }
}

/** Words opened to the whole table, the last one included. */
export const poleHistory = (state: PoleState): unknown[] => (state.opened ?? []).map(({ question, answer, solver }) => ({ question, answer, solver }));
