# MedicalCenter Frontend

Кабинет на React и TypeScript для пациента, врача и регистратора. Запись и перенос приёмов, расписание, результаты, справочники специалистов, услуг и кабинетов.

## Запуск с бэкендом из архива

На Windows нужны Node.js 22.12 или новее и запущенный Docker Desktop в режиме Linux containers с Docker Compose 2.24.4 или новее. В каталоге бэкенда должны находиться файл `docker-compose.yaml` и папка `ApiGateway`. Если архив уже распакован, используйте эту папку.

Откройте PowerShell в распакованной папке фронтенда и выполните:

```powershell
powershell -ExecutionPolicy Bypass -File .\Start-MedicalCenter.ps1 -BackendPath 'C:\Users\Semenov Daniel\RiderProjects\MedicalCenter'
```

Скрипт устанавливает зависимости при первом запуске, собирает и запускает Docker-сервисы отдельным проектом, дожидается ответа API и запускает Vite в режиме API. Первая сборка может занять несколько минут. Откройте **http://127.0.0.1:5173/** и войдите с существующей учётной записью, у которой назначена роль и есть профиль.

В обычном режиме скрипт использует `.env` из папки бэкенда. Если этого файла нет, он создаёт локальные параметры инфраструктуры в `%LOCALAPPDATA%\MedicalCenter`. Сервис отправки почты требует действующего ключа Resend. Для явного выбора файла используйте `-EnvFile 'C:\path\to\.env'`. Файл окружения бэкенда хранится отдельно от фронтенда.

Базы данных, Redis, RabbitMQ и MinIO доступны контейнерам по внутренней сети. Единственный опубликованный порт бэкенда — `127.0.0.1:5500` для API Gateway. Рабочая веб-страница открывается на порту 5173. Запрос к корню API Gateway может вернуть 404. Для проверки шлюза используется `/services/api/v1/services?pageNumber=1&pageSize=10`.

Если порт занят, передайте `-GatewayPort 5501 -FrontendPort 5174`. Для остановки фронтенда нажмите Ctrl+C. Чтобы остановить Docker-стек с сохранением данных, выполните:

```powershell
powershell -ExecutionPolicy Bypass -File .\Start-MedicalCenter.ps1 -BackendPath 'C:\Users\Semenov Daniel\RiderProjects\MedicalCenter' -Stop
```

## Ручное подключение к запущенному шлюзу

Скопируйте `.env.example` в `.env.local` и укажите адрес фактического API Gateway. Затем запустите или перезапустите Vite.

```dotenv
VITE_API_BASE_URL=
MEDICALCENTER_GATEWAY_URL=http://127.0.0.1:5500
```

Прокси Vite передаёт пути `/authorization/api/`, `/profiles/api/`, `/appointments/api/`, `/services/api/`, `/offices/api/` и `/documents/api/` в шлюз. Для статической сборки настройте эти пути на веб-сервере или задайте отдельный origin с CORS в `VITE_API_BASE_URL`. Фронтенд поддерживает JWT-сессию, а результаты приёма скачиваются как PDF из Appointments.

В `integration` находятся правила YARP для режима Docker, SQL инициализации PostgreSQL и переопределения Compose. Для новых записей планировщик Appointments формирует доступные интервалы врача. После обновления расписания дождитесь обработки событий и очередного запуска планировщика. В архивной версии API маршрута отмены приёма нет.

## Исходники

| Каталог | Ответственность |
| --- | --- |
| `src/domain` | Типы предметной области и статусы |
| `src/application` | Контракт доступа к данным |
| `src/infrastructure` | HTTP-адаптер и JWT-сессия |
| `src/features` | Экраны записи, расписания, справочников и результатов |
| `src/app` | Маршруты и компоновка |
| `src/shared` | Общие компоненты и форматирование |

`npm run typecheck` проверяет типы, `npm run build` собирает статическую версию.


## Главная и фотография профиля

Главная, услуги, врачи и адреса открываются без входа и получают данные из API. Запись и личные данные доступны после авторизации. Демонстрационный режим удалён.

В «Моём профиле» можно выбрать JPG/PNG до 10 МБ, проверить предпросмотр и нажать «Сохранить фото». Используется существующий `PUT /authorization/api/accounts/{id}/photo` с multipart-полем `file`. Фотография загружается через Authorization в Documents; после сохранения аккаунт перечитывается из API. Для показа фотографии браузер должен иметь доступ к URL, который возвращает сервер.

Основные файлы оформления: `src/app/site.css`, `src/app/SiteChrome.tsx`, `src/features/home/HomePage.tsx`, `src/app/AccountPage.tsx`.

## Фронтенд в Docker

Бекенд уже должен быть запущен. Из папки фронтенда:

```powershell
docker compose up -d --build
```

Сайт: http://127.0.0.1:5175/. Контейнер фронтенда подключается к существующей сети `medicalcenter_default`, проксирует API в `gateway:8000`, а подписанные ссылки на фотографии — в `minio:9000`. Бекенд и его Compose не меняются. Другую сеть можно указать переменной `MEDICALCENTER_DOCKER_NETWORK`; порт — `MEDICALCENTER_FRONTEND_PORT`. Адреса upstream-сервисов задаются через `MEDICALCENTER_GATEWAY_HOST` и `MEDICALCENTER_STORAGE_HOST`.

Для остановки только фронтенда: `docker compose down` из этой папки.

При запуске через Vite путь `/media/` проксируется на `http://127.0.0.1:9000` с сохранением подписанного Host `minio:9000`. Если MinIO доступен только внутри Docker, используйте контейнер фронтенда. Для другого доступного адреса хранилища задайте `MEDICALCENTER_STORAGE_URL` и `MEDICALCENTER_STORAGE_HOST` в `.env.local`.

Проверка загрузки фото: `node --test tests/accountPhoto.test.cjs`.
