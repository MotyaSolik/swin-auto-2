# $winAuto II

Вторая часть криминальной песочницы про город **Свинополис** — теперь в 3D.
Разработка: **СВИНОТА Games**.

- 3D на three.js (`js/vendor/three.min.js`, без интернета и сборщиков).
- Логика игры — из первой части (`js/*.js`), новый 3D-рендер — `js/r3d.js`,
  меню и заставка — `js/title.js`. Онлайн до 10 игроков — `js/net.js` (Firebase, ветка базы `rooms2`, правила — `firebase-rules.json`).
- Камера: сверху под наклоном (по умолчанию) или за машиной — кнопка **КАМ** / клавиша **V**.

## Запуск

Открыть `index.html` в браузере. Управление: WASD/стрелки, E — сесть/выйти,
Пробел — ручник, Q — удар, T — телефон, M — карта, V — камера, Esc — пауза.

## Android

`android/` — WebView-приложение `com.swinauto.two` (ставится рядом с первой частью).
APK собирает GitHub Actions (`.github/workflows/android.yml`) и выкладывает в релизы
(`SwinAuto2.apk`). Ключ подписи лежит зашифрованным в `android/signing/`, для сборки
нужен один секрет репозитория **SIGN_PASSWORD**
(Settings → Secrets and variables → Actions → New repository secret).

## Обновления

Игра сама проверяет новые версии при запуске (Пауза → «Проверить обновления»):
берёт номер последнего релиза `apk-N` этого репозитория и качает `SwinAuto2.apk`.

## Музыка

Музыка радио — Tanner Helland, [free-music](https://github.com/tannerhelland/free-music), лицензия CC BY 4.0 (см. `assets/music/CREDITS.txt`).
