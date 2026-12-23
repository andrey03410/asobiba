import type { ConfigPreset } from "@asobiba/sdk";
import type { Category, DemoPortrait, DemoPoster, Item } from "./rules";

/** Fictional people drawn in code: presets and previews never need anybody's files. */
const CAST: [DemoPortrait, string, string][] = [
  ["akari", "Акари Мидзуно", "Город над приливом"], ["ren", "Рэн Куросава", "Последний маяк"], ["yuzuru", "Юдзуру Хаяма", "Клинок полуночи"],
  ["mio", "Мио Танабэ", "Город над приливом"], ["sora", "Сора Аидзава", "Письма с орбиты"], ["haru", "Хару Ногами", "Чайная у моста"],
  ["nana", "Нана Кисараги", "Письма с орбиты"], ["kai", "Кай Одзаки", "Клинок полуночи"], ["toma", "Тома Сирахама", "Чайная у моста"],
  ["rin", "Рин Асахина", "Последний маяк"], ["leo", "Лео Вакацуки", "Письма с орбиты"], ["shin", "Син Морикава", "Клинок полуночи"],
];
export function demoCharacters(count = CAST.length): Item[] {
  return CAST.slice(0, count).map(([demo, name, title]) => ({ id: demo, kind: "character", name, title, image: { demo }, adult: true }));
}
const SHOWS: [DemoPoster, string, string][] = [
  ["tide", "Город над приливом", "2019"], ["beacon", "Последний маяк", "2021"], ["midnight", "Клинок полуночи", "2016"],
  ["orbit", "Письма с орбиты", "2023"], ["teahouse", "Чайная у моста", "2018"], ["clockbirds", "Сад механических птиц, которые помнят лето", ""],
  ["lanterns", "Ночь фонарей", "2020"], ["glacier", "Ледник номер семь", "2014"], ["octopus", "Кафе «Осьминог»", "2022"], ["northline", "Северная линия", "2017"],
];
export function demoPosters(count = SHOWS.length): Item[] {
  return SHOWS.slice(0, count).map(([demo, name, title]) => ({ id: demo, kind: "poster", name, title, image: { demo }, adult: false }));
}
const category = (id: string, label: string, tone: Category["tone"], icon: Category["icon"], capacity: Category["capacity"] = "any"): Category => ({ id, label, tone, icon, capacity });

export const KMK = [category("kiss", "Kiss", "love", "heart", "one"), category("marry", "Marry", "gold", "ring", "one"), category("kill", "Kill", "danger", "blade", "one")];
export const TIERS = [category("s", "S", "gold", "crown"), category("a", "A", "fire", "star"), category("b", "B", "fresh", "up"), category("c", "C", "calm", "dot"), category("d", "D", "dark", "down")];
export const SMASH = [category("smash", "Smash", "love", "flame"), category("pass", "Pass", "calm", "down")];
const CREW = [category("captain", "Капитан", "gold", "crown", "one"), category("friend", "Лучший друг", "sky", "star", "one"), category("roommate", "Сосед по дому", "fresh", "home", "one"), category("rival", "Соперник", "danger", "bolt", "one")];

const ids = (...list: DemoPortrait[]) => list;
/** Ten people for tops and nine for grids: the same faces may come back under another question. */
const TEN = demoCharacters(10).map((c) => c.id), NINE = demoCharacters(9).map((c) => c.id);

export const SORTING_PRESETS: ConfigPreset[] = [
  { id: "kiss-marry-kill", title: "Kiss / Marry / Kill", description: "Три персонажа, три категории, каждая ровно для одного. Облик «Голограмма»",
    config: { rules: { players: 3, blocks: [{ mode: "sort", id: "kmk", title: "Kiss / Marry / Kill", categories: KMK, perRound: 3, rounds: 4, items: demoCharacters() }] }, visual: { look: "holo" } } },
  { id: "best-of-six", title: "Выбери лучшего", description: "Шесть персонажей и свой вопрос в каждом раунде: капитан, злодей, напарник. Облик «Аркада»",
    config: { rules: { players: 3, blocks: [{ mode: "pick", id: "best", title: "Выбери лучшего", pick: 1, perRound: 6, rounds: 4, items: demoCharacters(), questions: [
      { title: "Кого взять капитаном?", items: ids("akari", "ren", "yuzuru", "mio", "sora", "haru") }, { title: "Кто лучший злодей?", items: ids("nana", "kai", "toma", "rin", "leo", "shin") },
      { title: "Кому доверить кота?", items: ids("shin", "haru", "akari", "toma", "mio", "leo") }, { title: "С кем в поход?", items: ids("rin", "sora", "ren", "kai", "nana", "yuzuru") }] }] }, visual: { look: "arcade" } } },
  { id: "top-five", title: "Топ-5", description: "Десять персонажей, пять мест по порядку и общий топ компании. Облик «Мацури»",
    config: { rules: { players: 3, blocks: [{ mode: "pick", id: "top", title: "Топ-5", pick: 5, ordered: true, perRound: 10, rounds: 3, items: demoCharacters(), questions: [
      { title: "Топ-5 персонажей", items: TEN }, { title: "Топ-5 наставников", items: [...TEN].reverse() }, { title: "Топ-5 соседей по дому", items: [...TEN.slice(5), ...TEN.slice(0, 5)] }] }] }, visual: { look: "matsuri" } } },
  { id: "top-anime", title: "Топ-5 аниме", description: "Топ из десяти постеров: на карточках сами аниме. Облик «Аркада»",
    config: { rules: { players: 3, blocks: [{ mode: "pick", id: "shows", title: "Топ-5 аниме", pick: 5, ordered: true, perRound: 10, rounds: 1, items: demoPosters() }] }, visual: { look: "arcade" } } },
  { id: "one-line", title: "Забери одну линию", description: "Сетка 3×3: ряд, столбец или диагональ ваши, остальные шесть теряются. Облик «Голограмма»",
    config: { rules: { players: 3, blocks: [{ mode: "line", id: "line", title: "Забери одну линию", rounds: 3, items: demoCharacters(), questions: [
      { title: "Забери одну линию", items: NINE }, { title: "Кто полетит с вами?", items: [...NINE].reverse() }, { title: "Кого спасёте?", items: ids("leo", "akari", "kai", "shin", "mio", "ren", "rin", "haru", "sora") }] }] }, visual: { look: "holo" } } },
  { id: "save-two", title: "Спаси двоих", description: "Шестеро в беде, спасти можно только двоих, без мест. Облик «Сакура»",
    config: { rules: { players: 3, blocks: [{ mode: "pick", id: "save", title: "Спаси двоих", pick: 2, perRound: 6, rounds: 2, items: demoCharacters() }] }, visual: { look: "sakura" } } },
  { id: "tier-list", title: "Тир-лист", description: "Каждому персонажу — тир от S до D, в финале общий тир-лист компании. Облик «Манга»",
    config: { rules: { players: 3, blocks: [{ mode: "sort", id: "tiers", title: "Тир-лист", ordered: true, categories: TIERS, perRound: 3, rounds: 4, items: demoCharacters() }] }, visual: { look: "manga" } } },
  { id: "anime-tier-list", title: "Тир-лист аниме", description: "На карточках сами аниме: постер виден целиком. Облик «Голограмма»",
    config: { rules: { players: 3, blocks: [{ mode: "sort", id: "shows", title: "Тир-лист аниме", ordered: true, categories: TIERS, perRound: 3, rounds: 2, items: demoPosters() }] }, visual: { look: "holo" } } },
  { id: "smash-pass", title: "Smash / Pass", description: "Один персонаж за раунд и быстрый выбор из двух. Облик «Манга»",
    config: { rules: { players: 3, blocks: [{ mode: "sort", id: "smash", title: "Smash / Pass", categories: SMASH, perRound: 1, rounds: 12, items: demoCharacters() }] }, visual: { look: "manga" } } },
  { id: "own-categories", title: "Свои категории", description: "Пример собственных категорий: кого взять в экипаж. Облик «Сакура»",
    config: { rules: { players: 3, tempo: "calm", blocks: [{ mode: "sort", id: "crew", title: "Кого куда?", categories: CREW, perRound: 4, rounds: 3, items: demoCharacters() }] }, visual: { look: "sakura" } } },
  { id: "evening", title: "Весь вечер", description: "Разные раунды подряд: Kiss / Marry / Kill, выбор лучшего, линия и топ-5 в конце. Облик «Мацури»",
    config: { rules: { players: 3, blocks: [
      { mode: "sort", id: "kmk", title: "Kiss / Marry / Kill", categories: KMK, perRound: 3, rounds: 2, items: demoCharacters() },
      { mode: "pick", id: "best", title: "Выбери лучшего", pick: 1, perRound: 6, rounds: 2, items: demoCharacters(), questions: [{ title: "Кого взять капитаном?" }, { title: "Кому доверить кота?" }] },
      { mode: "line", id: "line", title: "Забери одну линию", rounds: 1, items: demoCharacters() },
      { mode: "pick", id: "top", title: "Топ-5 персонажей", pick: 5, ordered: true, perRound: 10, rounds: 1, items: demoCharacters() }] }, visual: { look: "matsuri" } } },
];
