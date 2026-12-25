import type { ConfigPreset } from "@asobiba/sdk";
const q = (id: string, prompt: string, answer: string) => ({
  id,
  prompt,
  fields: [{ id: "answer", type: "text", answers: [{ text: answer }] }],
});
const classic = [
  q("earth", "Какая планета третья от Солнца?", "Земля"),
  q("water", "Как называется вода в твёрдом состоянии?", "Лёд"),
  q("rainbow", "Сколько цветов принято выделять в радуге?", "Семь"),
];
const board = (round: number) => ({
  id: `board-${round}`,
  title: `Табло ${round}`,
  format: "board",
  themes: ["Мир", "Наука", "Искусство", "История", "Слова"],
  values: [100, 200, 300, 400, 500].map((v) => v * round),
  questions: Array.from({ length: 25 }, (_, i) => ({
    ...q(
      `b${round}-${i}`,
      `${["Сколько дней в неделе?", "Какой газ нужен человеку для дыхания?", "Кто написал «Евгения Онегина»?", "В каком месяце начинается год?", "Антоним слова «ночь»?"][Math.floor(i / 5)]} (${(i % 5) + 1})`,
      ["Семь", "Кислород", "Пушкин", "Январь", "День"][Math.floor(i / 5)],
    ),
    theme: ["Мир", "Наука", "Искусство", "История", "Слова"][Math.floor(i / 5)],
    value: ((i % 5) + 1) * 100 * round,
    ...(i === 2
      ? { special: { type: "transfer" } }
      : i === 7
        ? { special: { type: "auction" } }
        : i === 12
          ? { special: { type: "wager-all" } }
          : i === 17
            ? { special: { type: "risk-free" } }
            : i === 22
              ? { special: { type: "gift" } }
              : {}),
  })),
});
type Named = [id: string, text: string];
const names = (list: Named[]) => list.map(([id, text]) => ({ id, text }));
const text = (id: string, prompt: string, answers: string[], more: object = {}) => ({ id, prompt, fields: [{ id: "answer", type: "text", answers: answers.map((a) => ({ text: a })) }], ...more });
/** The first option is the right one; the order on the screens is shuffled. */
const choice = (id: string, prompt: string, options: string[], more: object = {}) => ({ id, prompt, fields: [{ id: "answer", type: "choice", options: options.map((o, i) => ({ id: `o${i + 1}`, text: o, ...(i ? {} : { grade: "correct" }) })) }], ...more });
const multi = (id: string, prompt: string, right: string[], wrong: string[], more: object = {}) => ({ id, prompt, fields: [{ id: "answer", type: "multi", scoring: "per-item", options: [...right, ...wrong].map((o, i) => ({ id: `o${i + 1}`, text: o, correct: i < right.length })) }], ...more });
/** Items come in the right order. */
const order = (id: string, prompt: string, items: string[], more: object = {}) => ({ id, prompt, fields: [{ id: "answer", type: "order", scoring: "position", items: items.map((o, i) => ({ id: `i${i + 1}`, text: o })), correct: items.map((_, i) => `i${i + 1}`) }], ...more });
const match = (id: string, prompt: string, pairs: [string, string][], more: object = {}) => ({ id, prompt, fields: [{ id: "answer", type: "match", scoring: "per-item", left: names(pairs.map(([l], i) => [`l${i + 1}`, l])), right: names(pairs.map(([, r], i) => [`r${i + 1}`, r])), correct: Object.fromEntries(pairs.map((_, i) => [`l${i + 1}`, `r${i + 1}`])) }], ...more });
const nearest = (id: string, prompt: string, target: number, [min, max]: [number, number], unit?: string, more: object = {}) => ({ id, prompt, blocks: [{ type: "text", text: "Очки получит тот, кто ближе" }], fields: [{ id: "answer", type: "number", target, min, max, step: 1, precision: 0, input: "slider", ...(unit ? { unit } : {}), steps: [{ condition: { type: "nearest", rank: 1 }, grade: "correct" }] }], ...more });
/** A quiz for one shared screen: the host's page is the TV, everybody answers from a phone. */
const evening = (look: string, title: string, rules: object) => ({ title, rules: { players: { min: 2, max: 8 }, presenter: "optional", ...rules }, visual: { look }, series: { rounds: 1 }, timer: { turnSeconds: 0 } });

const EVENINGS: ConfigPreset[] = [
  { id: "facts-evening", title: "Вечер фактов", description: "Телевизор и телефоны, облик «Голограмма»: выбор, текст, пары, порядок и число; спорные ответы решает ИИ-ведущий",
    config: evening("holo", "Вечер фактов", { defaults: { judge: "assisted", shuffleOptions: "shared", timers: { answerSeconds: 40 } }, rounds: [{ id: "facts", title: "Вечер фактов", questions: [
      choice("ryuk", "Что бог смерти Рюк любит больше всего на свете?", ["Яблоки", "Груши", "Персики", "Клубнику"]),
      text("kira", "Под каким именем Лайт Ягами наводил страх на весь мир?", ["Кира"]),
      match("heroes", "Кто из какого аниме?", [["Эдвард Элрик", "Стальной алхимик"], ["Спайк Шпигель", "Ковбой Бибоп"], ["Рей Аянами", "Евангелион"], ["Эл Лоулайт", "Тетрадь смерти"]], { settings: { value: 400, timers: { answerSeconds: 60 } } }),
      order("years", "Расставьте от раннего к позднему", ["Акира", "Евангелион", "Унесённые призраками", "Атака титанов"], { settings: { value: 400, timers: { answerSeconds: 60 } }, reveal: [{ type: "text", text: "1988, 1995, 2001 и 2013 год" }] }),
      nearest("series", "Сколько серий в сериале «Евангелион» 1995 года?", 26, [1, 60], "серий", { settings: { value: 200 } }),
    ] }] }) },
  { id: "disputed-evening", title: "Спорные ответы", description: "Телевизор и телефоны, облик «Манга»: только свои слова, без вариантов. Нужен ИИ-ведущий: он судит по смыслу и комментирует",
    config: evening("manga", "Спорные ответы", { presenter: "required", defaults: { judge: "assisted", value: 200, penalty: 50, timers: { answerSeconds: 45 } }, rounds: [{ id: "words", title: "Спорные ответы", questions: [
      text("spirited", "В каком фильме девочка Тихиро работает в купальнях для духов?", ["Унесённые призраками"]),
      text("nezuko", "Как зовут сестру Тандзиро из «Клинка, рассекающего демонов»?", ["Нэдзуко", "Незуко"]),
      text("spike", "Чем зарабатывает на жизнь Спайк Шпигель?", ["Охотник за головами"]),
      { id: "brothers", prompt: "Как зовут братьев Элриков?", fields: [["older", "Старший", "Эдвард"], ["younger", "Младший", "Альфонс"]].map(([id, label, answer]) => ({ id, label, type: "text", answers: [{ text: answer }] })), settings: { value: 100 } },
      text("naruto", "Кем с детства мечтает стать Наруто?", ["Хокагэ", "Хокаге"]),
    ] }] }) },
  { id: "calm-evening", title: "Спокойный вечер", description: "Телевизор и телефоны, облик «Сакура»: без времени и штрафов, вопросы о кино",
    config: evening("sakura", "Спокойный вечер", { defaults: { judge: "assisted", shuffleOptions: "shared", timers: { answerSeconds: 0 } }, rounds: [{ id: "cinema", title: "Спокойный вечер", questions: [
      choice("totoro", "Кто режиссёр фильма «Мой сосед Тоторо»?", ["Хаяо Миядзаки", "Исао Такахата", "Макото Синкай", "Сатоси Кон"]),
      multi("miyazaki", "Какие из этих фильмов снял Хаяо Миядзаки?", ["Принцесса Мононоке", "Порко Россо", "Ходячий замок"], ["Могила светлячков", "Твоё имя", "Паприка"], { settings: { value: 300 }, blocks: [{ type: "text", text: "Верных ответов три" }] }),
      text("jiji", "Как зовут чёрного кота в «Ведьминой службе доставки»?", ["Дзидзи", "Джиджи"]),
      order("films", "В каком порядке выходили эти фильмы?", ["Навсикая из Долины ветров", "Мой сосед Тоторо", "Принцесса Мононоке", "Ходячий замок"], { settings: { value: 400 }, reveal: [{ type: "text", text: "1984, 1988, 1997 и 2004 год" }] }),
      nearest("yourname", "В каком году вышел фильм «Твоё имя»?", 2016, [1995, 2025], undefined, { settings: { value: 200 } }),
    ] }] }) },
  { id: "speed-evening", title: "На скорость", description: "Телевизор и телефоны, облик «Аркада»: короткие таймеры, штрафы и вопросы на кнопку «Знаю!»",
    config: evening("arcade", "На скорость", { defaults: { judge: "assisted", shuffleOptions: "shared", value: 200, penalty: 100, timers: { answerSeconds: 15, buzzSeconds: 15 } }, rounds: [{ id: "speed", title: "На скорость", questions: [
      choice("goku", "Какими становятся волосы Гоку в первой форме супер-сайяна?", ["Золотыми", "Красными", "Зелёными", "Белыми"]),
      text("straw", "Как зовут капитана пиратов Соломенной Шляпы?", ["Луффи", "Монки Д. Луффи"], { settings: { mode: "buzz", timers: { answerSeconds: 30 } } }),
      multi("pokemon", "Кто из них покемон?", ["Пикачу", "Мяут", "Снорлакс"], ["Агумон", "Дораэмон", "Тоторо"], { settings: { value: 300, timers: { answerSeconds: 20 } } }),
      text("ryuk", "Как зовут бога смерти, который уронил свою тетрадь в мир людей?", ["Рюк"], { settings: { mode: "buzz", timers: { answerSeconds: 30 } } }),
      choice("zoro", "Сколькими мечами сражается Зоро?", ["Тремя", "Двумя", "Одним", "Четырьмя"], { settings: { timers: { answerSeconds: 10 } } }),
    ] }] }) },
  { id: "festival-evening", title: "Большой вечер", description: "Телевизор и телефоны, облик «Мацури»: три раунда, цена растёт, последний играют на кнопку",
    config: evening("matsuri", "Большой вечер", { defaults: { judge: "assisted", shuffleOptions: "shared", timers: { answerSeconds: 40 } }, rounds: [
      { id: "warm", title: "Разминка", questions: [
        choice("hat", "Что носит на голове Луффи?", ["Соломенную шляпу", "Цилиндр", "Корону", "Шлем"]),
        text("doraemon", "Как зовут синего кота-робота из будущего?", ["Дораэмон"]),
      ] },
      { id: "cinema", title: "Большое кино", settings: { value: 200 }, questions: [
        match("directors", "Кто снял эти фильмы?", [["Акира", "Кацухиро Отомо"], ["Паприка", "Сатоси Кон"], ["Могила светлячков", "Исао Такахата"], ["Призрак в доспехах", "Мамору Осии"]], { settings: { value: 400, timers: { answerSeconds: 60 } } }),
        nearest("oscar", "В каком году «Унесённые призраками» получили «Оскар»?", 2003, [1990, 2024]),
      ] },
      { id: "sprint", title: "Финишная прямая", settings: { mode: "buzz", value: 300, penalty: 150, timers: { buzzSeconds: 20 } }, questions: [
        text("yubaba", "Как зовут хозяйку купален из «Унесённых призраками»?", ["Юбаба"]),
        text("leaf", "Какой титул носит глава Деревни Скрытого Листа?", ["Хокагэ", "Хокаге"]),
      ] },
    ] }) },
];
export const PRESETS: ConfigPreset[] = [
  {
    id: "classic",
    title: "Классический",
    description: "Все отвечают тайно, алгоритм, три демонстрационных вопроса",
    config: {
      title: "Quizor: классика",
      rules: {
        rounds: [{ id: "classic", title: "Разминка", questions: classic }],
      },
      series: { rounds: 1 },
      timer: { turnSeconds: 0 },
    },
  },
  {
    id: "board",
    title: "Табло",
    description: "Два табло 5×5, особые вопросы, отсев тем и финальные ставки",
    config: {
      title: "Quizor: табло",
      rules: {
        presenter: "optional",
        rounds: [board(1), board(2)],
        final: {
          type: "elimination-wager",
          eligibility: "all",
          questions: [
            {
              ...q("f1", "Сколько сторон у треугольника?", "Три"),
              theme: "Геометрия",
            },
            { ...q("f2", "Какой спутник у Земли?", "Луна"), theme: "Космос" },
            {
              ...q("f3", "Как называется столица Франции?", "Париж"),
              theme: "Города",
            },
          ],
        },
      },
      series: { rounds: 1 },
      timer: { turnSeconds: 0 },
    },
  },
  {
    id: "presenter",
    title: "С ведущим",
    description: "Устные ответы на кнопке; без ведущего — голосование",
    config: {
      title: "Quizor с ведущим",
      rules: {
        presenter: "optional",
        defaults: { mode: "buzz", judge: "assisted" },
        rounds: [
          {
            id: "oral",
            questions: [
              {
                id: "oral1",
                prompt: "Назовите столицу Японии",
                fields: [{ id: "answer", type: "oral", reference: "Токио" }],
              },
            ],
          },
        ],
      },
      series: { rounds: 1 },
      timer: { turnSeconds: 0 },
    },
  },
  {
    id: "blitz",
    title: "Блиц",
    description: "Общий таймер, раскрытие в конце раунда",
    config: {
      title: "Quizor: блиц",
      rules: {
        defaults: {
          reveal: "round",
          timers: { roundSeconds: 120, answerSeconds: 15 },
        },
        rounds: [{ id: "blitz", title: "Блиц", questions: classic }],
      },
      series: { rounds: 1 },
      timer: { turnSeconds: 0 },
    },
  },
  {
    id: "estimate",
    title: "Оценка",
    description: "Числа, ближайший ответ и штраф за большой промах",
    config: {
      title: "Quizor: оценка",
      rules: {
        rounds: [
          {
            id: "numbers",
            questions: [
              {
                id: "steps",
                prompt: "Сколько метров в километре?",
                fields: [
                  {
                    id: "answer",
                    type: "number",
                    target: 1000,
                    steps: [
                      {
                        condition: { type: "range", min: 990, max: 1010 },
                        grade: "correct",
                      },
                      {
                        condition: { type: "nearest", rank: 1 },
                        grade: "correct",
                      },
                      {
                        condition: {
                          type: "distance",
                          op: "gt",
                          value: 100,
                          unit: "percent",
                        },
                        grade: "fail",
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      series: { rounds: 1 },
      timer: { turnSeconds: 0 },
    },
  },
  {
    id: "solo",
    title: "Соло",
    description: "Свой темп и самопроверка устных ответов",
    config: {
      title: "Quizor: соло",
      rules: {
        players: { min: 1, max: 1 },
        defaults: { pacing: "self", judge: "self" },
        rounds: [
          {
            id: "solo",
            questions: [
              {
                id: "solo1",
                prompt: "Назовите три агрегатных состояния вещества",
                fields: [
                  {
                    id: "answer",
                    type: "oral",
                    reference: "Твёрдое, жидкое, газообразное",
                  },
                ],
              },
            ],
          },
        ],
      },
      series: { rounds: 1 },
      timer: { turnSeconds: 0 },
    },
  },
  ...EVENINGS,
];
