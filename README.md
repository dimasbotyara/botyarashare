<div align="center">

# botyarashare

**A self-hosted, offline-first file sharing platform for your local network.**

[![License: MIT](https://img.shields.io/badge/License-MIT-a6e3a1?style=for-the-badge)](LICENSE)
[![Python](https://img.shields.io/badge/Python-3.10+-89b4fa?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Flask](https://img.shields.io/badge/Flask-3.1-cba6f7?style=for-the-badge&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-Realtime-f9e2af?style=for-the-badge&logo=socket.io&logoColor=black)](https://socket.io/)
[![SQLite](https://img.shields.io/badge/SQLite-Database-94e2d5?style=for-the-badge&logo=sqlite&logoColor=black)](https://www.sqlite.org/)

[![Catppuccin](https://img.shields.io/badge/Themes-Catppuccin-f5c2e7?style=flat-square)](https://github.com/catppuccin/catppuccin)
[![Nord](https://img.shields.io/badge/Theme-Nord-88c0d0?style=flat-square)](https://www.nordtheme.com/)
[![Gruvbox](https://img.shields.io/badge/Theme-Gruvbox-fabd2f?style=flat-square)](https://github.com/morhetz/gruvbox)
[![Tokyo Night](https://img.shields.io/badge/Theme-Tokyo_Night-7aa2f7?style=flat-square)](https://github.com/enkia/tokyo-night-vscode-theme)
[![Rosé Pine](https://img.shields.io/badge/Theme-Ros%C3%A9_Pine-ebbcba?style=flat-square)](https://rosepinetheme.com/)

</div>

---

## ✨ Features

- 🔒 **Encrypted storage** — all uploaded files are encrypted with Fernet (AES-128)
- 🌐 **Fully offline** — works on your local network, no external dependencies, fonts included
- 🚀 **Real-time updates** via Socket.IO — instant notifications, live online status, transfer progress
- 📤 **Two sharing modes**:
  - **Public link** — with configurable expiration (1 min to 7 days) and download limit
  - **Direct send** — deliver files straight to online users with real-time notifications
- 🎨 **8 beautiful themes** with unique accent palettes for each:
  - Catppuccin (Mocha, Macchiato, Frappé, Latte)
  - Nord, Gruvbox Dark, Tokyo Night, Rosé Pine
- 🌍 **i18n** — English and Russian, auto-detected from browser locale
- 📱 **Mobile-first responsive** — collapsible sidebar on tablets, native tab bar on phones
- 🧠 **Smart file ID parser** — paste any URL format or just the ID
- 🔔 **Browser notifications** for incoming files
- ⚙️ **Rich settings** — display name, password change, incognito mode, upload defaults, speed unit (MB/s or Mbit/s)
- 🗑️ **Auto-cleanup** of expired files (persists across server restarts)
- 📊 **Live transfer stats** — progress bars, real-time speed indicators
- 🎯 **Drag & drop** file uploads
- 🖥️ **Nerd Font icons** throughout the UI

---

## 📸 Screenshots

<div align="center">

*(Add your own screenshots here!)*

</div>

---

## 🚀 Quick Start

### Prerequisites

- Python 3.10 or higher
- pip

### Installation

```bash
# Clone the repository
git clone https://github.com/dimasbotyara/botyarashare.git
cd botyarashare

# Create virtual environment
python -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Download Socket.IO client for offline use
mkdir -p static/js/vendor
curl -o static/js/vendor/socket.io.min.js https://cdn.socket.io/4.7.5/socket.io.min.js

# Run the server
python app.py
```

The server will start on port `5000` and print both local and network URLs:

```
==================================================
  botyarashare is running! 🚀
==================================================
  Local:    http://127.0.0.1:5000
  Network:  http://192.168.1.10:5000
==================================================
```

Open the network URL on any device connected to your Wi-Fi to start sharing!

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Backend** | Flask, Flask-SocketIO, Flask-Login, Flask-SQLAlchemy |
| **Database** | SQLite |
| **Real-time** | Socket.IO with gevent worker |
| **Encryption** | cryptography (Fernet / AES-128-CBC + HMAC) |
| **Scheduling** | APScheduler |
| **Frontend** | Vanilla JavaScript, CSS custom properties |
| **Fonts** | Geist, Inter, Manrope, Symbols Nerd Font |

---

## 📁 Project Structure

```
botyarashare/
├── app.py                  # Main Flask app + Socket.IO events
├── config.py               # Configuration with persistent secret key
├── models.py               # SQLAlchemy models (User, SharedFile)
├── auth.py                 # Authentication blueprint
├── files.py                # Upload/download blueprint
├── sharing.py              # Users/sharing blueprint
├── settings_bp.py          # Settings blueprint
├── scheduler.py            # Background cleanup job
├── crypto.py               # File encryption utilities
├── requirements.txt
├── static/
│   ├── css/                # themes, main, components
│   ├── js/                 # app, upload, realtime, settings, i18n
│   └── fonts/              # bundled fonts
└── templates/
    ├── base.html
    ├── index.html
    └── download.html
```

---

## 🔧 Configuration

All configuration is in `config.py`. Key settings:

| Setting | Default | Description |
|---------|---------|-------------|
| `MAX_CONTENT_LENGTH` | 10 GB | Maximum upload size per file |
| `UPLOAD_FOLDER` | `./uploads` | Directory for encrypted files |
| Secret key | Auto-generated | Stored in `.secret_key` (persistent) |
| Encryption key | Auto-generated | Stored in `.encryption_key` (persistent) |

> **⚠️ Important:** Never commit `.secret_key` or `.encryption_key` to version control. They are already in `.gitignore`.

---

## 🎨 Themes

Each theme comes with its own carefully picked accent color palette:

| Theme | Default Accent | Available Accents |
|-------|:-------------:|-------------------|
| Catppuccin Mocha (default) | 🟢 Green | Green, Teal, Blue, Mauve, Pink, Peach, Red, Yellow, Sky, Lavender, Sapphire, Rosewater |
| Catppuccin Macchiato | 🟣 Mauve | *same as Mocha* |
| Catppuccin Frappé | 🔵 Sapphire | *same as Mocha* |
| Catppuccin Latte | 🟣 Lavender | *same as Mocha* |
| Nord | ❄️ Frost | Frost, Green, Blue, Purple, Red, Yellow, Orange, Teal |
| Gruvbox Dark | 🌊 Aqua | Aqua, Green, Blue, Purple, Red, Yellow, Orange |
| Tokyo Night | 🔵 Blue | Blue, Green, Purple, Teal, Red, Yellow, Orange, Cyan |
| Rosé Pine | 🌹 Rose | Rose, Pine, Foam, Iris, Gold, Love |

---

## 🔐 Security Notes

- Files are encrypted at rest with a per-server key
- Passwords are hashed with Werkzeug's `pbkdf2:sha256`
- Sessions use secure HTTP-only cookies
- Designed for **trusted local networks** — do not expose to the public internet without adding HTTPS and rate limiting

---

## 🤝 Contributing

Contributions are welcome! Feel free to open issues or PRs.

---

## 📄 License

MIT © [dimasbotyara](https://github.com/dimasbotyara)

---

<div align="center">

Made with 💚 and Catppuccin

</div>

### Tests

Run the regression tests after installing the requirements:

```bash
python -m unittest discover -s tests -v
```

Direct transfers are accessible only to the sender and the selected recipient,
who must be signed in. Link transfers remain accessible to anyone with the link.
