window.currentUser = null;

document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    setupNavigation();
    setupAuth();
    setupSendPage();
    setupReceivePage();
    setupSettings();
    initDragDrop();

    // Request notification permission
    if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
    }
});

// === AUTH ===
function checkAuth() {
    fetch('/api/auth/me')
    .then(r => r.json())
    .then(data => {
        if (data.authenticated) {
            window.currentUser = data.user;
            onLogin();
        } else {
            showAuthModal();
        }
    });
}

function showAuthModal() {
    document.getElementById('auth-modal').classList.remove('hidden');
    document.getElementById('app').classList.add('hidden');
}

function onLogin() {
    document.getElementById('auth-modal').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');

    const user = window.currentUser;
    applyTheme(user.theme || 'catppuccin-mocha', user.accent_color || 'green');
    setLanguage(user.language || 'auto');

    document.getElementById('sidebar-username').textContent = user.display_name || user.username;

    renderThemeSelector();
    renderAccentSelector();
    loadSettingsValues();
    loadMyFiles();
    initSocket();
    refreshUsersPage();
}

function setupAuth() {
    const form = document.getElementById('auth-form');
    const tabs = document.querySelectorAll('.auth-tab');
    let mode = 'login';

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            mode = tab.dataset.tab;
            tabs.forEach(t => t.classList.toggle('active', t === tab));
            const submitBtn = document.getElementById('auth-submit');
            submitBtn.querySelector('span').textContent = mode === 'login' ? t('login_btn') : t('register_btn');
            document.getElementById('auth-error').classList.add('hidden');
        });
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('auth-username').value.trim();
        const password = document.getElementById('auth-password').value;
        const errEl = document.getElementById('auth-error');

        const url = mode === 'login' ? '/api/auth/login' : '/api/auth/register';

        fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        })
        .then(r => r.json())
        .then(data => {
            if (data.success) {
                window.currentUser = data.user;
                onLogin();
            } else {
                errEl.textContent = t(data.error) || data.error;
                errEl.classList.remove('hidden');
            }
        });
    });
}

// === NAVIGATION ===
function setupNavigation() {
    // Sidebar nav
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', () => {
            navigateTo(item.dataset.page);
        });
    });

    // Mobile tab bar
    document.querySelectorAll('.tab-item').forEach(item => {
        item.addEventListener('click', () => {
            navigateTo(item.dataset.page);
        });
    });

    // Sidebar toggle
    const toggleOpen = document.getElementById('sidebar-toggle-open');
    const toggleClose = document.getElementById('sidebar-toggle-close');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');

    const openSidebar = () => {
        sidebar?.classList.add('open');
        overlay?.classList.add('active');
    };
    const closeSidebar = () => {
        sidebar?.classList.remove('open');
        overlay?.classList.remove('active');
    };

    toggleOpen?.addEventListener('click', openSidebar);
    toggleClose?.addEventListener('click', closeSidebar);
    overlay?.addEventListener('click', closeSidebar);

    // Logout
    document.getElementById('logout-btn')?.addEventListener('click', () => {
        fetch('/api/auth/logout', { method: 'POST' })
        .then(() => {
            window.currentUser = null;
            if (socket) socket.disconnect();
            showAuthModal();
        });
    });
}

function navigateTo(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.querySelectorAll('.tab-item').forEach(n => n.classList.remove('active'));

    const pageEl = document.getElementById(`page-${page}`);
    if (pageEl) pageEl.classList.add('active');

    document.querySelectorAll(`.nav-item[data-page="${page}"]`).forEach(n => n.classList.add('active'));
    document.querySelectorAll(`.tab-item[data-page="${page}"]`).forEach(n => n.classList.add('active'));

    if (page === 'files') loadMyFiles();
    if (page === 'users') refreshUsersPage();
    if (page === 'send') refreshRecipientList();

    // Close sidebar on mobile/tablet
    document.getElementById('sidebar')?.classList.remove('open');
    document.getElementById('sidebar-overlay')?.classList.remove('active');
}

// === MY FILES ===
function loadMyFiles() {
    fetch('/api/files/my')
    .then(r => r.json())
    .then(data => {
        renderFiles(data.files);
    });
}

function renderFiles(files) {
    const grid = document.getElementById('files-grid');
    if (!grid) return;

    if (!files || files.length === 0) {
        grid.innerHTML = `
        <div class="empty-state">
        <span class="nf-icon empty-icon">󰉋</span>
        <p data-i18n="no_files">${t('no_files')}</p>
        </div>`;
        return;
    }

    grid.innerHTML = files.map(f => {
        let tags = '';
        if (f.share_type === 'link') {
            tags += `<span class="file-meta-tag tag-link">${t('by_link')}</span>`;
        } else {
            tags += `<span class="file-meta-tag tag-direct">${t('direct_send')}</span>`;
            if (f.recipient_received) {
                tags += `<span class="file-meta-tag tag-received">${t('received')}</span>`;
            } else {
                tags += `<span class="file-meta-tag tag-pending">${t('not_received')}</span>`;
            }
        }
        if (f.is_expired) {
            tags += `<span class="file-meta-tag tag-expired">${t('expired')}</span>`;
        }

        let stats = '';
        if (f.share_type === 'link') {
            stats = `${f.download_count}${f.max_downloads > 0 ? '/' + f.max_downloads : ''} ${t('downloads')}`;
        }
        if (f.recipient_name) {
            stats += (stats ? ' · ' : '') + `→ ${escapeHtml(f.recipient_name)}`;
        }

        const baseUrl = window.location.origin;

        return `
        <div class="file-card">
        <div class="file-card-header">
        <span class="nf-icon">󰈔</span>
        <div>
        <div class="file-card-name">${escapeHtml(f.name)}</div>
        <div class="file-card-size">${formatSize(f.size)}</div>
        </div>
        </div>
        <div class="file-card-meta">${tags}</div>
        ${stats ? `<div class="file-card-stats">${stats}</div>` : ''}
        <div class="file-card-actions">
        ${!f.is_expired ? `
            <a href="/download/${f.id}" class="btn btn-accent btn-sm">
            <span class="nf-icon">󰇚</span> ${t('download')}
            </a>
            ${f.share_type === 'link' ? `
                <button class="btn btn-ghost btn-sm" onclick="copyText('${baseUrl}/d/${f.id}')">
                <span class="nf-icon">󰆏</span>
                </button>
                ` : ''}
                ` : ''}
                <button class="btn btn-danger btn-sm" onclick="deleteFile('${f.id}')">
                <span class="nf-icon">󰆴</span>
                </button>
                </div>
                </div>`;
    }).join('');
}

function deleteFile(fileId) {
    fetch(`/api/files/${fileId}/delete`, { method: 'DELETE' })
    .then(r => r.json())
    .then(data => {
        if (data.success) loadMyFiles();
    });
}

function copyText(text) {
    navigator.clipboard.writeText(text).then(() => {
        showNotification(t('copied'), 'success');
    });
}

// === SEND PAGE ===
function setupSendPage() {
    // Share type toggle
    document.querySelectorAll('[data-share-type]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('[data-share-type]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const type = btn.dataset.shareType;
            document.getElementById('link-settings')?.classList.toggle('hidden', type !== 'link');
            document.getElementById('direct-settings')?.classList.toggle('hidden', type !== 'direct');
            if (type === 'direct') refreshRecipientList();
        });
    });

    // Next button (settings -> upload)
    document.getElementById('send-next-btn')?.addEventListener('click', () => {
        const shareType = document.querySelector('[data-share-type].active')?.dataset.shareType;
        if (shareType === 'direct') {
            const selected = document.querySelector('.recipient-item.selected');
            if (!selected) {
                showNotification(t('select_recipient'), 'error');
                return;
            }
        }
        document.getElementById('send-step-settings')?.classList.add('hidden');
        document.getElementById('send-step-upload')?.classList.remove('hidden');
        resetUploadUI();
    });

    // Back button
    document.getElementById('send-back-btn')?.addEventListener('click', () => {
        cancelUpload();
        document.getElementById('send-step-upload')?.classList.add('hidden');
        document.getElementById('send-step-settings')?.classList.remove('hidden');
    });

    // Cancel upload
    document.getElementById('upload-cancel-btn')?.addEventListener('click', cancelUpload);

    // Copy buttons
    document.getElementById('copy-link-btn')?.addEventListener('click', () => {
        const val = document.getElementById('result-link')?.value;
        if (val) copyText(val);
    });
        document.getElementById('copy-id-btn')?.addEventListener('click', () => {
            const val = document.getElementById('result-id')?.value;
            if (val) copyText(val);
        });

            // Send another
            document.getElementById('send-another-btn')?.addEventListener('click', () => {
                document.getElementById('send-step-upload')?.classList.add('hidden');
                document.getElementById('send-step-settings')?.classList.remove('hidden');
                resetUploadUI();
            });
}

function refreshRecipientList() {
    fetch('/api/users/all')
    .then(r => r.json())
    .then(data => {
        const container = document.getElementById('recipient-list');
        if (!container) return;

        const users = data.users.filter(u => u.status === 'online' || u.status === 'recent');
        if (users.length === 0) {
            container.innerHTML = `<p class="empty-hint">${t('no_online_users')}</p>`;
            return;
        }

        container.innerHTML = users.map(u => `
        <div class="recipient-item" data-user-id="${u.id}" onclick="selectRecipient(this)">
        <div class="status-dot status-${u.status}"></div>
        <span class="name">${escapeHtml(u.display_name)}</span>
        ${!u.accept_files ? `<span class="no-accept">✕</span>` : ''}
        </div>
        `).join('');
    });
}

function selectRecipient(el) {
    document.querySelectorAll('.recipient-item').forEach(i => i.classList.remove('selected'));
    el.classList.add('selected');
}

// === RECEIVE PAGE ===
function setupReceivePage() {
    const input = document.getElementById('receive-input');
    const fetchBtn = document.getElementById('receive-fetch-btn');

    const doFetch = () => {
        let value = input?.value?.trim();
        if (!value) return;

        // Smart parse: extract file ID
        const fileId = parseFileId(value);
        fetchFileInfo(fileId);
    };

    fetchBtn?.addEventListener('click', doFetch);
    input?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') doFetch();
    });
}

function parseFileId(input) {
    // Try to extract from URL patterns
    // e.g., http://192.168.1.5:5000/d/abc123 or /download/abc123
    const patterns = [
        /\/d\/([A-Za-z0-9_-]+)/,
        /\/download\/([A-Za-z0-9_-]+)/,
    ];

    for (const pattern of patterns) {
        const match = input.match(pattern);
        if (match) return match[1];
    }

    // If contains slashes, take last segment
    if (input.includes('/')) {
        const parts = input.split('/').filter(Boolean);
        return parts[parts.length - 1];
    }

    // Just return as-is (assume it's an ID)
    return input;
}

function fetchFileInfo(fileId) {
    const infoEl = document.getElementById('receive-file-info');
    infoEl?.classList.add('hidden');

    fetch(`/api/files/${fileId}/info`)
    .then(r => r.json())
    .then(data => {
        if (data.error) {
            showNotification(t(data.error) || data.error, 'error');
            return;
        }
        document.getElementById('receive-file-name').textContent = data.name;
        document.getElementById('receive-file-size').textContent = formatSize(data.size);
        document.getElementById('receive-file-owner').textContent = data.owner;
        document.getElementById('receive-download-btn').onclick = () => {
            window.open(`/download/${fileId}`, '_blank');
            if (socket) socket.emit('file_received_ack', { file_id: fileId });
        };
        infoEl?.classList.remove('hidden');
    });
}

// === USERS PAGE ===
function refreshUsersPage() {
    fetch('/api/users/all')
    .then(r => r.json())
    .then(data => {
        const container = document.getElementById('users-list');
        if (!container) return;

        if (!data.users || data.users.length === 0) {
            container.innerHTML = `<p class="empty-hint">${t('no_online_users')}</p>`;
            return;
        }

        // Sort: online first, then recent, then offline
        const order = { online: 0, recent: 1, offline: 2 };
        data.users.sort((a, b) => (order[a.status] || 2) - (order[b.status] || 2));

        container.innerHTML = data.users.map(u => {
            const statusText = u.status === 'online' ? t('online') :
            u.status === 'recent' ? t('recently') : t('offline');
            return `
            <div class="user-item">
            <div class="status-dot status-${u.status}"></div>
            <span class="user-item-name">${escapeHtml(u.display_name)}</span>
            <span class="user-item-status">${statusText}</span>
            </div>`;
        }).join('');
    });
}

// === SETTINGS ===
function loadSettingsValues() {
    const u = window.currentUser;
    if (!u) return;

    const dn = document.getElementById('set-display-name');
    if (dn) dn.value = u.display_name || '';

    const lang = document.getElementById('set-language');
    if (lang) lang.value = u.language || 'auto';

    // Speed unit
    document.querySelectorAll('.speed-unit-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.unit === (u.speed_unit || 'mbytes'));
    });

    const notif = document.getElementById('set-browser-notif');
    if (notif) notif.checked = u.browser_notifications !== false;

    const incog = document.getElementById('set-incognito');
    if (incog) incog.checked = u.incognito_mode === true;

    const accept = document.getElementById('set-accept-files');
    if (accept) accept.checked = u.accept_files !== false;

    const expire = document.getElementById('set-default-expire');
    if (expire) expire.value = u.default_expire_minutes || 1440;

    const maxDl = document.getElementById('set-default-max-dl');
    if (maxDl) maxDl.value = u.default_max_downloads || 0;

    // Also set send page defaults
    const sendExpire = document.getElementById('expire-time');
    if (sendExpire) sendExpire.value = u.default_expire_minutes || 1440;

    const sendMax = document.getElementById('max-downloads');
    if (sendMax) sendMax.value = u.default_max_downloads || 0;
}

function setupSettings() {
    // Save display name
    document.getElementById('save-display-name')?.addEventListener('click', () => {
        const name = document.getElementById('set-display-name')?.value;
        fetch('/api/settings/profile', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ display_name: name })
        }).then(r => r.json()).then(data => {
            if (data.success) {
                window.currentUser.display_name = data.display_name;
                document.getElementById('sidebar-username').textContent = data.display_name;
                showNotification(t('name_saved'), 'success');
            } else {
                showNotification(t(data.error) || data.error, 'error');
            }
        });
    });

    // Change password
    document.getElementById('save-password')?.addEventListener('click', () => {
        const current = document.getElementById('set-current-pw')?.value;
        const newPw = document.getElementById('set-new-pw')?.value;
        fetch('/api/settings/password', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ current_password: current, new_password: newPw })
        }).then(r => r.json()).then(data => {
            if (data.success) {
                showNotification(t('password_changed'), 'success');
                document.getElementById('set-current-pw').value = '';
                document.getElementById('set-new-pw').value = '';
            } else {
                showNotification(t(data.error) || data.error, 'error');
            }
        });
    });

    // Language
    document.getElementById('set-language')?.addEventListener('change', (e) => {
        const lang = e.target.value;
        window.currentUser.language = lang;
        setLanguage(lang);
        fetch('/api/settings/appearance', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ language: lang })
        });
    });

    // Speed unit
    document.querySelectorAll('.speed-unit-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.speed-unit-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            const unit = btn.dataset.unit;
            window.currentUser.speed_unit = unit;
            fetch('/api/settings/general', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ speed_unit: unit })
            });
        });
    });

    // Toggle settings (auto-save)
    const toggleSettings = [
        { id: 'set-browser-notif', key: 'browser_notifications' },
        { id: 'set-incognito', key: 'incognito_mode' },
        { id: 'set-accept-files', key: 'accept_files' },
    ];

    toggleSettings.forEach(({ id, key }) => {
        document.getElementById(id)?.addEventListener('change', (e) => {
            window.currentUser[key] = e.target.checked;
            fetch('/api/settings/general', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ [key]: e.target.checked })
            });
        });
    });

    // Default expire
    document.getElementById('set-default-expire')?.addEventListener('change', (e) => {
        const val = parseInt(e.target.value);
        window.currentUser.default_expire_minutes = val;
        fetch('/api/settings/general', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ default_expire_minutes: val })
        });
    });

    // Default max downloads
    document.getElementById('set-default-max-dl')?.addEventListener('change', (e) => {
        const val = parseInt(e.target.value);
        window.currentUser.default_max_downloads = val;
        fetch('/api/settings/general', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ default_max_downloads: val })
        });
    });
}

// === NOTIFICATIONS ===
function showNotification(message, type = 'info', actions = []) {
    const container = document.getElementById('notifications');
    if (!container) return;

    const icons = {
        info: '󰋽',
        success: '󰄬',
        error: '󰀦'
    };

    const notif = document.createElement('div');
    notif.className = `notification notif-${type}`;

    let actionsHtml = '';
    if (actions.length > 0) {
        actionsHtml = `<div class="notif-actions">
        ${actions.map((a, i) => `<button class="btn btn-accent btn-sm" data-action="${i}">${a.text}</button>`).join('')}
        </div>`;
    }

    notif.innerHTML = `
    <span class="nf-icon">${icons[type] || icons.info}</span>
    <div class="notif-content">
    <div class="notif-title">${escapeHtml(message)}</div>
    ${actionsHtml}
    </div>
    `;

    // Bind action handlers
    actions.forEach((a, i) => {
        const btn = notif.querySelector(`[data-action="${i}"]`);
        if (btn) btn.addEventListener('click', () => {
            a.action();
            notif.style.animation = 'notifOut 0.3s ease forwards';
            setTimeout(() => notif.remove(), 300);
        });
    });

    container.appendChild(notif);

    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notif.parentNode) {
            notif.style.animation = 'notifOut 0.3s ease forwards';
            setTimeout(() => notif.remove(), 300);
        }
    }, 5000);
}
