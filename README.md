# InternQ

Учебная платформа стажировок для студентов и работодателей Казахстана. Приложение содержит демонстрационные профили, стажировки, отклики, ленту и рабочие инструменты подбора.

## Состояние

Это локальная версия. Регистрация и вход по email работают, доступ к чужим записям закрыт. Восстановление пароля, подтверждение email и вход через Google отсутствуют. Приложение ещё не настроено для размещения в интернете. Загрузка личных CV и отправка почты также отсутствуют. Подробности и оставшиеся функции перечислены в [PLAN.md](PLAN.md) и [FEATURES.md](FEATURES.md).

## Запуск

Нужны Python 3.12 или новее, Node.js 20 или новее, npm и Git. Основной проверенный режим использует SQLite. Для PostgreSQL предусмотрены переменные окружения.

Из корня проекта на Ubuntu или Arch Linux выполните команды.

```bash
python3 -m venv backend/.venv
source backend/.venv/bin/activate
python -m pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
cd backend
set -a
source .env
set +a
python manage.py migrate
python manage.py runserver 127.0.0.1:18765
```

Во втором терминале из корня проекта выполните команды.

```bash
cd frontend
npm ci
npm run dev
```

Откройте [http://127.0.0.1:5173](http://127.0.0.1:5173). Нажмите Create profile и зарегистрируйтесь как студент или работодатель. Под демо-профилями из seed_demo войти нельзя.

## Бесплатный пробный деплой

Конфигурация рассчитана на Vercel для React, Render для Django API и Neon для PostgreSQL. Файл `frontend/vercel.json` проксирует `/api/*` на `https://internq-api.onrender.com`, поэтому браузер общается с API и фронтендом через один origin; сессия и CSRF cookie остаются first-party. Если Render service переименовать, обновите destination в `frontend/vercel.json` и `ALLOWED_HOSTS` в `render.yaml`.

1. Загрузите репозиторий в GitHub. Сейчас у локального checkout нет Git remote, поэтому Render и Vercel пока не могут получить исходники.
2. В Neon создайте PostgreSQL и скопируйте connection string. Не помещайте его в Git или чат.
3. В Render создайте Blueprint из репозитория. `render.yaml` поднимет Django API на бесплатном web service; при создании Blueprint вставьте Neon connection string в секрет `DATABASE_URL`. Render автоматически создаст `DJANGO_SECRET_KEY`. При запуске Django выполнит миграции и заполнит пустую базу демо-компаниями и вакансиями.
4. В Vercel импортируйте тот же репозиторий, задайте Root Directory `frontend`, framework Vite, Build Command `npm run build` и Output Directory `dist`. Rewrite для API находится в `frontend/vercel.json`.
5. После первого Vercel deployment добавьте полученный `*.vercel.app` домен в Firebase Authentication → Authorized domains для Google sign-in.

Бесплатный Render web service может засыпать после простоя, из-за чего первый запрос может отвечать с задержкой. Бесплатная база размещается в Neon отдельно от Render; проверьте актуальные лимиты выбранного Neon плана перед запуском. Смотрите [Render free services](https://render.com/docs/free), [Vercel rewrites](https://vercel.com/docs/routing/rewrites) и [Neon connection strings](https://neon.tech/docs/connect/connect-from-any-app).

Повторный запуск после установки зависимостей доступен через `bash scripts/start.sh`.

### Демонстрационные данные

Скрипт запуска не создаёт демоданные. Для отдельной демонстрационной базы выполните `SEED_DEMO=1 python manage.py seed_demo` из каталога backend. Используйте отдельную базу для демонстраций и тестов.

Команда `python manage.py clear_demo --dry-run` показывает число отслеживаемых демозаписей. `python manage.py clear_demo` удаляет только записи, созданные новой версией seed. При наличии связанных неотслеживаемых данных команда отменяет удаление. Старые записи без отметки происхождения остаются на месте. Сценарии Matching Lab и тестовые данные сохранены в коде и тестах.

### PostgreSQL

Для существующей базы PostgreSQL 16 укажите в `backend/.env` значения `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` и `DB_PORT`. Для локального SQLite оставьте `DB_NAME` пустым. После изменения настроек снова выполните миграции и заполнение демонстрационных данных. Проверка в этой сессии выполнена на SQLite.

### Помощник и Groq

В карточке стажировки кнопка объяснения использует профиль и результаты серверного расчёта. Процент и выполненные требования рассчитываются локально. По умолчанию объяснение формируется по правилам. Для Explain match сервер запрашивает структурированный ответ с кратким резюме и советами по отсутствующим навыкам. Некорректный ответ или незавершённая генерация заменяются локальным объяснением.

Для подключения Groq укажите в `backend/.env`:

```dotenv
AI_PROVIDER=groq
GROQ_API_KEY=ваш_ключ
GROQ_MODEL=openai/gpt-oss-20b
```

Модель можно выбрать в [каталоге Groq](https://console.groq.com/docs/models). Затем загрузите переменные из `.env` в окружение процесса и перезапустите Django, как показано в разделе запуска. Лимиты задаются через `AI_MONTHLY_REQUEST_LIMIT` и `AI_DAILY_USER_LIMIT`. При отсутствии ключа, превышении лимита или ошибке провайдера используется локальный ответ.

Также доступен OpenAI через `AI_PROVIDER=openai`, `AI_API_KEY` и `AI_MODEL`. Адаптер Groq использует [совместимый API](https://console.groq.com/docs/openai). Проверка выполнена с имитацией ответа провайдера. Реальный запрос требует вашего ключа.

### Напоминания

Команда проверяет приближающиеся сроки и запланированные напоминания. Запускайте её вручную или по расписанию.

```bash
cd backend
python manage.py send_reminders
```

### Проверки

```bash
cd backend
python -m pytest
ruff check .
cd ../frontend
npm run lint
npm run test
npm run build
```

Для браузерных тестов запустите оба сервера с отдельной тестовой базой. Тесты создают аккаунты, стажировки и отклики.

```bash
cd frontend
npx playwright install chromium
npm run e2e
```

Если фронтенд запущен на другом порту, задайте `INTERNQ_WEB_URL`. Скриншоты находятся в `qa/screenshots`.

AI was used to help generate parts of this project. Team 10 members review and verify all code, data and claims.

### Фото профиля

В профиле доступно изменение и удаление фото. Редактор позволяет выбрать изображение, настроить масштаб и положение квадратной обрезки. Фото отображается рядом с именем, при отсутствии фото используются инициалы. Фото не участвует в расчёте соответствия.

Проверка формата и размера на стороне сервера пока отсутствует. Вход через Google пока не реализован.
