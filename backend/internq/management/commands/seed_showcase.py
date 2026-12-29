from datetime import date

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from internq.demo_records import record_demo_creations
from internq.models import Company, Internship, Person, PersonSkill, Skill

COMPANIES = (
    (
        "Alatau Digital Lab",
        "Sample data · продуктовая IT-команда из Алматы. Развиваем веб-сервисы, аналитику и цифровые продукты для бизнеса.",
    ),
    (
        "Steppe Technology Group",
        "Sample data · казахстанская технологическая компания. Команды работают над облачной инфраструктурой, безопасностью и клиентскими продуктами.",
    ),
)

# Ten roles in each of ten internship tracks. Data is deliberately varied so
# the demo search and matching screens show more than one backend vacancy.
TRACKS = (
    {
        "field": "IT",
        "title": "Backend-разработчик (стажёр)",
        "stipend": 50000,
        "focuses": ("REST API", "Django", "PostgreSQL", "авторизация", "интеграции", "тестирование", "SQL", "фоновые задачи", "проектирование API", "обработка данных"),
        "skills": (("Python", "Basic", "Required"), ("SQL", "Basic", "Required"), ("Git", "Basic", "Required"), ("Django", "Basic", "Optional"), ("Docker", "Basic", "Optional")),
        "responsibilities": "- Разрабатывать простые REST API на Django\n- Работать с базой данных и SQL\n- Исправлять ошибки и писать тесты\n- Использовать Git и обсуждать решения с командой",
        "questions": ["Расскажите о своём проекте на backend.", "Сколько часов в неделю вы можете работать?", "Почему вы хотите пройти стажировку у нас?"],
        "audience": "Подойдёт студентам 3–4 курса.",
    },
    {
        "field": "Кибербезопасность",
        "title": "Стажёр по кибербезопасности",
        "stipend": 70000,
        "focuses": ("мониторинг событий", "Linux и hardening", "анализ сетевого трафика", "SIEM", "сканирование уязвимостей", "реагирование на инциденты", "безопасность веб-приложений", "контроль доступа", "анализ логов", "моделирование угроз"),
        "skills": (("Linux", "Basic", "Required"), ("Networking", "Basic", "Required"), ("Python", "Basic", "Optional"), ("SIEM", "Basic", "Optional")),
        "responsibilities": "- Анализировать учебные события безопасности и журналы\n- Помогать проверять настройки Linux и сетевые правила\n- Документировать найденные риски\n- Участвовать в разборе инцидентов вместе с наставником",
        "questions": ["Какой практический проект или лабораторную работу по безопасности вы делали?", "С какими Linux-инструментами вы знакомы?", "Сколько часов в неделю вы можете работать?"],
        "audience": "Подойдёт студентам IT-направлений, которым интересна защита систем.",
    },
    {
        "field": "DevOps",
        "title": "DevOps-инженер (стажёр)",
        "stipend": 80000,
        "focuses": ("Docker", "CI/CD", "Linux-серверы", "мониторинг", "облачная инфраструктура", "GitHub Actions", "автоматизация релизов", "контейнеризация", "скрипты Bash", "надёжность сервисов"),
        "skills": (("Linux", "Basic", "Required"), ("Git", "Basic", "Required"), ("Docker", "Basic", "Required"), ("CI/CD", "Basic", "Optional"), ("Bash", "Basic", "Optional")),
        "responsibilities": "- Поддерживать учебные CI/CD-пайплайны\n- Собирать и запускать сервисы в Docker\n- Автоматизировать повторяющиеся задачи\n- Помогать команде следить за логами и доступностью",
        "questions": ["Расскажите, что вы запускали в Docker.", "Как вы используете Git в командной работе?", "Сколько часов в неделю вы можете работать?"],
        "audience": "Подойдёт студентам, которым интересны инфраструктура и автоматизация.",
    },
    {
        "field": "Frontend",
        "title": "Frontend-разработчик (стажёр)",
        "stipend": 70000,
        "focuses": ("React-компоненты", "TypeScript", "адаптивная вёрстка", "формы и валидация", "доступность интерфейса", "интеграция с API", "состояние интерфейса", "тестирование компонентов", "производительность страниц", "дизайн-система"),
        "skills": (("HTML", "Basic", "Required"), ("CSS", "Basic", "Required"), ("JavaScript", "Basic", "Required"), ("React", "Basic", "Optional"), ("TypeScript", "Basic", "Optional")),
        "responsibilities": "- Создавать интерфейсные компоненты на React\n- Адаптировать страницы под телефон и компьютер\n- Подключать API и обрабатывать состояния загрузки и ошибок\n- Проверять интерфейс и исправлять замечания команды",
        "questions": ["Покажите или опишите интерфейс, который вы создавали.", "С какими JavaScript-фреймворками вы работали?", "Сколько часов в неделю вы можете работать?"],
        "audience": "Подойдёт студентам, которые хотят развиваться во frontend-разработке.",
    },
    {
        "field": "Full-stack",
        "title": "Full-stack разработчик (стажёр)",
        "stipend": 90000,
        "focuses": ("личный кабинет", "интеграция React и API", "сервис бронирования", "авторизация пользователей", "каталог с поиском", "панель управления", "проектирование схем данных", "уведомления", "MVP веб-сервиса", "обработка пользовательских форм"),
        "skills": (("JavaScript", "Basic", "Required"), ("React", "Basic", "Required"), ("SQL", "Basic", "Required"), ("Node.js", "Basic", "Optional"), ("Git", "Basic", "Required")),
        "responsibilities": "- Реализовывать небольшие функции в клиентской и серверной части\n- Подключать интерфейс к API и базе данных\n- Разбирать задачи на небольшие изменения\n- Проверять работу функции и описывать результат",
        "questions": ["Расскажите о проекте, где были и интерфейс, и серверная часть.", "Какие технологии использовали для хранения данных?", "Сколько часов в неделю вы можете работать?"],
        "audience": "Подойдёт студентам с учебными проектами на клиентской и серверной стороне.",
    },
    {
        "field": "Аналитика данных",
        "title": "Аналитик данных (стажёр)",
        "stipend": 80000,
        "focuses": ("SQL-отчёты", "дашборд продуктовых метрик", "очистка данных", "анализ воронки", "Excel-модели", "Tableau-визуализация", "сегментация пользователей", "проверка гипотез", "автоматизация отчётности", "анализ качества данных"),
        "skills": (("SQL", "Basic", "Required"), ("Excel", "Basic", "Required"), ("Data analysis", "Basic", "Required"), ("Python", "Basic", "Optional"), ("Tableau", "Basic", "Optional")),
        "responsibilities": "- Готовить и проверять данные для отчётов\n- Писать SQL-запросы по шаблонам команды\n- Обновлять таблицы и визуализации\n- Кратко объяснять результаты и замечать ограничения данных",
        "questions": ["Расскажите, как вы анализировали набор данных.", "С какими инструментами таблиц или визуализации вы работали?", "Сколько часов в неделю вы можете работать?"],
        "audience": "Подойдёт студентам аналитики, экономики, математики и IT.",
    },
    {
        "field": "Машинное обучение",
        "title": "Стажёр по машинному обучению",
        "stipend": 100000,
        "focuses": ("классификация данных", "подготовка признаков", "оценка качества модели", "обработка текстов", "рекомендации", "эксперименты с моделями", "очистка датасетов", "прогнозирование", "поиск аномалий", "прототип ML-сервиса"),
        "skills": (("Python", "Intermediate", "Required"), ("Statistics", "Basic", "Required"), ("Pandas", "Basic", "Required"), ("scikit-learn", "Basic", "Optional"), ("SQL", "Basic", "Optional")),
        "responsibilities": "- Подготавливать и исследовать учебные датасеты\n- Запускать базовые эксперименты и сравнивать метрики\n- Вести заметки о данных и ограничениях модели\n- Обсуждать результаты с ML-инженером",
        "questions": ["Опишите учебный проект с данными или моделью.", "Какие метрики качества модели вам знакомы?", "Сколько часов в неделю вы можете работать?"],
        "audience": "Подойдёт студентам математики, анализа данных и компьютерных наук.",
    },
    {
        "field": "Тестирование ПО",
        "title": "Инженер по тестированию (стажёр)",
        "stipend": 60000,
        "focuses": ("ручное тестирование веб-сервисов", "API-тесты", "регрессионное тестирование", "тест-кейсы", "автоматизация на Python", "проверка мобильного приложения", "поиск граничных случаев", "тестирование форм", "проверка интеграций", "качество релизов"),
        "skills": (("Testing", "Basic", "Required"), ("Test cases", "Basic", "Required"), ("API testing", "Basic", "Optional"), ("SQL", "Basic", "Optional"), ("Python", "Basic", "Optional")),
        "responsibilities": "- Проверять пользовательские сценарии по требованиям\n- Описывать шаги воспроизведения ошибок\n- Готовить тест-кейсы и проверять исправления\n- Помогать команде улучшать качество релизов",
        "questions": ["Расскажите о найденной вами ошибке и как вы её описали.", "Чем вы проверяли API или веб-страницы?", "Сколько часов в неделю вы можете работать?"],
        "audience": "Подойдёт студентам, которые внимательны к деталям и хотят развиваться в QA.",
    },
    {
        "field": "Мобильная разработка",
        "title": "Мобильный разработчик (стажёр)",
        "stipend": 90000,
        "focuses": ("Flutter-экраны", "Android-приложение", "навигация", "локальное хранение", "интеграция мобильного API", "push-уведомления", "адаптация под устройства", "проверка производительности", "мобильная авторизация", "прототип приложения"),
        "skills": (("Mobile development", "Basic", "Required"), ("Git", "Basic", "Required"), ("Dart", "Basic", "Optional"), ("Kotlin", "Basic", "Optional"), ("REST API", "Basic", "Optional")),
        "responsibilities": "- Разрабатывать экраны мобильного приложения с наставником\n- Подключать приложение к тестовому API\n- Проверять поведение на разных размерах экрана\n- Исправлять небольшие ошибки и описывать изменения",
        "questions": ["Для какой платформы вы уже создавали приложение?", "Расскажите о мобильном проекте или прототипе.", "Сколько часов в неделю вы можете работать?"],
        "audience": "Подойдёт студентам, которые пробовали Flutter, Android или iOS-разработку.",
    },
    {
        "field": "Дизайн продукта",
        "title": "Дизайнер продукта (стажёр)",
        "stipend": 60000,
        "focuses": ("исследование пользователей", "прототипирование", "дизайн мобильного сервиса", "сценарии пользователя", "компоненты дизайн-системы", "проверка юзабилити", "информационная архитектура", "улучшение формы регистрации", "доступность интерфейса", "дизайн кабинета"),
        "skills": (("Figma", "Basic", "Required"), ("UX design", "Basic", "Required"), ("Prototyping", "Basic", "Required"), ("User research", "Basic", "Optional"), ("Design systems", "Basic", "Optional")),
        "responsibilities": "- Помогать описывать пользовательские сценарии\n- Создавать прототипы и макеты в Figma\n- Учитывать обратную связь и состояния интерфейса\n- Передавать решения разработчикам и уточнять детали",
        "questions": ["Покажите работу из портфолио и объясните ваше решение.", "Как вы проверяете, что интерфейс понятен пользователю?", "Сколько часов в неделю вы можете работать?"],
        "audience": "Подойдёт студентам дизайна, HCI и смежных направлений.",
    },
)

TRACKS_PER_COMPANY = 5
JOBS_PER_TRACK = 10
DEADLINE = date(2027, 1, 31)


def build_description(track, focus):
    return (
        f"Ищем начинающего специалиста на стажировку на 3 месяца. Вы будете работать в команде над задачами по направлению «{focus}» вместе с наставником. {track['audience']}\n\n"
        "Мы предлагаем:\n"
        "- наставника и регулярную обратную связь по работе\n"
        "- гибридный формат и гибкий график под учёбу\n"
        "- реальные задачи для портфолио\n"
        "- возможность получить предложение о постоянной работе по итогам стажировки\n\n"
        "Этапы отбора: отклик, короткое практическое задание и собеседование.\n\n"
        "Демо-объявление InternQ: Sample data."
    )


class Command(BaseCommand):
    help = "Create two tracked demo employer profiles, their companies, a student, and 100 varied internships."

    @transaction.atomic
    def handle(self, *args, **options):
        names = [name for name, _ in COMPANIES]
        existing = Company.objects.filter(name__in=names)
        if existing.exists():
            existing_jobs = Internship.objects.filter(company__in=existing)
            if (
                existing.count() == len(COMPANIES)
                and existing_jobs.count() == len(TRACKS) * JOBS_PER_TRACK
                and existing_jobs.filter(status="published").count() == len(TRACKS) * JOBS_PER_TRACK
                and Person.objects.filter(name="Sample Student", user__isnull=True).exists()
            ):
                self.stdout.write("Showcase data already exists; no records were changed.")
                return
            raise CommandError("Showcase companies already exist; no records were changed.")
        skills = {name: Skill.objects.get_or_create(name=name)[0] for name in ("Python", "SQL", "Git")}
        with record_demo_creations():
            employers = [
                Person.objects.create(
                    name=name,
                    role="employer",
                    city="Almaty",
                    headline="Работодатель · Sample data",
                    about=description,
                    open_to_work=False,
                )
                for name, description in COMPANIES
            ]
            student = Person.objects.create(
                name="Sample Student",
                role="student",
                headline="Студент · Sample data",
                city="Almaty",
                about="Демо-профиль студента для проверки подбора стажировок.",
                open_to_work=True,
                preferences={"field": "IT", "format": "Hybrid", "city": "Almaty"},
            )
            for position, name in enumerate(("Python", "SQL", "Git")):
                PersonSkill.objects.create(
                    person=student,
                    skill=skills[name],
                    level="Basic",
                    position=position,
                    pinned=True,
                )

            companies = [
                Company.objects.create(
                    owner=employers[position],
                    name=name,
                    industry="IT",
                    city="Almaty",
                    description=description,
                    size="11–50",
                    verified=False,
                )
                for position, (name, description) in enumerate(COMPANIES)
            ]

            for track_index, track in enumerate(TRACKS):
                company = companies[track_index // TRACKS_PER_COMPANY]
                for listing_index, focus in enumerate(track["focuses"]):
                    requirements = [
                        {"type": "skill", "value": name, "level": level, "importance": importance}
                        for name, level, importance in track["skills"]
                    ]
                    Internship.objects.create(
                        company=company,
                        title=track["title"],
                        field=track["field"],
                        city="Almaty",
                        stipend=track["stipend"],
                        deadline=DEADLINE,
                        min_years=0,
                        entry=True,
                        employment="Part-time",
                        format="Hybrid",
                        description=build_description(track, focus),
                        responsibilities=track["responsibilities"] + f"\n- Основной фокус этой команды: {focus}.",
                        experience_text="Опыт работы не требуется. Достаточно учебных или личных проектов.",
                        requirements=requirements,
                        questions=track["questions"].copy(),
                        status="published",
                    )

        self.stdout.write(self.style.SUCCESS("Created 2 demo employer profiles, 2 demo companies, 1 demo student and 100 varied published internships."))
