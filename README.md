# Город говорит спасибо

Мобильный веб-прототип городских заданий для Казани. В приватном демо переключатель в шапке открывает кабинеты жителя, организатора и модератора. У каждого владельца приватного сайта своё пространство с тестовыми данными. Для жителя доступны три тестовых профиля, чтобы прогнать кампанию с независимой перепроверкой.

[Спецификация реализации](IMPLEMENTATION_SPEC.md)

## Локальный запуск

Требуется Node.js 22.13+.

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_strange_devos.sql
npm run dev
```

Откройте показанный в терминале локальный адрес. В режиме разработки доступны тестовый вход, локальная D1 и локальная R2. Миграцию достаточно применить один раз к каждой локальной базе.

## Демонстрация

- У жителя откройте «Интернет», выполните мини-опрос и проверьте историю баллов. Сертификат или другая награда оформляется в «Магазине» по доступному балансу.
- У организатора создайте задание, укажите материалы, режим публикации и проверяющего. В режиме подтверждения публикации откройте заявку у модератора.
- Для фото на экскурсии выберите условия в карточке. Отчёт с новым инструментом появится у модератора. После подтверждения отчёта баллы зачисляются жителю, а инструмент становится проверенным.
- Для кампании по библиотекам отправьте разные ответы по одному адресу от двух тестовых жителей. Перепроверка становится доступна третьему жителю. Сводка видна организатору.
- Покупка мерча сохраняет заказ и адрес. Сертификаты и места на экскурсиях выдаются в демонстрационном формате. Обработка реальной доставки и бронирований остаётся вне демо.

## Настройки моделей

Сервер выбирает провайдера отдельно для текста и изображений через `AI_TEXT_PROVIDER` и `AI_VISION_PROVIDER`. Поддерживаются значения `gigachat`, `openai` и `glm`. Для GigaChat используются `GIGACHAT_AUTH_KEY`, `GIGACHAT_SCOPE`, `GIGACHAT_MODEL` и `GIGACHAT_VISION_MODEL`. Для OpenAI используются `OPENAI_API_KEY` и `OPENAI_MODEL`. Значения задаются в серверной среде Sites или в локальном игнорируемом файле `.dev.vars`.

Для GLM задайте `ZAI_API_KEY` со стандартным API-ключом Z.ai. По умолчанию для текста используется `glm-4.7-flash`, для изображений — `glm-4.6v-flash`. Модели можно задать через `ZAI_TEXT_MODEL` и `ZAI_VISION_MODEL`.

В демо без настроенного провайдера структурированные ответы проверяются по правилам формы. Содержательные отчёты и фото поступают модератору. Инструменты хранятся как настраиваемые последовательности поддерживаемых проверок. Свежий инструмент требует подтверждения отчёта модератором. После подтверждения отчёта применённая версия инструмента считается проверенной.

Сводка кампании использует два совпадающих ответа как демонстрационное правило и отправляет спорный адрес на перепроверку. Карточка с адресом размещается по введённым координатам или в центре выбранного района.

## Визуальные материалы

Изображения в `public/photos/` созданы встроенным ImageGen для прототипа. Они служат иллюстрациями заданий и наград. Карта отображает данные OpenStreetMap с указанием авторства в интерфейсе. Шрифт Manrope распространяется по лицензии SIL OFL.

<details>
<summary>Промпты иллюстраций</summary>

- `hero.webp` — Use case: photorealistic-natural. Asset type: wide cinematic banner for a modern civic web app. Photographic editorial panorama of Kazan, Tatarstan, the Kazan Kremlin and Kul Sharif turquoise mosque clearly readable across the Kazanka river, early summer at warm sundown blue hour, forest green and blue shadows, foliage, natural amber-lit architecture. Buildings and skyline predominantly on the RIGHT HALF, spacious darker green/blue river and foliage toward the LEFT for text overlay to be added later. Wide landscape, true photography, refined and inviting, no text, no marks, no graphics. No stylization or invented extra landmarks.
- `cleanup.webp` — Use case: photorealistic-natural. Asset type: 3:2 task card cover photo. Candid editorial photograph of a few adult volunteers in work gloves collecting litter with black bags on a leafy urban riverside park promenade in Kazan in late spring, seen from side and partly from behind, vivid trees and gentle morning light. Clean optimistic composition, faces are small, clothing neutral and forest green. Natural documentary photography, no text, no logo, no watermark.
- `library.webp` — Use case: photorealistic-natural. Asset type: 3:2 city task card photograph. Quiet modern Kazan public library exterior entrance, tall warm limestone pillars and cool glass facade, simple steps alongside a gently sloped approach, a few tiny people for scale, late afternoon sun, architectural editorial photography. Main composition centered. No legible signs, no logos, no text.
- `merch.webp` — Use case: product-mockup. Asset type: store card promotional photo. A single unprinted sturdy cream cotton tote bag held by natural cotton handles with warm shadows on a sage green studio plinth and wall, next to one folded dark green reusable textile. Beautiful realistic product photography, tactile weave, controlled daylight, clean centered 3:2 horizontal frame with negative space, no lettering or graphics, no brand name, no watermark.

</details>
