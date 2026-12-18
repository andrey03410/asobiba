# План

## Задачи

- [x] **1. Тексты и контракт.** `pool-lock.ts`, `assets/service.ts`, `video/service.ts`, `kaname.ts`, `packages/kaname-client/index.d.ts`. Тест `kaname.int.test.ts`: текст отказа и блок `storage` в `/api/kaname/account`.
- [x] **2. Сайт.** `Kaname.tsx`.
- [x] **3. Знания.** `assets.md`.

## Живые проверки

- Тройка. Прод после выпуска: сайт на 8445 отвечает, `/api/kaname/account` владельца отдаёт `storage.poolBytes = null`.
