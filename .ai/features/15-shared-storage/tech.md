# Технические решения

## Исходная система

- `assets/service.ts`, `video/service.ts`, `pool-lock.ts` сравнивают занятое Asobiba с `grant.limits.storageBytes`.
- `kaname.ts` `/api/kaname/account` отдаёт `limits` и `usage`.
- `apps/web/src/Kaname.tsx` выводит «Хранилище · N из лимита».
- `packages/kaname-client` — копия SDK Kaname.

## Решения

### T01. Проверка
- **Решение:** проверка не меняется. Kaname 06 отдаёт `limits.storageBytes` = общий лимит − занятое на других площадках. Asobiba работает и со старым Kaname.

### T02. Контракт
- `index.d.ts` SDK синхронизирован с Kaname: в `Grant` добавлен необязательный блок `storage`.
- `/api/kaname/account` пробрасывает `storage`.

### T03. Тексты
- `poolFullMessage()` в `pool-lock.ts`: в режиме Kaname возвращает текст про общее хранилище, иначе прежний локальный текст.

## Затронутые зоны

- [`.ai/map/assets.md`](../../map/assets.md) — квота
