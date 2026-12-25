import { told, type PlayerActionForm, type PlayerGuide, type PlayerOutcome, type PlayerState } from "@asobiba/sdk";
import type { HistoryEntry, PublicAnswer, QuizorView } from "./game";
import type { QuizorRules } from "./rules";

/** Works with public rules: rounds without questions, no settings of a question. */
export function quizorGuide(rules: QuizorRules): PlayerGuide {
  const board = rules.rounds.some((round) => round.format === "board"), final = rules.final.type !== "none";
  return {
    state: {
      phase: "intro — вступление, board — выбор вопроса на табло, special — ставка или передача вопроса, preload — подготовка, show — показ вопроса, answer — ответы, judging — проверка, reveal — правильный ответ, round-reveal — итоги раунда, final-ban — отсев тем, done — конец",
      round: "номер раунда", roundTitle: "название раунда",
      questionId: "код текущего вопроса для действий", questionNumber: "номер вопроса", questionCount: "вопросов в раунде",
      prompt: "вопрос",
      blocks: "что уже показано: текст, картинки, звук, видео. asset открывает agent_media", blockIndex: "номер показанной части с нуля",
      video: "идёт сцена: её кадр отдаёт agent_media по key",
      fields: "поля ответа: id, вопрос поля, тип и варианты. id подставляется в answers",
      players: "очки (null — скрыты правилами), выбыл ли, на связи ли и чем занят каждый; delta — очки за последний вопрос",
      canAnswer: "можете ли вы отвечать сейчас", answering: "место, которое нажало кнопку и отвечает", chooser: "место, которое выбирает вопрос",
      ownAnswer: "ваш отправленный ответ или черновик", submitted: "места, которые уже ответили",
      answers: "ответы, открытые всем, и их оценки", reference: "правильный ответ", reveal: "показ после ответа",
      questions: "табло: questionId, тема, цена; сыгранные не показаны", themes: "темы финала, которые ещё не отсеяли",
      special: "особый вопрос: тип, тема, возможные суммы, минимальная ставка", bids: "открытые ставки", ownBid: "ваша ставка", bidTurn: "чья очередь ставить",
      judging: "что ждёт оценки", selfReference: "эталон, чтобы оценить себя", appeal: "апелляция и голоса", events: "последние события",
      paused: "квиз на паузе",
    },
    actions: {
      answer: "Отправить ответ. Исправить его потом нельзя, если правила не дают ещё попытку.",
      draft: "Сохранить черновик. Он может уйти сам, когда время кончится.",
      pass: "Отказаться от ответа, а на аукционе — от торгов.",
      buzz: "Нажать кнопку: первым отвечает самый быстрый. Время реакции считает сервер. Ошибка обычно стоит очков.",
      ready: "Подтвердить, что готовы идти дальше.",
      "next-block": "Открыть следующую часть вопроса в своём темпе.",
      hurry: "Запустить короткий отсчёт для тех, кто ещё не ответил.",
      ...(board ? { select: "Выбрать вопрос на табло." } : {}),
      transfer: "Передать вопрос игроку.",
      bid: "Сделать ставку. allIn — поставить всё.",
      ...(final ? { ban: "Убрать тему финала." } : {}),
      "self-grade": "Честно оценить свой ответ по эталону.",
      vote: "Оценить чужой ответ. Когда выбирают лучший, accept всегда true.",
      appeal: "Оспорить оценку: сколько очков должно быть и почему.",
      "appeal-vote": "Проголосовать за апелляцию или против.",
    },
    outcome: { theme: "тема вопроса", value: "цена вопроса" },
    hidden: ["Правильный ответ, чужие ответы и ставки, пока игра их не открыла. Отвечайте из своих знаний.", ...(board ? ["Сами вопросы за клетками табло."] : [])],
    strategy: [
      "Прочитайте вопрос целиком и поле ответа: нужны ли единицы, порядок, число вариантов. Ответ пишите коротко, без пояснений.",
      "Есть картинка, звук или видео — откройте их через agent_media до ответа.",
      "Не знаете точно — исключите варианты, которые не подходят, и дайте самый вероятный. Когда ошибка стоит очков, сравните уверенность с потерей.",
      "Черновик страхует от конца времени.",
      ...(board ? ["На табло берите тему, в которой сильны. Отставая, идите на дорогие вопросы."] : []),
      "Ставку выбирайте по уверенности в теме и по счёту: лидеру хватает небольшой, отстающему нужна большая.",
      "agent_brief отдаёт history: прошлые вопросы, ответы и оценки. По ним видно, насколько строго проверяют.",
    ],
  };
}

const RECENT_EVENTS = 8;
const answerOf = (answer: PublicAnswer) => told({ seat: answer.seat, answers: answer.answers, label: answer.label, points: answer.points, correct: answer.correct, explanation: answer.explanation });

/** Scene selection and cue IDs are server rendering details. The MCP client requests the current fragment by key. */
function fields(view: QuizorView) {
  return view.fields.map(({ card: _card, ...field }: QuizorView["fields"][number] & { card?: string }) => {
    if (field.pick === "frame") return { ...field, options: [] };
    const open = <T extends { id: string; text: string; asset?: string; media?: "image" | "audio" }>(items?: T[]) =>
      items?.map(({ id, text, asset, media }) => told({ id, text, asset, media }));
    return told({ ...field, options: open(field.options), items: open(field.items), left: open(field.left), right: open(field.right) });
  });
}

const earliest = (...times: (number | null)[]) => times.reduce((a, b) => a === null ? b : b === null ? a : Math.min(a, b), null);

export function quizorState(view: QuizorView): PlayerState {
  const { appeal } = view;
  return {
    phase: view.phase, deadline: earliest(view.deadline, view.phase === "answer" || view.phase === "show" ? view.roundDeadline : null),
    ...told({
      round: view.round, roundTitle: view.title, questionId: view.questionId, questionNumber: view.questionNumber, questionCount: view.questionCount,
      prompt: view.prompt, blocks: view.blocks, blockIndex: view.blocks.length ? view.blockIndex : null, video: view.video ? { key: view.video.key, startedAt: view.video.startedAt } : null, fields: fields(view),
      players: view.players.map(({ seat, score, out, online, status, delta }) => ({ seat, score, status, ...(out ? { out } : {}), ...(online ? {} : { online }), ...(delta === null ? {} : { delta }) })),
      canAnswer: view.canAnswer, answering: view.answering, chooser: view.phase === "board" || view.phase === "final-ban" ? view.chooser : null,
      ownAnswer: view.ownAnswer, submitted: view.submitted, answers: view.answers.map(answerOf), reference: view.reference, reveal: view.reveal,
      questions: view.board.filter((cell) => !cell.played).map(({ questionId, theme, value, special }) => told({ questionId, theme, value, special })),
      themes: view.themes, special: view.special, bids: Object.keys(view.bids).length ? view.bids : null, ownBid: view.ownBid, bidTurn: view.bidTurn,
      judging: view.judging, selfReference: view.selfReference, paused: view.paused || null,
      appeal: appeal ? { questionId: appeal.questionId, author: appeal.author, seat: appeal.seat, points: appeal.points, previous: appeal.previous, comment: appeal.comment,
        voteCount: Object.keys(appeal.votes).length, ownVote: appeal.votes[String(view.seat)] ?? null } : null,
      events: view.events.slice(-RECENT_EVENTS).map((event) => event.seat === null ? event.text : `место ${event.seat}: ${event.text}`),
    }),
  };
}

export function quizorOutcome(view: QuizorView, _seat: number, move: PlayerActionForm): PlayerOutcome | null {
  const id = move.fields?.questionId;
  if (move.type === "select") {
    const cell = view.board.find((entry) => entry.questionId === id);
    return cell ? { theme: cell.theme, value: cell.value } : null;
  }
  if (move.type === "ban") {
    const theme = view.themes.find((entry) => entry.questionId === id);
    return theme ? { theme: theme.theme } : null;
  }
  return null;
}

/** Closed questions as the table saw them: names of the fields instead of their codes. */
export function quizorHistory(entries: HistoryEntry[]): unknown[] {
  return entries.map((entry) => told({ prompt: entry.prompt, reference: entry.reference, corrections: entry.corrections,
    answers: entry.answers.map((answer) => told({ seat: answer.seat, label: answer.label, points: answer.points, explanation: answer.explanation,
      answer: Object.entries(answer.answers).map(([id, value]) => {
        const field = entry.fields.find((item) => item.id === id);
        return told({ field: field?.label, value: readable(value, field) });
      }) })) }));
}

function readable(value: unknown, field?: HistoryEntry["fields"][number]): unknown {
  // A frame choice has no written options: the player pointed at the picture.
  if (field?.pick === "frame") return "выбор на кадре";
  const all = [...(field?.options ?? []), ...(field?.items ?? []), ...(field?.left ?? []), ...(field?.right ?? [])];
  const name = (id: unknown) => { const item = all.find((entry) => entry.id === id); return item ? item.text || "вариант без текста" : id; };
  if (Array.isArray(value)) return value.map(name);
  if (value && typeof value === "object" && field?.type === "match") return Object.fromEntries(Object.entries(value).map(([left, right]) => [name(left), name(right)]));
  return name(value);
}
