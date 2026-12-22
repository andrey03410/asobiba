import type { ConfigDocument, ConfigSummary, GameInformation, TuningDirection } from "@asobiba/sdk";
import type { SortingRules, SortingVisual } from "./rules";

export const SORTING_INFO: GameInformation = {
  overview: "Каждый с телефона раскладывает персонажей или аниме по категориям, а общий экран красиво раскрывает, кто кого куда положил.",
  audience: "Для компании у телевизора, которая любит спорить о персонажах и тайтлах.", players: { min: 1, max: 8 },
  goal: "Сравнить вкусы и обсудить. Очков и победителя нет.",
  turn: "Нажмите карточку, затем категорию. Когда разложены все, нажмите «Готово». Выбор можно менять, пока не готовы остальные.",
  example: "Kiss / Marry / Kill: три персонажа и три категории, в каждую ровно один. Экран покажет, что двое выбрали одинаково, а третий всё перевернул.",
  highlights: ["Экран показывает, кто готов, но не что выбрано.", "Наборы случайные: их не знает и тот, кто готовил игру.", "В финале — любимцы, самая спорная карточка и у кого совпали вкусы."],
};
export const SORTING_PROMPT_EXAMPLES = [
  "Собери Kiss / Marry / Kill на 15 раундов по аниме, которые смотрели хотя бы двое из нас. Персонажей не называй, это сюрприз.",
  "Сделай тир-лист S–D на 40 персонажей в облике «Манга», по четыре за раунд.",
  "Тир-лист самих аниме с постерами: 30 тайтлов, которые смотрели хотя бы двое из нас.",
  "Придумай свои категории: с кем в поход, кому доверить кота, кого не пускать на кухню.",
];
export const SORTING_TUNING: TuningDirection[] = [
  { id: "format", title: "Формат", description: "Категории и вместимость решают, что это за игра.", paths: ["rules.blocks[].categories", "rules.blocks[].ordered"], options: [
    { label: "Kiss / Marry / Kill", consequence: "Три категории по одной карточке: приходится жертвовать." },
    { label: "Тир-лист", consequence: "Категории без ограничения и ordered: в финале общий тир-лист." },
    { label: "Smash / Pass", consequence: "Одна карточка за раунд, партия быстрая." },
    { label: "Свои категории", consequence: "Любые 2–10 названий без изменения кода." }] },
  { id: "contents", title: "Что на карточках", description: "Персонажи или сами произведения.", paths: ["rules.blocks[].items[].kind"], options: [
    { label: "Персонажи", consequence: "Крупный портрет, под ним имя и аниме." },
    { label: "Аниме, игры, фильмы", consequence: "Постер виден целиком, с названием и краями." }] },
  { id: "length", title: "Длина", description: "Раундов и карточек в раунде.", paths: ["rules.blocks[].rounds", "rules.blocks[].perRound"], options: [
    { label: "Коротко", consequence: "8 раундов по 3 карточки — около 20 минут с обсуждением." },
    { label: "На вечер", consequence: "15 раундов, нужно 45 карточек и больше." }] },
  { id: "look", title: "Облик", description: "Экран и телефоны выглядят как одно целое.", paths: ["visual.look", "rules.tempo"], options: [
    { label: "Голограмма", consequence: "Тёмная сцена и луч сканирования. Подходит почти всему." },
    { label: "Манга", consequence: "Бумага, растр и печать с размаха. Для тир-листов и шуток." },
    { label: "Сакура", consequence: "Мягкий свет и лепестки. Для романтики и повседневности." }] },
  { id: "blocks", title: "Несколько игр подряд", description: "Блоки идут друг за другом в одном лобби.", paths: ["rules.blocks"], options: [
    { label: "Один формат", consequence: "Ровный вечер по одним правилам." },
    { label: "Смена формата", consequence: "Сначала Kiss / Marry / Kill, потом быстрый Smash / Pass." }] },
];

export function summarizeSortingConfig({ rules: r, visual }: ConfigDocument<SortingRules, SortingVisual>): ConfigSummary {
  const rounds = r.blocks.reduce((sum, b) => sum + b.rounds, 0);
  return {
    players: { min: 1, max: r.players }, objective: "Разложить карточки и сравнить вкусы. Очков нет.",
    turn: "Нажмите карточку, затем категорию, в конце — «Готово».", victory: "Победителя нет: в финале показываются итоги вечера.",
    highlights: [`Раундов: ${rounds}`, ...r.blocks.map((b) => `${b.title}: ${b.categories.map((c) => c.label).join(", ")}`)].slice(0, 4),
    sections: [
      ...r.blocks.map((b) => ({ id: `block-${b.id}`, title: b.title, items: [
        `Категории: ${b.categories.map((c) => c.label + (c.capacity === "one" ? " (одна карточка)" : "")).join(", ")}.`,
        `${{ characters: "На карточках персонажи", posters: "На карточках постеры", mixed: "На карточках персонажи и постеры" }[b.contents]}. Раундов ${b.rounds}, карточек в раунде ${b.perRound}, в пуле ${b.poolSize}. Состав — сюрприз.`,
        ...(b.ordered ? ["В финале — общий тир-лист."] : [])] })),
      { id: "tempo", title: "Темп", items: [r.choiceSeconds ? `На выбор ${r.choiceSeconds} с.` : "Ждём всех, кто на связи.",
        "«Закрыть выбор» и «Дальше» нажимает хозяин лобби.", `Облик: ${{ holo: "Голограмма", manga: "Манга", sakura: "Сакура" }[visual.look]}.`] },
    ],
  };
}
