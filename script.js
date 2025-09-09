document.addEventListener('DOMContentLoaded', function() {
  document.getElementById('y').textContent = new Date().getFullYear();

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('a[href^="#"]').forEach(a=>{
    a.addEventListener('click', e=>{
      const id = a.getAttribute('href');
      const el = document.querySelector(id);
      if(el){
        e.preventDefault();
        el.scrollIntoView({behavior: prefersReduced ? 'auto' : 'smooth', block:'start'});
        el.tabIndex = -1; el.focus({preventScroll:true});
      }
    })
  });

  const applyForm = document.querySelector('#apply form') || document.querySelector('form');
  if (applyForm) {
    applyForm.removeAttribute('action');
    applyForm.removeAttribute('method');
    applyForm.removeAttribute('data-netlify');
    applyForm.removeAttribute('netlify-honeypot');
    
    applyForm.addEventListener('submit', function(e) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      return false;
    });
    
    const submitBtn = applyForm.querySelector('button[type="button"]');
    if (submitBtn) {
      submitBtn.addEventListener('click', function(e) {
        e.preventDefault();
        e.stopPropagation();
        
        const name = applyForm.querySelector('#name').value.trim();
        const city = applyForm.querySelector('#city').value.trim();
        const email = applyForm.querySelector('#email').value.trim();
        const phone = applyForm.querySelector('#phone').value.trim();
        const message = applyForm.querySelector('#msg').value.trim();
        const consent = applyForm.querySelector('#agree').checked;

        // Проверяем, что выбран тариф
        const selectedTariff = applyForm.querySelector('input[name="tariff"]:checked');
        console.log('🔍 Проверка тарифа:', selectedTariff);
        console.log('🔍 Все radio кнопки тарифа:', applyForm.querySelectorAll('input[name="tariff"]'));
        console.log('🔍 Выбранная radio кнопка:', applyForm.querySelector('input[name="tariff"]:checked'));
        
        if (!selectedTariff) {
          showNotification('Пожалуйста, выберите тариф', 'error');
          return;
        }
        
        console.log('✅ Тариф выбран:', selectedTariff.value);
        
        if (!name || !email || !consent) {
          showNotification('Пожалуйста, заполните обязательные поля и согласитесь с обработкой персональных данных', 'error');
          return;
        }
        if (!isValidEmail(email)) {
          showNotification('Пожалуйста, введите корректный email', 'error');
          return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Отправляем...';
        
        // Отправка через собственный бэкенд
        sendToBackend()
          .then((result) => {
            showNotification('Заявка успешно отправлена!', 'success');
            applyForm.reset();
          })
          .catch((error) => {
            console.error('Ошибка бэкенда:', error);
            showNotification('Ошибка отправки через сервер. Переходим к резервному способу...', 'error');
            
            // Fallback на mailto
            setTimeout(() => openMailtoLink(), 1000);
          })
          .finally(() => {
            setTimeout(() => {
              submitBtn.disabled = false;
              submitBtn.textContent = 'Отправить';
            }, 2000);
          });
        
        // Функция отправки на бэкенд
        async function sendToBackend() {
          // Получаем выбранный тариф
          const selectedTariff = applyForm.querySelector('input[name="tariff"]:checked');
          console.log('🔍 В sendToBackend - selectedTariff:', selectedTariff);
          
          const tariffValue = selectedTariff ? selectedTariff.value : 'не выбран';
          const tariffText = selectedTariff ? 
            (selectedTariff.value === 'igropedagogika' ? 'Игропедагогика (7 490 ₽)' : 'Премиум + Игропедагогика (9 990 ₽)') : 
            'не выбран';
            
          console.log('🎯 tariffValue:', tariffValue);
          console.log('🎯 tariffText:', tariffText);
          
          const formData = {
            name: name,
            city: city,
            email: email,
            phone: phone,
            message: message,
            tariff: tariffValue,
            tariffText: tariffText,
            formType: 'education'
          };
          
          // Отладочная информация
          console.log('📧 Отправляем данные формы:', formData);
          console.log('🎯 Выбранный тариф:', tariffText);
          
          // Попробуем несколько вариантов URL для максимальной совместимости
          const endpoints = [
            'http://localhost:3002/send-mail', // Node.js версия (основная)
            './send-mail.php',                 // PHP версия (резервная)
            '/send-mail.php',                  // PHP версия (абсолютный путь)
            'http://localhost:8000/send-mail'  // Node.js версия (альтернативный порт)
          ];
          
          for (const endpoint of endpoints) {
            try {
              console.log(`Попытка отправки на: ${endpoint}`);
              
                        console.log(`📤 Отправляем на ${endpoint}:`, JSON.stringify(formData, null, 2));
          
          const response = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(formData)
          });
              
              if (response.ok) {
                const result = await response.json();
                if (result.success) {
                  const method = endpoint.includes('3001') ? 'Node.js сервер' : 
                               endpoint.includes('php') ? 'PHP сервер' : 
                               'сервер';
                  console.log(`✅ Успешно отправлено через: ${endpoint}`);
                  return { ...result, method: method };
                } else {
                  throw new Error(result.message || 'Ошибка сервера');
                }
              } else {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
              }
            } catch (error) {
              console.log(`❌ ${endpoint} не доступен:`, error.message);
              continue;
            }
          }
          
          throw new Error('Все endpoints недоступны - используем fallback');
        }
        
        function openMailtoLink() {
          // Получаем информацию о тарифе для fallback
          const selectedTariff = applyForm.querySelector('input[name="tariff"]:checked');
          const tariffText = selectedTariff ? 
            (selectedTariff.value === 'igropedagogika' ? 'Игропедагогика (7 490 ₽)' : 'Премиум + Игропедагогика (9 990 ₽)') : 
            'не выбран';
          
          const subject = encodeURIComponent('Заявка с сайта KIDSISTER — Специалист по развивающим играм');
          const body = encodeURIComponent(
            `Новая заявка с сайта KIDSISTER:\n\n` +
            `Имя и фамилия: ${name}\n` +
            `Город: ${city || 'Не указан'}\n` +
            `Email: ${email}\n` +
            `Телефон: ${phone || 'Не указан'}\n` +
            `Выбранный тариф: ${tariffText}\n` +
            `Сообщение: ${message || 'Сообщение не оставлено'}\n\n` +
            `Дата отправки: ${new Date().toLocaleString('ru-RU')}`
          );
          
          const mailtoLink = `mailto:kidsister.online@mail.ru?subject=${subject}&body=${body}`;
          window.open(mailtoLink, '_blank');
          
          showNotification('Письмо открыто в почтовом клиенте! Нажмите "Отправить" для отправки.', 'success');
          applyForm.reset();
          
          setTimeout(() => {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Отправить';
          }, 2000);
        }
      });
    }
  }

  const applyButtons = document.querySelectorAll('a[href="#apply"]');
  applyButtons.forEach(button => {
    button.addEventListener('click', function() {
      setTimeout(() => {
        const applySection = document.querySelector('#apply');
        if (applySection) {
          applySection.style.backgroundColor = 'var(--accent-weak)';
          setTimeout(() => { applySection.style.backgroundColor = ''; }, 2000);
        }
      }, 500);
    });
  });

  const observerOptions = { threshold: 0.1, rootMargin: '0px 0px -50px 0px' };
  const observer = new IntersectionObserver(function(entries) {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
      }
    });
  }, observerOptions);

  const animatedElements = document.querySelectorAll('.card, .h2, .feature');
  animatedElements.forEach(el => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(30px)';
    el.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
    observer.observe(el);
  });

  window.addEventListener('scroll', function() {
    const scrolled = window.pageYOffset;
    const hero = document.querySelector('.hero');
    if (hero) hero.style.transform = `translateY(${scrolled * 0.3}px)`;
  });

  const faqDetails = document.querySelectorAll('details');
  faqDetails.forEach(detail => {
    detail.addEventListener('toggle', function() {
      if (this.open) {
        const content = this.querySelector('div');
        if (content) {
          content.style.opacity = '0';
          content.style.transform = 'translateY(-10px)';
          setTimeout(() => {
            content.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
            content.style.opacity = '1';
            content.style.transform = 'translateY(0)';
          }, 10);
        }
      }
    });
  });

  const phoneInput = document.querySelector('#phone');
  if (phoneInput) {
    let isUpdating = false;
    
    phoneInput.addEventListener('focus', function() {
      if (this.value === '') {
        this.value = '+7 (';
        this.setSelectionRange(4, 4);
      }
    });
    
    phoneInput.addEventListener('input', function() {
      if (isUpdating) return;
      isUpdating = true;
      
      let allDigits = this.value.replace(/[^\d]/g, '');
      if (allDigits.startsWith('7')) allDigits = allDigits.slice(1);
      if (allDigits.length > 10) allDigits = allDigits.slice(0, 10);
      
      let result = '+7 (';
      if (allDigits.length > 0) {
        result += allDigits.slice(0, 3);
        if (allDigits.length > 3) result += ') ' + allDigits.slice(3, 6);
        if (allDigits.length > 6) result += '-' + allDigits.slice(6, 8);
        if (allDigits.length > 8) result += '-' + allDigits.slice(8, 10);
      }
      
      this.value = result;
      isUpdating = false;
    });
    
    phoneInput.addEventListener('keydown', function(e) {
      if (e.key === 'Backspace') {
        if (this.selectionStart <= 4 && this.value.startsWith('+7 (')) {
          e.preventDefault();
          this.setSelectionRange(4, 4);
        }
      }
    });
    
    phoneInput.addEventListener('blur', function() {
      let allDigits = this.value.replace(/[^\d]/g, '');
      if (allDigits.startsWith('7')) allDigits = allDigits.slice(1);
      if (allDigits.length > 0 && allDigits.length < 10) this.value = '';
    });
  }
});

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function showNotification(message, type = 'info') {
  document.querySelectorAll('.notification').forEach(n => n.remove());
  const notification = document.createElement('div');
  notification.className = `notification notification-${type}`;
  notification.innerHTML = `<div class="notification-content"><span class="notification-message">${message}</span><button class="notification-close">&times;</button></div>`;
  notification.style.cssText = `position:fixed;top:20px;right:20px;background:${type === 'success' ? '#16a34a' : type === 'error' ? '#dc2626' : '#3b82f6'};color:white;padding:16px 20px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.15);z-index:1000;max-width:400px;animation:slideInRight 0.3s ease`;
  document.body.appendChild(notification);
  notification.querySelector('.notification-close').addEventListener('click', () => notification.remove());
  setTimeout(() => { if (notification.parentNode) notification.remove(); }, 5000);
}

const style = document.createElement('style');
style.textContent = `@keyframes slideInRight{from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1}}.notification-content{display:flex;align-items:center;justify-content:space-between;gap:16px}.notification-close{background:none;border:none;color:white;font-size:20px;cursor:pointer;padding:0;width:24px;height:24px;display:flex;align-items:center;justify-content:center;border-radius:50%;transition:background-color 0.3s ease}.notification-close:hover{background-color:rgba(255,255,255,0.2)}`;
document.head.appendChild(style);