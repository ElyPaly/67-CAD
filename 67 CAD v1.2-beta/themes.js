/* ============================================================
 *  67 CAD — themes.js
 *  Лендинг: темы, строб-логотип, снегопад.
 *  Зависит от: CONFIG в core.js НЕ подключён на этой странице,
 *  поэтому ключи дублируем локально.
 * ============================================================ */

(function () {
    const body = document.body;
    const THEME_KEY = '67cad-theme';
    const LOGO_KEY = '67cad-logo-mode';
    const SNOW_KEY = '67cad-snow-mode';
    const dots = document.querySelectorAll('.theme-dot');
    const logoBtn = document.getElementById('logoModeBtn');
    const snowBtn = document.getElementById('snowModeBtn');
    const snowContainer = document.getElementById('snow-container');
    const digit6 = document.querySelector('.digit-6');
    const digit7 = document.querySelector('.digit-7');

    const THEMES = ['', 'light-theme', 'blue-theme', 'green-theme'];
    const LOGO_MODES = ['strobe', 'static'];

    const STROBE_COLORS_CLASSIC = [
        { c: '#e63946', s: 'rgba(230, 57, 70, 0.6)' },
        { c: '#6a9ec4', s: 'rgba(106, 158, 196, 0.6)' }
    ];
    const STROBE_COLORS_NY = [
        { c: '#e63946', s: 'rgba(230, 57, 70, 0.6)' },
        { c: '#2ecc71', s: 'rgba(46, 204, 113, 0.6)' },
        { c: '#6a9ec4', s: 'rgba(106, 158, 196, 0.6)' },
        { c: '#f1c40f', s: 'rgba(241, 196, 15, 0.6)' }
    ];

    let strobeInterval6 = null;
    let strobeInterval7 = null;
    let colorIdx6 = 0;
    let colorIdx7 = 1;

    function stopStrobe() {
        if (strobeInterval6) clearInterval(strobeInterval6);
        if (strobeInterval7) clearInterval(strobeInterval7);
        strobeInterval6 = null;
        strobeInterval7 = null;
    }

    function startStrobe() {
        stopStrobe();
        const isSnow = body.classList.contains('snow-theme');
        const palette = isSnow ? STROBE_COLORS_NY : STROBE_COLORS_CLASSIC;

        colorIdx6 = 0;
        colorIdx7 = 1 % palette.length;

        strobeInterval6 = setInterval(() => {
            digit6.style.color = palette[colorIdx6].c;
            digit6.style.textShadow = `0 0 18px ${palette[colorIdx6].s}`;
            colorIdx6 = (colorIdx6 + 1) % palette.length;
        }, 300);

        strobeInterval7 = setInterval(() => {
            digit7.style.color = palette[colorIdx7].c;
            digit7.style.textShadow = `0 0 18px ${palette[colorIdx7].s}`;
            colorIdx7 = (colorIdx7 + 1) % palette.length;
        }, 300);
    }

    function applyColors() {
        const isStrobe = body.classList.contains('logo-strobe');

        if (isStrobe) {
            startStrobe();
            return;
        } else {
            stopStrobe();
        }

        digit6.style.color = '';
        digit6.style.textShadow = '';
        digit7.style.color = '';
        digit7.style.textShadow = '';

        const isSnow = body.classList.contains('snow-theme');
        if (isSnow) {
            digit6.style.color = '#e63946';
            digit6.style.textShadow = '0 0 18px rgba(230, 57, 70, 0.35)';
            digit7.style.color = '#2ecc71';
            digit7.style.textShadow = '0 0 18px rgba(46, 204, 113, 0.6)';
        } else {
            if (body.classList.contains('green-theme')) {
                digit6.style.color = '#7aa87a'; digit6.style.textShadow = '0 0 18px rgba(122, 168, 122, 0.35)';
                digit7.style.color = '#7aa87a'; digit7.style.textShadow = '0 0 18px rgba(122, 168, 122, 0.35)';
            } else if (body.classList.contains('light-theme')) {
                digit6.style.color = '#e63946'; digit6.style.textShadow = '0 0 18px rgba(230, 57, 70, 0.35)';
                digit7.style.color = '#3a6ea5'; digit7.style.textShadow = '0 0 18px rgba(58, 110, 165, 0.35)';
            } else if (body.classList.contains('blue-theme')) {
                digit6.style.color = '#6a9ec4'; digit6.style.textShadow = '0 0 18px rgba(106, 158, 196, 0.35)';
                digit7.style.color = '#6a9ec4'; digit7.style.textShadow = '0 0 18px rgba(106, 158, 196, 0.35)';
            } else {
                digit6.style.color = '#e63946'; digit6.style.textShadow = '0 0 18px rgba(230, 57, 70, 0.35)';
                digit7.style.color = '#6a9ec4'; digit7.style.textShadow = '0 0 18px rgba(106, 158, 196, 0.35)';
            }
        }
    }

    function applyTheme(theme) {
        if (!THEMES.includes(theme)) theme = '';
        body.classList.remove('light-theme', 'blue-theme', 'green-theme');
        if (theme) body.classList.add(theme);
        localStorage.setItem(THEME_KEY, theme);
        dots.forEach(d => d.classList.toggle('active', d.dataset.theme === theme));
        applyColors();
    }

    function applyLogoMode(mode) {
        if (!LOGO_MODES.includes(mode)) mode = 'static';
        body.classList.toggle('logo-strobe', mode === 'strobe');
        localStorage.setItem(LOGO_KEY, mode);
        logoBtn.textContent = mode === 'strobe' ? '✨' : 'A';
        logoBtn.dataset.title = mode === 'strobe' ? 'Режим логотипа: стробоскоп' : 'Режим логотипа: обычный текст';
        applyColors();
    }

    function createSnow() {
        snowContainer.innerHTML = '';
        const count = 60;
        for (let i = 0; i < count; i++) {
            const flake = document.createElement('div');
            flake.className = 'snowflake';
            flake.textContent = '❄';

            const size = Math.random() * 12 + 8;
            const left = Math.random() * 100;
            const duration = Math.random() * 4 + 4;
            const delay = Math.random() * 5;

            flake.style.left = left + 'vw';
            flake.style.fontSize = size + 'px';
            flake.style.animationDuration = duration + 's';
            flake.style.animationDelay = '-' + delay + 's';
            flake.style.opacity = Math.random() * 0.5 + 0.3;

            snowContainer.appendChild(flake);
        }
    }

    function applySnowMode(mode) {
        const isSnow = mode === 'on';
        body.classList.toggle('snow-theme', isSnow);
        localStorage.setItem(SNOW_KEY, mode);
        snowBtn.textContent = isSnow ? '🌨️' : '❄️';
        snowBtn.dataset.title = isSnow ? 'Выключить снегопад' : 'Включить снегопад';

        if (isSnow) {
            createSnow();
        } else {
            snowContainer.innerHTML = '';
        }
        applyColors();
    }

    // Инициализация
    const savedTheme = localStorage.getItem(THEME_KEY) || '';
    applyTheme(savedTheme);

    const savedLogo = localStorage.getItem(LOGO_KEY) || 'static';
    applyLogoMode(savedLogo);

    const savedSnow = localStorage.getItem(SNOW_KEY) || 'off';
    applySnowMode(savedSnow);

    // Обработчики событий
    dots.forEach(dot => {
        dot.addEventListener('click', () => applyTheme(dot.dataset.theme));
    });

    logoBtn.addEventListener('click', () => {
        const current = localStorage.getItem(LOGO_KEY) || 'static';
        const next = current === 'strobe' ? 'static' : 'strobe';
        applyLogoMode(next);
    });

    snowBtn.addEventListener('click', () => {
        const current = localStorage.getItem(SNOW_KEY) || 'off';
        const next = current === 'on' ? 'off' : 'on';
        applySnowMode(next);
    });

    // Очистка интервалов при уходе со страницы
    window.addEventListener('beforeunload', stopStrobe);
})();