# Окружение разработки

Как поднять Asobiba, где лежат база и файлы и чем проверять изменения. Это монорепо
на npm workspaces. Пакеты отдают исходники TypeScript, сборки пакетов нет: сервер
запускается через `tsx`, сайт собирает Vite, тесты гоняет Vitest.

## Где код

- [`package.json`](../../package.json) — workspaces `packages/*`, `games/*`, `apps/*` и скрипты:
  - `dev` — `concurrently` запускает `dev:server` (миграции, затем `tsx watch apps/server/src/main.ts`, :8787) и `dev:web` (Vite, :5173);
  - `build` — сборка сайта в `apps/web/dist`; `start` — миграции и сервер в режиме production на :8787 вместе с сайтом;
  - `test` (`vitest run`), `typecheck`, `db:migrate`, `db:deploy`, `db:generate`, `invite`;
  - `postinstall` генерирует Prisma-клиент в `apps/server/src/generated/prisma` (папка в `.gitignore`).
- [`scripts/prisma.mjs`](../../scripts/prisma.mjs) — точка входа в Prisma CLI: читает `.env`, подставляет абсолютный `DATABASE_URL` по умолчанию (`storage/asobiba.db`) и запускает CLI из корня. После `migrate dev` сам вызывает `generate`: в Prisma 7 миграция клиент не перегенерирует.
- [`prisma.config.ts`](../../prisma.config.ts) — конфиг CLI Prisma 7: путь схемы, папка миграций, адрес базы. В `schema.prisma` адреса больше нет (P1012). Относительный `DATABASE_URL` теперь отсчитывается от корня репозитория, а не от `apps/server/prisma/`; надёжнее абсолютный путь.
- [`apps/server/prisma/`](../../apps/server/prisma/) — схема и миграции. Prisma 7.10.1, генератор `prisma-client`, клиент работает через адаптер [`apps/server/src/sqlite.ts`](../../apps/server/src/sqlite.ts) ([server.md](server.md)).
- [`apps/server/src/env.ts`](../../apps/server/src/env.ts) — переменные окружения и умолчания.
- [`tsconfig.json`](../../tsconfig.json) — один проект на все пакеты (`moduleResolution: Bundler`, `verbatimModuleSyntax`).
- [`vitest.config.ts`](../../vitest.config.ts) и [`scripts/test-setup.ts`](../../scripts/test-setup.ts) — тестовая база и файлы.
- [`scripts/`](../../scripts/) — `invite.ts`, `seed-verify.ts`, `verify-mcp.mjs`, `verify-game.mjs`.
- [`.claude/launch.json`](../../.claude/launch.json) — `asobiba-dev` (весь `npm run dev`, порт 5173) и `asobiba-server` (только сервер, 8787). Обе запускаются через `env PORT=8787 …`: `preview_start` подставляет в окружение `PORT` своего порта (5173), и без этого сервер пытался бы занять порт Vite (`EADDRINUSE`).

## Переменные `.env`

Шаблон — [`.env.example`](../../.env.example). Сам `.env` в `.gitignore`.

- `PORT` (8787), `HOST` (127.0.0.1).
- `PUBLIC_URL` — публичный адрес сайта: из него строятся ссылки на лобби, приглашения, загрузку картинок и адрес MCP. В разработке это Vite `http://localhost:5173`, в продакшене — адрес сервера.
- `DATABASE_URL` — по умолчанию абсолютный путь к `storage/asobiba.db`. `ASOBIBA_STORAGE_DIR` — по умолчанию `storage/`.
- `COOKIE_SECURE=1` — куки только по HTTPS (на сервере за Caddy).
- `ASSET_URL_ALLOW_PRIVATE=1` — разрешить импорт картинок с приватных адресов. Только для тестов.
- `ASOBIBA_MCP_TOKEN` — личный токен для [`.mcp.json`](../../.mcp.json).
- `DOUGA_URL` — адрес douga для импорта снимков (`http://127.0.0.1:3000` локально, внутренний адрес на сервере). См. [video.md](video.md).

## Данные

- SQLite `storage/asobiba.db`. Модели — в [schema](../../apps/server/prisma/schema.prisma), описаны в [server.md](server.md).
- `storage/` в `.gitignore`:
  - `assets/<userId>/<assetId>.<ext>` — картинки пула;
  - `test/` — база и файлы тестов, пересоздаются перед каждым `npm test`;
  - `verify/accounts.json` — проверочные аккаунты и токен (`seed-verify.ts`);
  - `verification/<задача>/` — доказательства живых проверок.

## Как устроено

- Первый запуск: `npm install`, `cp .env.example .env`, `npm run invite` (первое приглашение на пустой базе всегда админское), `npm run dev`, открыть ссылку приглашения.
- Схема: правка `schema.prisma` → `npm run db:migrate -- --name <что>` → перезапуск `npm run dev`. `dev:server` и `start` сами применяют миграции (`migrate deploy`).
- Тесты: файлы `**/*.test.ts(x)` во всех пакетах, среда node, файлы идут последовательно. Интеграционные тесты сервера — `apps/server/src/**/*.int.test.ts`: поднимают настоящий Fastify (часто на случайном порту) с тестовой базой `storage/test/test.db`, которую `test-setup.ts` пересоздаёт миграциями перед прогоном. Базу разработки тесты не трогают, поэтому их можно гонять при работающем `npm run dev`. `ASOBIBA_TEST_ROOT=storage/test-<имя>` даёт прогону свою базу: части набора можно запускать одновременно.
- Обязательная тройка после последних правок, в этом порядке: `npm test` → `npm run build` → `npx tsc --noEmit`.

## Создание чистой SQLite-базы

Prisma 7 на macOS может возвращать пустую `Schema engine error` при migrate deploy
в отсутствующий файл. Обёртка `scripts/prisma.mjs` перед deploy атомарно создаёт пустой
файл через `ax`; существующую базу не изменяет. Проверка — `prisma-cli.test.ts`.
Это требуется и свежему checkout, и test globalSetup, пересоздающему storage/test.

## Грабли

- Порт 3000 занят Douga. Asobiba живёт на 8787 и 5173. Перед `npm run dev` проверь оба: `lsof -nP -iTCP:8787 -sTCP:LISTEN; lsof -nP -iTCP:5173 -sTCP:LISTEN`. У Vite `strictPort`, второй экземпляр не уедет на другой порт.
- Если сессия Claude запущена из папки Douga, `preview_start` берёт `.claude/launch.json` Douga и поднимает её dev-сервер. Сервер Asobiba тогда запускай фоновой командой (`npm run dev:server` с логом в `storage/verification/…`), а в браузере открывай адрес через `preview_start {url}`.
- `Match.seed` — знаковый `INT` в SQLite: зерно партии берётся 31-битным (`randomSeed`). Беззнаковое 32-битное ломало старт партии примерно в половине случаев.
- Версии Prisma закреплены точно (`7.10.1`): тег `latest` у пакета `prisma` указывает на кандидат Prisma 8 — другую ORM с другим API. Подсказка CLI «npm i prisma@latest» поставит именно её. Prisma 8 пока не подходит: SQLite там экспериментальный, а даты из нашей базы не читаются (задача 03).
- `better-sqlite3` — нативный модуль: после смены версии Node нужен `npm rebuild`.
- Пакеты `@douga/*` подключены через `file:../douga/packages/*`: соседняя папка `../douga` нужна уже для `npm install`. После обновления douga — снова `npm install`, версии Remotion должны совпасть.
- В [`.claude/launch.json`](../../.claude/launch.json) есть `douga-dev` для живых проверок видео. Сборка douga (`npm run build`) ломает её работающий dev-сервер: перед сборкой его останавливают.
- `npm run dev` пишет логи сервера в JSON (pino). Для чтения удобно `| grep -v '"incoming request"'`.

## Как проверить

- `npm test` → `npm run build` → `npx tsc --noEmit`.
- Живой сервер: `npx tsx --env-file-if-exists=.env scripts/seed-verify.ts`, затем `node scripts/verify-mcp.mjs --out storage/verification/<run>` и `node scripts/verify-game.mjs`.
- Сайт: `npm run dev`, браузер на `http://localhost:5173`, вход под `verify-a`/`verify-b` из `storage/verify/accounts.json`.

## Живая проверка Yomifuda

`node scripts/verify-yomifuda.mjs` против запущенного dev и seed-verify проходит настоящий
MCP,3WS+наблюдателя, права картинок, reconnect, ранние/повторные/старые ходы, оба тай-брейка,
60карт/20боёв, симуляцию и два PNG. `--backend-only` пропускает только PNG.
`--browser` готовит лобби для последнего игрока в браузере и ведёт проверочных peer-игроков;
`--players 6` проверяет плотную раскладку. Данные/секреты остаются в storage, ссылка в browser-lobby.json.
`--resume-browser` возобновляет peer-процесс после рестарта dev, сохраняя существующее лобби.
`--hand 5` задаёт руку, `--reduced-motion` отключает движение в проверочном конфиге;
`--web http://localhost:8787` даёт ссылку на локальную собранную версию вместо Vite.
Cookies peers для возобновления лежат только в игнорируемом browser-peer-sessions.json;
не выводить этот файл в чат и не добавлять в git.
Для браузерного showcase нужны showcase-config.json и собственные портреты в storage/verification/09-yomifuda/;
протокол без браузера работает без них, с необязательным imported-portraits.json для ACL реальных картинок.

## Живая проверка Раскладки

`node scripts/verify-sorting.mjs` против запущенного dev и `seed-verify` (четыре аккаунта: verify-a — телевизор).
`--browser --look sakura --preset own-categories --rounds 2` открывает лобби для браузера, `--start-in-browser` оставляет старт
хозяину на странице, `--wait-start` ждёт строку в stdin, `--host-plays` сажает хозяина игроком. Чтобы не трогать свою базу, задайте dev и seed-verify
`DATABASE_URL` и `ASOBIBA_STORAGE_DIR` внутри `storage/verification/`.

## История

- [задача 01](../features/01-rebuild/README.md) — пересборка на TypeScript, монорепо, SQLite и миграции
- [задача 03](../features/03-prisma-7/README.md) — переход на Prisma 7.10.1, `prisma.config.ts`, клиент в `src/generated`
- [задача 07](../features/07-video-games/README.md) — `DOUGA_URL` и пакеты douga из соседней папки

## Деплой

`Dockerfile` собирает Linux-образ asobiba. Workflow `Production` проверяет запуск, публикует тег полного SHA в GHCR и выкатывает его по команде [deploy](../../.claude/skills/deploy/SKILL.md). Данные SQLite и медиа находятся в отдельном каталоге данных на сервере. HTTPS обслуживает Caddy на порту `8445`.

Образ включает режим `PROVISIONED_ACCOUNTS_ONLY=1`. Новые аккаунты создаёт администратор через `scripts/provision-account.ts`. Пароль передаётся через stdin.


## Медиа для ИИ-игрока

Сервер возвращает кадр или короткий фрагмент, видимый месту. При первом `npm run dev:server` собирается композиция в `apps/server/dist/player-scene`. Принудительная сборка композиции — `node scripts/build-player-scene.mjs`. В production её создаёт обычный `npm run build`, образ содержит Chromium и ffmpeg. Для локального запуска можно задать `REMOTION_BROWSER_EXECUTABLE` и `ASOBIBA_FFMPEG`. На macOS по умолчанию используется установленный Google Chrome. В разработке сервер сначала ищет ffmpeg в соседнем checkout Douga, затем в PATH.

## Живая проверка вечера Quizor

`node scripts/verify-quizor-tv.mjs` против запущенного dev и `seed-verify`: агент готовит вечер по MCP с картинками и звуком,
verify-a — телевизор, три игрока и ИИ-ведущий проходят все виды полей, правки хозяина, потерю ИИ и экрана, около 20 секунд.
`--browser [--look manga | --preset facts-evening] [--no-ai] [--host-plays] [--slow 1500]` открывает лобби для браузера:
verify-a листает, verify-b отвечает с телефона, остальные играют сами. Строки `detach` и `attach` в stdin отключают и возвращают ИИ.
