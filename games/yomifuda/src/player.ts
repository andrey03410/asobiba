import { told, type PlayerActionForm, type PlayerGuide, type PlayerOutcome, type PlayerState } from "@asobiba/sdk";
import type { YomifudaState, YomifudaView } from "./game";
import type { YomifudaRules } from "./rules";

export function yomifudaGuide(rules: YomifudaRules): PlayerGuide {
  const { min, max } = rules.scale;
  return {
    state: {
      phase: "choose — все тайно выбирают карту, reveal — карты раскрываются, review — результат открыт и ждёт подтверждений, finished — колода сыграна",
      battle: "номер боя; в действиях это round", battles: "всего боёв в партии",
      attribute: "показатель этого боя: сравнивается только он",
      hand: "ваши карты: cardId для хода, имя, аниме, версия персонажа и картинка для agent_media",
      players: "очки, число карт в руке, сделан ли выбор (played) и подтверждение (ready) каждого места",
      table: "карты на столе; до раскрытия видно только, что карта выложена (hidden). tieTotal — сумма всех показателей карты, её сравнивают при равенстве",
      stock: "сколько карт осталось в общей колоде",
      deck: "после конца партии: все карты и все их значения",
    },
    actions: {
      play: "Тайно выложить карту из руки на показатель этого боя. Карта уходит из руки. Из колоды каждый добирает по одной, пока она не кончится.",
      ready: "Подтвердить, что результат посмотрели. Следующий бой начнётся, когда подтвердят все.",
    },
    outcome: { error: "почему так сходить нельзя", card: "какую карту вы выложите", unknown: "что нельзя узнать заранее" },
    hidden: [
      `Значения всех карт, включая ваши: целые числа от ${min} до ${max}. Оцените их сами по персонажу и его истории.`,
      "Карты соперников и порядок колоды. Показатель следующего боя.",
    ],
    strategy: [
      `Победа в бою приносит ${rules.winPoints}. При равном показателе сравнивают сумму всех показателей карты; если равна и она, каждый получает ${rules.tiePoints}.`,
      "Для каждой карты в руке прикиньте значение по объявленному показателю и по остальным. Выкладывайте ту, что вероятно победит, но бережёт карты, сильные в других показателях.",
      "Заведомо слабый бой отдавайте самой ненужной картой.",
      "agent_brief отдаёт history — значения, раскрытые в прошлых боях. Сверяйте с ними свои оценки: так видно, насколько щедро составитель ставит числа.",
    ],
  };
}

export function yomifudaState(view: YomifudaView): PlayerState {
  const card = (entry: YomifudaView["hand"][number]) => told({ name: entry.name, anime: entry.anime, version: entry.version, imageAsset: entry.image?.asset });
  return {
    phase: view.phase, battle: view.round, battles: view.totalRounds,
    ...(view.phase === "finished" ? {} : { attribute: told({ label: view.attribute.label, description: view.attribute.description }) }),
    ...told({
      hand: view.hand.map((entry) => ({ cardId: entry.id, ...card(entry) })),
      players: view.players.map(({ seat, score, handCount, played, ready }) => ({ seat, score, handCount, played, ready })),
      table: view.table.map((entry) => entry.hidden ? entry : told({ seat: entry.seat, ...card(entry.card), value: entry.value, points: entry.points, winner: entry.winner, tieTotal: entry.tieTotal })),
      stock: view.stockCount,
      deck: view.finalDeck?.map((entry) => ({ name: entry.name, anime: entry.anime,
        values: Object.fromEntries(Object.entries(entry.values).map(([id, value]) => [view.attributes?.find((a) => a.id === id)?.label ?? id, value])) })),
    }),
  };
}

export function yomifudaOutcome(view: YomifudaView, _seat: number, move: PlayerActionForm): PlayerOutcome | null {
  if (move.type !== "play") return null;
  const card = view.hand.find((entry) => entry.id === move.fields?.cardId);
  if (!card) return { error: "Такой карты нет в вашей руке" };
  return { card: `${card.name} (${card.anime})`, unknown: `${view.attribute.label} этой карты и карты соперников` };
}

/** Every battle already revealed to the whole table, the current one included. */
export function yomifudaHistory(s: YomifudaState): unknown[] {
  const attribute = (id: string) => s.rules.attributes.find((a) => a.id === id)?.label ?? "";
  const open = s.phase === "choose" ? [] : [{ round: s.round, attributeId: s.attributeId, chosen: s.chosen, outcome: s.outcome }];
  const past = [...(s.history ?? []), ...open.filter((battle) => !(s.history ?? []).some((h) => h.round === battle.round))];
  return past.map((battle) => ({ battle: battle.round, attribute: attribute(battle.attributeId),
    cards: battle.outcome.map((o) => {
      const card = s.cards.find((c) => c.id === battle.chosen[o.seat])!;
      return { seat: o.seat, name: card.name, anime: card.anime, value: o.value, winner: o.winner, ...(o.tieTotal === undefined ? {} : { tieTotal: o.tieTotal }) };
    }) }));
}
