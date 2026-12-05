# Матрица FR-01…FR-18

Статусы: **Реализовано** — соответствующее поведение есть в коде; **Локально проверено** — покрыто тестом/локальным сценарием; **Платформа не проверена** — нужен запуск в Яндекс Играх. Каталог кейсов адаптивен и доступен клавиатурой; изображения используют placeholders с fallback без неподтверждённых сторонних ассетов.

| ID | Реализация / критерий | Проверка / статус |
|---|---|---|
| FR-01 | Пять переходящих разделов; состояние в едином runtime store | переходы реализованы; новый browser smoke написан, но не запущен |
| FR-02 | freshState: 1000, пустой inventory, счётчики 0; local load без повторного grant; schema 1 saves без новой reward-operation log мигрируются без потери данных | domain/storage tests; предыдущая схема load проверена |
| FR-03 | Ссылка-карточка только с изображением/названием/ценой; экран кейса показывает состав, стоимость предметов и вероятности | config/domain validation; browser smoke обновляется для catalog→details |
| FR-04 | Атомарное открытие 1–10: общий баланс, списание, все предметы и счётчик меняются одной операцией; invalid count/недостаток/invalid result — no-op | domain tests для batch boundaries, balance, invalid count и atomicity |
| FR-05 | Фиксированные шансы; результаты сохраняются до анимации, рулетка останавливается на выбранном результате; reduced motion | boundary tests + browser scenario |
| FR-06 | Список экземпляров, имя, цена, количество; иконка пока нейтральная заглушка | duplicate valuation test; browser smoke: inventory отображается; внешний визуальный каталог незавершён |
| FR-07 | Продажа экземпляра и пакетная продажа непроданных результатов текущего открытия, атомарно и идемпотентно | domain tests + browser sale/repeat flow |
| FR-08 | Выбор принадлежащих экземпляров; 1–6 уникальных instance ID, одинаковые skin IDs разрешены | tests на два одинаковых и 7 предметов |
| FR-09 | Ставка/процент до запуска; превышение 75, отсутствие вещей и некорректная доплата блокируют запуск | 75% разрешён и 75.5% отклонён без округления; тест |
| FR-10 | Расход до RNG resolve, attempt на win/loss, успех добавляет цель | unit tests cover both win and loss; loss test asserts spent items/top-up and attempts increment, successes unchanged |
| FR-11 | Яндекс rewarded-video `onRewarded` only; уникальный operation ID и dedupe; локальный mock не выдаёт деньги | duplicate callback/idempotency tests; browser smoke подтвердил отказ local/prod adapter без начисления; live SDK недоступен |
| FR-12 | Три отдельные claim цепочки, накопительный счётчик, claim once, этапы 1–4 | domain test; все пороги представлены в конфиге |
| FR-13 | ActiveClock suspends hidden/paused periods, local save каждые 10 секунд, visibility/pagehide flush | pure clock test; browser smoke подтвердил reload сохранённого guest balance/inventory (не проверяет скрытую вкладку) |
| FR-14 | Гостевой режим и пояснение отсутствия переноса; отмена auth оставляет гостевое состояние | `enterAccount` cancellation test; browser smoke проверил доступность guest flow; реальный dialog не проверен |
| FR-15 | Ошибка SDK/local load и неизвестная schema не трактуются как новый профиль; действия блокируются, профиль показывает retry; подтверждённо пустой аккаунт инициализируется, guest не сливается | `enterAccount` cancellation/null/error, old schema migration, unknown cloud schema, corrupt local preservation tests; browser smoke проверил guest UI/reload; live SDK не проверен |
| FR-16 | Version-2 cloud envelope с revision/commit ID; account-scoped durable pending; перед отправкой читается cloud base; divergent revision блокирует запись, игровой state/timer блокируются, профиль предлагает взять облако без merge, pending сохраняется как локальный conflict-backup | tests: divergent upload blocked/no write, reload detects stale pending, account isolation, remote read failure preservation, flush-confirmed retry; реальное второе устройство не проверено; между preflight и write остаётся TOCTOU без CAS |
| FR-17 | Профиль выводит имя/fallback, баланс, инвентарь, case/upgrades/time, save status | browser smoke проверил переход в профиль; подробная визуальная сверка не проводилась |
| FR-18 | Синхронный busy lock защищает повторный клик; operation-ID защищает ad re-delivery | domain/ad/storage checks; browser smoke подтвердил одно списание при rapid double-click |

## Case flow / accessibility

Ссылка-карточка кейса содержит только визуал, название, цену; детали дают количество 1–10, общую стоимость, состав/шансы. Повторяет тот же кейс и количество после новой проверки баланса. Продажа текущего набора исключает уже проданные экземпляры; остальные остаются в инвентаре при навигации/reload. Mobile grid и `prefers-reduced-motion` предусмотрены в стилях.

## Известные внешние ограничения

- Локальный Chromium browser smoke выполнен на dev и production; это не заменяет проверку внутри Яндекс Игр. Воспроизводимый скрипт — `tests/browser-smoke.mjs` (см. README).
- Реальная выдача рекламы, auth dialog, облачная синхронизация, консоль разработчика и публикация требуют прав/окружения Яндекс Игр.
- Конфликты одновременных аккаунтных сессий не разрешаются атомарно: в доступном SDK adapter нет compare-and-swap; UI не обещает корректное объединение.
- 15 candidate names имеют Steam Market search/listing references, но отдельные иконки отсутствуют. Facepunch fan-content guidelines и Steam Subscriber Agreement не подтверждают права встроить игровые иконки в стороннюю игру; нужен явный asset permission/отдельная подходящая лицензия.

## Четыре gate готовности

1. **Локальная реализация/регрессии — пройдено:** 26 Node tests и production build; прежний HTTP smoke предшествовал текущему изменению UI.
2. **Browser UI acceptance — написан, но не исполнен:** `tests/browser-smoke.mjs` покрывает новый case flow и существующие регрессии. Chromium/Playwright runtime недоступны, а managed browser поддерживает только public-page read-only capture; артефакт старого UI не подтверждает текущий сценарий.
3. **Права на изображения — не пройдено:** используются нейтральные placeholders; нужны подтверждённые права или подходящая лицензия на реальные ассеты.
4. **Live Yandex/публикация — не пройдено:** нужны preview/доступы для авторизации, cloud, rewarded ads, developer console и publication checks.
