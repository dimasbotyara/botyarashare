let currentUploadXHR = null;

function initDragDrop() {
    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');

    if (!dropZone || !fileInput) return;

    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('drag-over');
    });

    dropZone.addEventListener('dragleave', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('drag-over');
        if (e.dataTransfer.files.length > 0) {
            handleFileSelected(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            handleFileSelected(fileInput.files[0]);
        }
    });
}

function handleFileSelected(file) {
    const dropZone = document.getElementById('drop-zone');
    const progressArea = document.getElementById('upload-progress-area');
    const resultArea = document.getElementById('upload-result');

    dropZone.classList.add('hidden');
    progressArea.classList.remove('hidden');
    resultArea.classList.add('hidden');

    document.getElementById('upload-filename').textContent = file.name;
    document.getElementById('upload-filesize').textContent = formatSize(file.size);
    document.getElementById('upload-progress-bar').style.width = '0%';
    document.getElementById('upload-percent').textContent = '0%';
    document.getElementById('upload-speed').textContent = '0 MB/s';

    uploadFile(file);
}

function uploadFile(file) {
    const shareType = document.querySelector('[data-share-type].active')?.dataset.shareType || 'link';
    const maxDownloads = document.getElementById('max-downloads')?.value || '0';
    const expireMinutes = document.getElementById('expire-time')?.value || '1440';
    const selectedRecipient = document.querySelector('.recipient-item.selected');
    const recipientId = selectedRecipient?.dataset.userId || '';

    const formData = new FormData();
    formData.append('file', file);
    formData.append('share_type', shareType);
    formData.append('max_downloads', maxDownloads);
    formData.append('expire_minutes', expireMinutes);
    if (recipientId) formData.append('recipient_id', recipientId);

    const xhr = new XMLHttpRequest();
    currentUploadXHR = xhr;
    let startTime = Date.now();
    let lastLoaded = 0;
    let lastTime = startTime;

    xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
            const percent = Math.round((e.loaded / e.total) * 100);
            document.getElementById('upload-progress-bar').style.width = percent + '%';
            document.getElementById('upload-percent').textContent = percent + '%';

            const now = Date.now();
            const elapsed = (now - lastTime) / 1000;
            if (elapsed > 0.5) {
                const bytesPerSec = (e.loaded - lastLoaded) / elapsed;
                const speedUnit = window.currentUser?.speed_unit || 'mbytes';
                let speedText;
                if (speedUnit === 'mbits') {
                    speedText = ((bytesPerSec * 8) / 1000000).toFixed(1) + ' Mbit/s';
                } else {
                    speedText = (bytesPerSec / 1048576).toFixed(1) + ' MB/s';
                }
                document.getElementById('upload-speed').textContent = speedText;
                lastLoaded = e.loaded;
                lastTime = now;
            }
        }
    });

    xhr.addEventListener('load', () => {
        currentUploadXHR = null;
        const progressArea = document.getElementById('upload-progress-area');
        const resultArea = document.getElementById('upload-result');

        if (xhr.status === 200) {
            const data = JSON.parse(xhr.responseText);
            progressArea.classList.add('hidden');
            resultArea.classList.remove('hidden');

            const linkArea = document.getElementById('result-link-area');
            if (data.file.share_type === 'link') {
                linkArea.classList.remove('hidden');
                const baseUrl = window.location.origin;
                document.getElementById('result-link').value = `${baseUrl}/d/${data.file.id}`;
                document.getElementById('result-id').value = data.file.id;
            } else {
                linkArea.classList.add('hidden');
                // Notify recipient via socketio
                if (window.socket) {
                    window.socket.emit('send_file_to_user', {
                        recipient_id: data.file.recipient_id,
                        file_id: data.file.id,
                        file_name: data.file.name,
                        file_size: data.file.size
                    });
                }
            }
            loadMyFiles();
        } else {
            progressArea.classList.add('hidden');
            try {
                const err = JSON.parse(xhr.responseText);
                showNotification(t(err.error) || err.error, 'error');
            } catch {
                showNotification('Upload error', 'error');
            }
            resetUploadUI();
        }
    });

    xhr.addEventListener('error', () => {
        currentUploadXHR = null;
        showNotification('Upload error', 'error');
        resetUploadUI();
    });

    xhr.addEventListener('abort', () => {
        currentUploadXHR = null;
        resetUploadUI();
    });

    xhr.open('POST', '/api/files/upload');
    xhr.send(formData);
}

function cancelUpload() {
    if (currentUploadXHR) {
        currentUploadXHR.abort();
        currentUploadXHR = null;
    }
    resetUploadUI();
}

function resetUploadUI() {
    const dropZone = document.getElementById('drop-zone');
    const progressArea = document.getElementById('upload-progress-area');
    const resultArea = document.getElementById('upload-result');
    const fileInput = document.getElementById('file-input');

    if (dropZone) dropZone.classList.remove('hidden');
    if (progressArea) progressArea.classList.add('hidden');
    if (resultArea) resultArea.classList.add('hidden');
    if (fileInput) fileInput.value = '';
}

function formatSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1073741824) return (bytes / 1048576).toFixed(1) + ' MB';
    return (bytes / 1073741824).toFixed(2) + ' GB';
}
