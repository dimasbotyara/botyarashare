let socket = null;
let incomingFiles = [];
let heartbeatInterval = null;

function initSocket() {
    socket = io();
    window.socket = socket;

    socket.on('connect', () => {
        console.log('SocketIO connected');
        // Start heartbeat
        if (heartbeatInterval) clearInterval(heartbeatInterval);
        heartbeatInterval = setInterval(() => {
            socket.emit('heartbeat');
        }, 5000);
    });

    socket.on('disconnect', () => {
        console.log('SocketIO disconnected');
        if (heartbeatInterval) {
            clearInterval(heartbeatInterval);
            heartbeatInterval = null;
        }
    });

    socket.on('user_online', (data) => {
        refreshUsersPage();
        refreshRecipientList();
    });

    socket.on('user_offline', (data) => {
        refreshUsersPage();
        refreshRecipientList();
    });

    socket.on('incoming_file', (data) => {
        addIncomingFile(data);
        showNotification(
            `${t('incoming_file_from')} ${data.sender_name}: ${data.file_name} (${formatSize(data.file_size)})`,
                         'info',
                         [
                             {
                                 text: t('download'),
                         action: () => {
                             window.open(`/download/${data.file_id}`, '_blank');
                             socket.emit('file_received_ack', { file_id: data.file_id });
                         }
                             }
                         ]
        );

        // Browser notification
        if (window.currentUser?.browser_notifications && Notification.permission === 'granted') {
            new Notification('botyarashare', {
                body: `${t('file_from')} ${data.sender_name}: ${data.file_name}`,
                             icon: '/static/fonts/Symbols/SymbolsNerdFont-Regular.ttf'
            });
        }

        updateBadge();
    });

    socket.on('file_received_update', (data) => {
        // Update my files view
        loadMyFiles();
    });

    socket.on('send_error', (data) => {
        showNotification(t(data.error) || data.error, 'error');
    });
}

function addIncomingFile(data) {
    incomingFiles.unshift(data);
    renderIncomingFiles();
}

function renderIncomingFiles() {
    const container = document.getElementById('incoming-list');
    if (!container) return;

    if (incomingFiles.length === 0) {
        container.innerHTML = `<p class="empty-hint" data-i18n="no_incoming">${t('no_incoming')}</p>`;
        return;
    }

    container.innerHTML = incomingFiles.map(f => `
    <div class="incoming-item">
    <span class="nf-icon">󰈔</span>
    <div class="incoming-info">
    <div class="incoming-name">${escapeHtml(f.file_name)}</div>
    <div class="incoming-meta">${t('file_from')} ${escapeHtml(f.sender_name)} · ${formatSize(f.file_size)}</div>
    </div>
    <a href="/download/${f.file_id}" class="btn btn-accent btn-sm" onclick="ackFile('${f.file_id}')">
    <span class="nf-icon">󰇚</span>
    </a>
    </div>
    `).join('');
}

function ackFile(fileId) {
    if (socket) {
        socket.emit('file_received_ack', { file_id: fileId });
    }
}

function updateBadge() {
    const badge = document.getElementById('receive-badge');
    const tabBadge = document.querySelector('.tab-badge');
    const count = incomingFiles.length;

    if (badge) {
        badge.textContent = count;
        badge.classList.toggle('hidden', count === 0);
    }
    if (tabBadge) {
        tabBadge.textContent = count;
        tabBadge.classList.toggle('hidden', count === 0);
    }
}

function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
}
