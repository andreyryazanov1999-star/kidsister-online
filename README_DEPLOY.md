# Деплой KIDSISTER (Node.js + статические файлы)

## Что входит в репозиторий
- index.html, agreements.html, oferta.html, styles.css, script.js
- server.js — сервер Express (обслуживает статику и отправку писем)
- package.json — зависимости и скрипт запуска
- ENV_EXAMPLE.txt — список переменных окружения

## Быстрый старт локально
1. Установите Node.js LTS
2. В корне создайте файл `.env` на основе `ENV_EXAMPLE.txt`
3. Установите зависимости и запустите:
```
npm install
npm start
```
Откройте http://localhost:3002

## Деплой на Render
1. Загрузите папку в GitHub (без node_modules)
2. На render.com: New → Web Service → подключите репозиторий
3. Build Command: `npm install`
4. Start Command: `node server.js`
5. Environment → добавьте переменные: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, MAIL_TO, NODE_ENV=production
6. Дождитесь деплоя — получите адрес вида https://your-service.onrender.com

## Подключение домена kidsister.online (REG.RU)
1. В Render → Settings → Custom Domains добавьте `kidsister.online` и `www.kidsister.online`
2. Создайте DNS-записи у регистратора:
   - CNAME для `www` → на хост Render (будет указан)
   - Для корня домена используйте ALIAS/ANAME (если доступно) или включите редирект с корня на `www`
3. Подождите 5–30 минут. SSL выпустится автоматически.

## Проверка отправки писем
- Отправьте тестовую заявку с главной страницы
- Письмо должно прийти на MAIL_TO
