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
];
export function demoPosters(count = SHOWS.length): Item[] {
  return SHOWS.slice(0, count).map(([demo, name, title]) => ({ id: demo, kind: "poster", name, title, image: { demo }, adult: false }));
}
const category = (id: string, label: string, tone: Category["tone"], icon: Category["icon"], capacity: Category["capacity"] = "any"): Category => ({ id, label, tone, icon, capacity });

export const KMK = [category("kiss", "Kiss", "love", "heart", "one"), category("marry", "Marry", "gold", "ring", "one"), category("kill", "Kill", "danger", "blade", "one")];
export const TIERS = [category("s", "S", "gold", "crown"), category("a", "A", "fire", "star"), category("b", "B", "fresh", "up"), category("c", "C", "calm", "dot"), category("d", "D", "dark", "down")];
export const SMASH = [category("smash", "Smash", "love", "flame"), category("pass", "Pass", "calm", "down")];
const CREW = [category("captain", "Капитан", "gold", "crown", "one"), category("friend", "Лучший друг", "sky", "star", "one"), category("roommate", "Сосед по дому", "fresh", "home", "one"), category("rival", "Соперник", "danger", "bolt", "one")];

export const SORTING_PRESETS: ConfigPreset[] = [
  { id: "kiss-marry-kill", title: "Kiss / Marry / Kill", description: "Три персонажа, три категории, каждая ровно для одного. Облик «Голограмма»",
    config: { rules: { players: 3, blocks: [{ id: "kmk", title: "Kiss / Marry / Kill", categories: KMK, perRound: 3, rounds: 4, items: demoCharacters() }] }, visual: { look: "holo" } } },
  { id: "tier-list", title: "Тир-лист", description: "Каждому персонажу — тир от S до D, в финале общий тир-лист компании. Облик «Манга»",
    config: { rules: { players: 3, blocks: [{ id: "tiers", title: "Тир-лист", ordered: true, categories: TIERS, perRound: 3, rounds: 4, items: demoCharacters() }] }, visual: { look: "manga" } } },
  { id: "anime-tier-list", title: "Тир-лист аниме", description: "На карточках сами аниме: постер виден целиком. Облик «Голограмма»",
    config: { rules: { players: 3, blocks: [{ id: "shows", title: "Тир-лист аниме", ordered: true, categories: TIERS, perRound: 3, rounds: 2, items: demoPosters() }] }, visual: { look: "holo" } } },
  { id: "smash-pass", title: "Smash / Pass", description: "Один персонаж за раунд и быстрый выбор из двух. Облик «Манга»",
    config: { rules: { players: 3, blocks: [{ id: "smash", title: "Smash / Pass", categories: SMASH, perRound: 1, rounds: 12, items: demoCharacters() }] }, visual: { look: "manga" } } },
  { id: "own-categories", title: "Свои категории", description: "Пример собственных категорий: кого взять в экипаж. Облик «Сакура»",
    config: { rules: { players: 3, tempo: "calm", blocks: [{ id: "crew", title: "Кого куда?", categories: CREW, perRound: 4, rounds: 3, items: demoCharacters() }] }, visual: { look: "sakura" } } },
];
