# InternQ

Учебная платформа стажировок для студентов и работодателей Казахстана. Приложение содержит демонстрационные профили, стажировки, отклики, ленту и рабочие инструменты подбора.

## Состояние

Это локальная демонстрационная версия. Выбор демо-профиля заменяет вход в интерфейсе. Регистрация, вход, восстановление пароля и полноценное разграничение доступа отсутствуют. Приложение не готово к размещению для реальных пользователей. Загрузка личных CV и отправка почты также отсутствуют. Подробности и оставшиеся функции перечислены в [PLAN.md](PLAN.md) и [FEATURES.md](FEATURES.md).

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
python manage.py seed_demo
python manage.py runserver 127.0.0.1:18765
```

Во втором терминале из корня проекта выполните команды.

```bash
cd frontend
npm ci
npm run dev
```

Откройте [http://127.0.0.1:5173](http://127.0.0.1:5173). В меню аватара можно выбрать демо-профиль студента, работодателя или администратора. Начальный профиль — Aisha Sadykova.

Повторный запуск после установки зависимостей доступен через `bash scripts/start.sh`.

### PostgreSQL

Для существующей базы PostgreSQL 16 укажите в `backend/.env` значения `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST` и `DB_PORT`. Для локального SQLite оставьте `DB_NAME` пустым. После изменения настроек снова выполните миграции и заполнение демонстрационных данных. Проверка в этой сессии выполнена на SQLite.

### Помощник

По умолчанию используются локальные правила. Для необязательного подключения OpenAI задайте `AI_PROVIDER=openai`, `AI_API_KEY` и `AI_MODEL` в `backend/.env`. При недоступности провайдера возвращается ответ по правилам. Запросы используют структурированные сведения о навыках и требованиях. Ответы с цифрами отбрасываются. Лимиты запросов задаются через `AI_MONTHLY_REQUEST_LIMIT` и `AI_DAILY_USER_LIMIT`.

Интеграция использует [Responses API](https://developers.openai.com/api/docs/guides/text). Проверен локальный режим без ключа. Запрос к платному провайдеру в этой сессии не выполнялся.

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

Для браузерных тестов запустите оба сервера с отдельной демонстрационной базой. Тесты создают отклики, сообщения и публикации.

```bash
cd frontend
npx playwright install chromium
npm run e2e
```

Если фронтенд запущен на другом порту, задайте `INTERNQ_WEB_URL`. Скриншоты находятся в `qa/screenshots`.

AI was used to help generate parts of this project. Team 10 members review and verify all code, data and claims.
