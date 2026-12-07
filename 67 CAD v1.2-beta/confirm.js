/* ============================================================
 *  67 CAD — confirm.js
 *  Красивые модальные окна вместо alert() и confirm()
 * ============================================================ */

(function () {
    function ensureStyles() {
        if (document.getElementById('confirm-dialog-styles')) return;
        const style = document.createElement('style');
        style.id = 'confirm-dialog-styles';
        style.textContent = `
            .cd-overlay {
                position: fixed; inset: 0;
                background: rgba(0, 0, 0, 0.55);
                backdrop-filter: blur(3px);
                display: flex; align-items: center; justify-content: center;
                z-index: 10000;
                opacity: 0;
                transition: opacity 0.2s ease;
            }
            .cd-overlay.cd-show { opacity: 1; }

            .cd-box {
                background: var(--panel-dark, #1e1e1e);
                color: var(--text-dark, #e0e0e0);
                border: 1px solid var(--border-dark, #333);
                border-radius: 12px;
                padding: 22px 22px 16px;
                width: 380px;
                max-width: calc(100vw - 40px);
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
                transform: translateY(10px) scale(0.98);
                transition: transform 0.2s ease;
            }
            .cd-overlay.cd-show .cd-box {
                transform: translateY(0) scale(1);
            }

            .cd-title {
                font-size: 16px;
                font-weight: 600;
                margin-bottom: 8px;
                color: var(--text-dark, #e0e0e0);
            }
            .cd-message {
                font-size: 13px;
                line-height: 1.5;
                color: #aaa;
                margin-bottom: 18px;
                white-space: pre-wrap;
            }

            .cd-actions {
                display: flex;
                gap: 8px;
                justify-content: flex-end;
            }

            .cd-btn {
                padding: 9px 16px;
                font-size: 13px;
                font-weight: 600;
                border-radius: 8px;
                border: 1px solid var(--border-dark, #333);
                background: var(--btn-dark, #2a2a2a);
                color: var(--text-dark, #e0e0e0);
                cursor: pointer;
                transition: background 0.15s, border-color 0.15s, transform 0.1s;
            }
            .cd-btn:hover { background: var(--border-dark, #444); }
            .cd-btn:active { transform: scale(0.97); }

            .cd-btn.cd-danger {
                background: #c45a4f;
                border-color: #c45a4f;
                color: #fff;
            }
            .cd-btn.cd-danger:hover {
                background: #a8453a;
                border-color: #a8453a;
            }

            .cd-btn.cd-primary {
                background: var(--accent, #3a6ea5);
                border-color: var(--accent, #3a6ea5);
                color: #fff;
            }
            .cd-btn.cd-primary:hover {
                filter: brightness(1.1);
            }

            body.light-theme .cd-box {
                background: #ffffff;
                color: #2b2b2b;
                border-color: #dcd6c8;
            }
            body.light-theme .cd-title { color: #2b2b2b; }
            body.light-theme .cd-message { color: #666; }
            body.light-theme .cd-btn {
                background: #f4f1ea;
                border-color: #dcd6c8;
                color: #2b2b2b;
            }
            body.light-theme .cd-btn:hover { background: #e5e0d4; }
            body.light-theme .cd-btn.cd-danger {
                background: #c45a4f;
                border-color: #c45a4f;
                color: #fff;
            }
        `;
        document.head.appendChild(style);
    }

    /* Внутренняя функция: общая основа для alert и confirm */
    function showDialog(opts) {
        ensureStyles();
        return new Promise((resolve) => {
            const overlay = document.createElement('div');
            overlay.className = 'cd-overlay';

            const box = document.createElement('div');
            box.className = 'cd-box';

            const title = document.createElement('div');
            title.className = 'cd-title';
            title.textContent = opts.title || '';

            const message = document.createElement('div');
            message.className = 'cd-message';
            message.textContent = opts.message || '';

            const actions = document.createElement('div');
            actions.className = 'cd-actions';

            let btnCancel = null;
            if (opts.showCancel !== false) {
                btnCancel = document.createElement('button');
                btnCancel.className = 'cd-btn';
                btnCancel.textContent = opts.cancelText || 'Отмена';
                actions.appendChild(btnCancel);
            }

            const btnConfirm = document.createElement('button');
            let btnClass = 'cd-btn';
            if (opts.danger) btnClass += ' cd-danger';
            else if (opts.primary) btnClass += ' cd-primary';
            btnConfirm.className = btnClass;
            btnConfirm.textContent = opts.confirmText || 'OK';
            actions.appendChild(btnConfirm);

            box.appendChild(title);
            if (opts.message) box.appendChild(message);
            box.appendChild(actions);
            overlay.appendChild(box);
            document.body.appendChild(overlay);

            setTimeout(() => {
                overlay.classList.add('cd-show');
                (btnCancel || btnConfirm).focus();
            }, 10);

            const close = (result) => {
                overlay.classList.remove('cd-show');
                setTimeout(() => {
                    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
                    resolve(result);
                }, 200);
            };

            if (btnCancel) btnCancel.addEventListener('click', () => close(false));
            btnConfirm.addEventListener('click', () => close(true));
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) close(false);
            });

            const onKey = (e) => {
                if (e.key === 'Escape' && btnCancel) { document.removeEventListener('keydown', onKey); close(false); }
                if (e.key === 'Enter') { document.removeEventListener('keydown', onKey); close(true); }
            };
            document.addEventListener('keydown', onKey);
        });
    }

    /**
     * Красивое подтверждение. Возвращает Promise<boolean>.
     */
    window.showConfirm = function (opts) {
        return showDialog({
            title: opts.title || 'Подтвердить действие?',
            message: opts.message || '',
            confirmText: opts.confirmText || 'OK',
            cancelText: opts.cancelText || 'Отмена',
            danger: !!opts.danger,
            primary: !!opts.primary,
            showCancel: true
        });
    };

    /**
     * Красивое уведомление с одной кнопкой. Возвращает Promise<void>.
     */
    window.showAlert = function (opts) {
        if (typeof opts === 'string') opts = { message: opts };
        return showDialog({
            title: opts.title || 'Уведомление',
            message: opts.message || '',
            confirmText: opts.confirmText || 'OK',
            primary: true,
            showCancel: false
        });
    };
})();