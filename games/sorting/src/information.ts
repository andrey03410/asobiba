import type { ConfigDocument, ConfigSummary, GameInformation, TuningDirection } from "@asobiba/sdk";
import { cardsOf, LOOK_TITLES, type Block, type SortingRules, type SortingVisual } from "./rules";
import { plural } from "./finale";

export const SORTING_INFO: GameInformation = {
  overview: "Вечер из коротких раундов: разложить по категориям, выбрать лучшего, составить топ-5, забрать линию из сетки. Выбирают с телефонов, общий экран красиво раскрывает, кто что выбрал.",
  audience: "Для компании у телевизора, которая любит спорить о персонажах и тайтлах.", players: { min: 1, max: 8 },
  goal: "Сравнить вкусы и обсудить. Победителя вечера нет.",
  turn: "Выберите карточки, как просит раунд, и нажмите «Готово». Выбор можно менять, пока не готовы остальные.",
  example: "«Кого взять капитаном?»: шесть персонажей, каждый выбирает одного. Луч на экране останавливается на выборе каждого, и видно, кто за кого.",
  highlights: ["Экран показывает, кто готов, но не что выбрано.", "Карточки и вопросы — сюрприз и для того, кто готовил игру.", "Раунд можно вернуть, пропустить или переиграть с ноутбука.", "В финале — любимцы, самый спорный выбор и у кого совпали вкусы."],
};
export const SORTING_PROMPT_EXAMPLES = [
  "Собери вечер на 12 раундов по аниме, которые смотрели хотя бы двое из нас: KMK, выбор лучшего, линия и топ-5 в конце. Состав не называй, это сюрприз.",
  "Сделай «Топ-5 аниме» с постерами, десять тайтлов в раунде, облик «Мацури».",
  "Пять раундов «Забери одну линию» с персонажами, расставь сетку так, чтобы было больно.",
  "Сделай тир-лист S–D на 40 персонажей в облике «Манга», по четыре за раунд.",
  "Придумай десять вопросов «Кого бы вы взяли…» и по шесть персонажей к каждому, облик «Аркада».",
];
export const SORTING_TUNING: TuningDirection[] = [
  { id: "mode", title: "Вид раунда", description: "Что делают с карточками.", paths: ["rules.blocks[].mode"], options: [
    { label: "Разложить", consequence: "Kiss / Marry / Kill, тир-лист или свои 2–10 категорий." },
    { label: "Выбрать лучшего", consequence: "Один из шести, на экране видно, кто за кого." },
    { label: "Составить топ", consequence: "Три–пять мест по порядку и общий топ с очками." },
    { label: "Забрать линию", consequence: "Трое из сетки 3×3 ваши, шестеро теряются." }] },
  { id: "questions", title: "Вопросы", description: "Свой вопрос и свой набор карточек у раунда.", paths: ["rules.blocks[].questions"], options: [
    { label: "Без вопросов", consequence: "Случайные карточки под общим заголовком." },
    { label: "Свой вопрос", consequence: "«Кого взять капитаном?», «Кому доверить кота?»: одни и те же герои играют по-новому." }] },
  { id: "contents", title: "Что на карточках", description: "Персонажи или сами произведения.", paths: ["rules.blocks[].items[].kind"], options: [
    { label: "Персонажи", consequence: "Крупный портрет, под ним имя и аниме." },
    { label: "Аниме, игры, фильмы", consequence: "Постер виден целиком, с названием и краями." }] },
  { id: "length", title: "Длина", description: "Раундов и карточек в раунде.", paths: ["rules.blocks[].rounds", "rules.blocks[].perRound"], options: [
    { label: "Коротко", consequence: "8 раундов — около 20 минут с обсуждением." },
    { label: "На вечер", consequence: "12–15 раундов из трёх-четырёх блоков." }] },
  { id: "look", title: "Облик", description: "Экран и телефоны выглядят как одно целое.", paths: ["visual.look", "rules.tempo"], options: [
    { label: "Голограмма", consequence: "Тёмная сцена и луч сканирования. Подходит почти всему." },
    { label: "Манга", consequence: "Бумага, растр и печать с размаха. Для тир-листов и шуток." },
    { label: "Сакура", consequence: "Мягкий свет и лепестки. Для романтики и повседневности." },
    { label: "Аркада", consequence: "Солнечный пиксельный уровень и выбор бойца. Для весёлых вопросов." },
    { label: "Мацури", consequence: "Ночной фестиваль, фонари и фейерверк. Для топов и больших вечеров." }] },
  { id: "blocks", title: "Несколько игр подряд", description: "Блоки идут друг за другом в одном лобби.", paths: ["rules.blocks"], options: [
    { label: "Один формат", consequence: "Ровный вечер по одним правилам." },
    { label: "Смена формата", consequence: "Сначала Kiss / Marry / Kill, потом выбор лучшего, в конце топ-5." }] },
];

/** What a round of the block asks to do, without a single card or question. */
export function blockRule(block: Block): string {
  if (block.mode === "line") return "Забрать ряд, столбец или диагональ сетки 3×3, остальные шесть теряются.";
  if (block.mode === "sort") return `Категории: ${block.categories.map((c) => c.label + (c.capacity === "one" ? " (одна карточка)" : "")).join(", ")}.`;
  if (block.pick === 1) return `Выбрать одну карточку из ${block.perRound}.`;
  return block.ordered ? `${block.pick === block.perRound ? `Расставить все карточки (${block.pick})` : `Расставить ${block.pick} из ${block.perRound}`} по местам. Первое место приносит ${block.pick}, последнее — одно очко в общий топ.` : `Выбрать ${block.pick} из ${block.perRound}, без мест.`;
}
const short = (b: Block) => b.mode === "sort" ? b.categories.map((c) => c.label).join(", ") : b.mode === "line" ? "линия из сетки 3×3" : b.ordered && b.pick > 1 ? b.pick === b.perRound ? `карточек по местам: ${b.pick}` : `топ-${b.pick} из ${b.perRound}` : `${b.pick} из ${b.perRound}`;

export function summarizeSortingConfig({ rules: r, visual }: ConfigDocument<SortingRules, SortingVisual>): ConfigSummary {
  const rounds = r.blocks.reduce((sum, b) => sum + b.rounds, 0);
  return {
    players: { min: 1, max: r.players }, objective: "Выбрать карточки и сравнить вкусы. Победителя нет.",
    turn: "Выберите, как просит раунд, и нажмите «Готово».", victory: "Победителя нет: в финале показываются итоги вечера.",
    highlights: [`Раундов: ${rounds}`, ...r.blocks.slice(0, r.blocks.length > 3 ? 2 : 3).map((b) => `${b.title}: ${short(b)}`), ...(r.blocks.length > 3 ? [`И ещё: ${r.blocks.slice(2).map((b) => b.title).join(", ")}`] : [])],
    sections: [
      ...r.blocks.map((b) => ({ id: `block-${b.id}`, title: b.title, items: [
        blockRule(b),
        `${{ characters: "На карточках персонажи", posters: "На карточках постеры", mixed: "На карточках персонажи и постеры" }[b.contents]}. ${plural(b.rounds, "раунд", "раунда", "раундов")}, карточек в раунде ${cardsOf(b)}, в пуле ${b.poolSize}. Состав и вопросы — сюрприз.`,
        ...(b.mode === "sort" && b.reveal === "category" ? ["Раскрытие по категориям: что туда поставил каждый. Каждая категория на одну карточку должна быть заполнена. Потом — кто что собрал."] : []),
        ...(b.mode === "sort" && b.ordered ? ["В финале — общий тир-лист."] : [])] })),
      { id: "tempo", title: "Темп", items: [r.choiceSeconds ? `На выбор ${r.choiceSeconds} с.` : "Ждём всех, кто на связи.",
        "Раунды листает хозяин лобби. Он же может вернуть, пропустить или переиграть раунд.", `Облик: ${LOOK_TITLES[visual.look]}.`] },
    ],
  };
}
