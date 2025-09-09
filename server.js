const express = require('express');
const nodemailer = require('nodemailer');
// Загружаем переменные окружения из .env (в продакшене Render/другие провайдеры подставят их сами)
try { require('dotenv').config(); } catch (_) {}
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3002;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting - защита от спама
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 минут
  max: 10, // максимум 10 запросов с одного IP за 15 минут
  message: {
    success: false,
    message: 'Слишком много запросов. Попробуйте позже.'
  }
});

app.use('/send-mail', limiter);

// Настройка транспорта для отправки почты
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.mail.ru',
  port: parseInt(process.env.SMTP_PORT || '587', 10),
  secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

// Проверка подключения к SMTP
transporter.verify((error, success) => {
  if (error) {
    console.log('❌ Ошибка подключения к SMTP:', error);
  } else {
    console.log('✅ SMTP сервер готов к отправке писем');
  }
});

// Функция для перевода английских значений на русский язык
function translateToRussian(value) {
  if (!value) return 'Не указано';
  
  const translations = {
    // Города
    'moscow': 'Москва и МО',
    'spb': 'Санкт-Петербург',
    'ekaterinburg': 'Екатеринбург',
    'tyumen': 'Тюмень',
    'kazan': 'Казань',
    'novosibirsk': 'Новосибирск',
    'perm': 'Пермь',
    'ufa': 'Уфа',
    'nn': 'Нижний Новгород',
    'krasnodar': 'Краснодар',
    
    // График работы
    'one-time': 'Разово (на 1 день / несколько часов)',
    'permanent': 'Постоянно',
    'flexible': 'Гибкий график',
    'evenings': 'Только вечерами',
    'weekends': 'Только в выходные',
    
    // Особенности
    'sick': 'Ребенок болеет',
    'activities': 'Развивающие занятия',
    'none': 'Особых требований нет',
    'pets': 'Есть домашние животные',
    'health': 'Особенности здоровья',
    'custom': 'Другие особенности',
    
    // Да/Нет
    'yes': 'Да',
    'no': 'Нет',
    'true': 'Да',
    'false': 'Нет'
  };
  
  return translations[value] || value;
}

// Маршрут для отправки писем
app.post('/send-mail', async (req, res) => {
  try {
    console.log('📨 Получен запрос на отправку письма');
    console.log('📋 Тело запроса:', req.body);
    console.log('🎯 Тип формы:', req.body.formType);
    console.log('🎯 Тариф:', req.body.tariff);
    
    const { name, city, email, phone, message, formType, tariff } = req.body;
    
    // Определяем текст тарифа
    let tariffText = '';
    if (tariff === 'igropedagogika') {
      tariffText = 'Игропедагогика';
    } else if (tariff === 'premium') {
      tariffText = 'Премиум + Игропедагогика';
    } else {
      tariffText = 'Не выбран';
    }
    
    // Переводим город на русский язык
    const translatedCity = translateToRussian(city);

    // Валидация обязательных полей
    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: 'Имя и email обязательны для заполнения'
      });
    }

    // Проверка формата email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({
        success: false,
        message: 'Некорректный формат email'
      });
    }

    // Определяем тему письма и структуру в зависимости от типа формы
    let subject, textContent, htmlContent;
    
    if (formType === 'nanny') {
      // Форма няни с main.html
      subject = 'KIDSISTER Заявка няня';
      
      // Парсим сообщение для извлечения данных
      const lines = message.split('\n');
      
      // Извлекаем дату рождения ребенка
      const birthDateLine = lines.find(line => line.includes('Дата рождения ребенка:'));
      let childAge = 'Не указан';
      let birthDate = 'Не указана';
      
      if (birthDateLine) {
        birthDate = birthDateLine.split(':')[1]?.trim() || 'Не указана';
        
        // Рассчитываем возраст ребенка
        if (birthDate && birthDate !== 'Не указана') {
          try {
            const birthDateObj = new Date(birthDate.split('.').reverse().join('-'));
            const today = new Date();
            const ageInMs = today - birthDateObj;
            const ageInYears = Math.floor(ageInMs / (1000 * 60 * 60 * 24 * 365.25));
            const ageInMonths = Math.floor((ageInMs % (1000 * 60 * 60 * 24 * 365.25)) / (1000 * 60 * 60 * 24 * 30.44));
            
            if (ageInYears > 0) {
              childAge = `${ageInYears} ${ageInYears === 1 ? 'год' : ageInYears < 5 ? 'года' : 'лет'}`;
              if (ageInMonths > 0) {
                childAge += ` ${ageInMonths} ${ageInMonths === 1 ? 'месяц' : ageInMonths < 5 ? 'месяца' : 'месяцев'}`;
              }
            } else {
              childAge = `${ageInMonths} ${ageInMonths === 1 ? 'месяц' : ageInMonths < 5 ? 'месяца' : 'месяцев'}`;
            }
          } catch (error) {
            console.log('❌ Ошибка расчета возраста:', error);
            childAge = 'Ошибка расчета';
          }
        }
      }
      
      // Извлекаем остальные данные
      const scheduleLine = lines.find(line => line.includes('График работы:'));
      let schedule = 'Не указан';
      if (scheduleLine) {
        const scheduleValue = scheduleLine.split(':')[1]?.trim();
        schedule = translateToRussian(scheduleValue);
      }
      
      const featuresLine = lines.find(line => line.includes('Особенности:'));
      let features = 'Не указаны';
      if (featuresLine) {
        const featuresValue = featuresLine.split(':')[1]?.trim();
        if (featuresValue) {
          // Разбиваем особенности по запятой и переводим каждую
          const featuresArray = featuresValue.split(',').map(f => f.trim());
          features = featuresArray.map(f => translateToRussian(f)).join(', ');
        }
      }
      
      const promo = lines.find(line => line.includes('Промокод:'))?.split(':')[1]?.trim() || 'Не указан';
      
      textContent = `Новая заявка на подбор няни с сайта KIDSISTER:

Имя: ${name}
Телефон: ${phone || 'Не указан'}
Email: ${email}
Город: ${city || 'Не указан'}
Дата рождения ребенка: ${birthDate}
Возраст ребенка: ${childAge}
График работы: ${schedule}
Особенности: ${features}
Промокод: ${promo}
Дата отправки: ${new Date().toLocaleString('ru-RU')}
IP адрес: ${req.ip || req.connection.remoteAddress}`;

      htmlContent = `
        <h2>Новая заявка на подбор няни с сайта KIDSISTER</h2>
        <table border="1" cellpadding="8" cellspacing="0" style="border-collapse: collapse; width: 100%; max-width: 600px; font-family: Arial, sans-serif;">
          <tr style="background-color: #f8f9fa;"><td style="padding: 12px; font-weight: bold; width: 40%;">Имя:</td><td style="padding: 12px;">${name}</td></tr>
          <tr><td style="padding: 12px; font-weight: bold;">Телефон:</td><td style="padding: 12px;">${phone || 'Не указан'}</td></tr>
          <tr style="background-color: #f8f9fa;"><td style="padding: 12px; font-weight: bold;">Email:</td><td style="padding: 12px;"><a href="mailto:${email}">${email}</a></td></tr>
          <tr><td style="padding: 12px; font-weight: bold;">Город:</td><td style="padding: 12px;">${translateToRussian(city) || 'Не указан'}</td></tr>
          <tr style="background-color: #f8f9fa;"><td style="padding: 12px; font-weight: bold;">Дата рождения ребенка:</td><td style="padding: 12px;">${birthDate}</td></tr>
          <tr><td style="padding: 12px; font-weight: bold;">Возраст ребенка:</td><td style="padding: 12px;"><strong style="color: #D61D5E; font-size: 16px;">${childAge}</strong></td></tr>
          <tr><td style="padding: 12px; font-weight: bold;">График работы:</td><td style="padding: 12px;">${schedule}</td></tr>
          <tr style="background-color: #f8f9fa;"><td style="padding: 12px; font-weight: bold;">Особенности:</td><td style="padding: 12px;">${features}</td></tr>
          <tr><td style="padding: 12px; font-weight: bold;">Промокод:</td><td style="padding: 12px;">${promo}</td></tr>
          <tr style="background-color: #f8f9fa;"><td style="padding: 12px; font-weight: bold;">Дата отправки:</td><td style="padding: 12px;">${new Date().toLocaleString('ru-RU')}</td></tr>
        </table>
      `;
    } else {
      // Форма обучения с index.html
      subject = 'KIDSISTER Заявка обучение';
      
      // Отладочная информация
      console.log('📊 Данные формы обучения:', {
        name, city, email, phone, message, tariff, tariffText, formType
      });
      console.log('🎯 req.body.tariff:', req.body.tariff);
      console.log('🎯 Переменная tariff:', tariff);
      console.log('🎯 Переменная tariffText:', tariffText);
      
      textContent = `Новая заявка на обучение с сайта KIDSISTER:

Имя и фамилия: ${name}
Город: ${translatedCity || 'Не указан'}
Email: ${email}
Телефон: ${phone || 'Не указан'}
Выбранный тариф: ${tariffText}
Сообщение: ${message || 'Сообщение не оставлено'}

Дата отправки: ${new Date().toLocaleString('ru-RU')}
IP адрес: ${req.ip || req.connection.remoteAddress}`;
      
      htmlContent = `
        <h2>Новая заявка на обучение с сайта KIDSISTER</h2>
        <table border="1" cellpadding="8" cellspacing="0" style="border-collapse: collapse; width: 100%; max-width: 600px; font-family: Arial, sans-serif;">
          <tr style="background-color: #f8f9fa;"><td style="padding: 12px; font-weight: bold; width: 40%;">Имя и фамилия:</td><td style="padding: 12px;">${name}</td></tr>
          <tr><td style="padding: 12px; font-weight: bold;">Город:</td><td style="padding: 12px;">${translatedCity || 'Не указан'}</td></tr>
          <tr style="background-color: #f8f9fa;"><td style="padding: 12px; font-weight: bold;">Email:</td><td style="padding: 12px;"><a href="mailto:${email}">${email}</a></td></tr>
          <tr><td style="padding: 12px; font-weight: bold;">Телефон:</td><td style="padding: 12px;">${phone || 'Не указан'}</td></tr>
          <tr style="background-color: #f8f9fa;"><td style="padding: 12px; font-weight: bold;">Выбранный тариф:</td><td style="padding: 12px;"><strong style="color: #D61D5E; font-size: 16px;">${tariffText}</strong></td></tr>
          <tr><td style="padding: 12px; font-weight: bold;">Сообщение:</td><td style="padding: 12px;">${message || 'Сообщение не оставлено'}</td></tr>
          <tr style="background-color: #f8f9fa;"><td style="padding: 12px; font-weight: bold;">Дата отправки:</td><td style="padding: 12px;">${new Date().toLocaleString('ru-RU')}</td></tr>
          <tr><td style="padding: 12px; font-weight: bold;">IP адрес:</td><td style="padding: 12px;">${req.ip || req.connection.remoteAddress || 'Не определен'}</td></tr>
        </table>
      `;
    }

    // Формирование письма
    const mailOptions = {
      from: process.env.MAIL_FROM || '"KIDSISTER Заявки" <kidsister.online@mail.ru>',
      to: process.env.MAIL_TO || 'kidsister.online@mail.ru',
      subject: subject,
      text: textContent,
      html: htmlContent
    };

    // Отправка письма
    const info = await transporter.sendMail(mailOptions);
    
    console.log('✅ Письмо отправлено:', info.messageId);
    console.log(`📧 Заявка от ${name} (${email})`);

    res.json({
      success: true,
      message: 'Заявка успешно отправлена! Мы свяжемся с вами в ближайшее время.'
    });

  } catch (error) {
    console.error('❌ Ошибка отправки письма:', error);
    
    res.status(500).json({
      success: false,
      message: 'Произошла ошибка при отправке. Попробуйте позже или свяжитесь с нами напрямую.'
    });
  }
});

// Путь к папке проекта
const projectPath = path.join(__dirname);

console.log(`📁 Рабочая папка сервера: ${process.cwd()}`);
console.log(`📁 Папка проекта: ${projectPath}`);

// Статические файлы (для локального тестирования)
app.use(express.static(projectPath));

// Маршрут для главной страницы
app.get('/', (req, res) => {
  res.sendFile(path.join(projectPath, 'index.html'));
});

// Редирект со старого пути обучения на главную
app.get('/training.html', (req, res) => {
  res.redirect(301, '/');
});

// Запуск сервера
app.listen(PORT, () => {
  console.log(`🚀 Сервер запущен на http://localhost:${PORT}`);
  console.log(`📬 Endpoint для отправки: http://localhost:${PORT}/send-mail`);
  console.log(`📁 Обслуживаемые файлы из: ${projectPath}`);
});

module.exports = app;
