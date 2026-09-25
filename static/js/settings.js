const THEMES = {
    'catppuccin-mocha': { name: 'Catppuccin Mocha', defaultAccent: 'green', accents: {
        green: '#a6e3a1', teal: '#94e2d5', blue: '#89b4fa', mauve: '#cba6f7', pink: '#f5c2e7',
        peach: '#fab387', red: '#f38ba8', yellow: '#f9e2af', sky: '#89dceb', lavender: '#b4befe',
        sapphire: '#74c7ec', rosewater: '#f5e0dc'
    }},
    'catppuccin-macchiato': { name: 'Catppuccin Macchiato', defaultAccent: 'mauve', accents: {
        mauve: '#c6a0f6', green: '#a6da95', teal: '#8bd5ca', blue: '#8aadf4', pink: '#f5bde6',
        peach: '#f5a97f', red: '#ed8796', yellow: '#eed49f', sky: '#91d7e3', lavender: '#b7bdf8',
        sapphire: '#7dc4e4', rosewater: '#f4dbd6'
    }},
    'catppuccin-frappe': { name: 'Catppuccin Frappé', defaultAccent: 'sapphire', accents: {
        sapphire: '#85c1dc', green: '#a6d189', teal: '#81c8be', blue: '#8caaee', mauve: '#ca9ee6',
        pink: '#f4b8e4', peach: '#ef9f76', red: '#e78284', yellow: '#e5c890', sky: '#99d1db',
        lavender: '#babbf1', rosewater: '#f2d5cf'
    }},
    'catppuccin-latte': { name: 'Catppuccin Latte', defaultAccent: 'lavender', accents: {
        lavender: '#7287fd', green: '#40a02b', teal: '#179299', blue: '#1e66f5', mauve: '#8839ef',
        pink: '#ea76cb', peach: '#fe640b', red: '#d20f39', yellow: '#df8e1d', sky: '#04a5e5',
        sapphire: '#209fb5', rosewater: '#dc8a78'
    }},
    'nord': { name: 'Nord', defaultAccent: 'frost', accents: {
        frost: '#88c0d0', green: '#a3be8c', blue: '#81a1c1', purple: '#b48ead',
        red: '#bf616a', yellow: '#ebcb8b', orange: '#d08770', teal: '#8fbcbb'
    }},
    'gruvbox-dark': { name: 'Gruvbox Dark', defaultAccent: 'aqua', accents: {
        aqua: '#8ec07c', green: '#b8bb26', blue: '#83a598', purple: '#d3869b',
        red: '#fb4934', yellow: '#fabd2f', orange: '#fe8019'
    }},
    'tokyo-night': { name: 'Tokyo Night', defaultAccent: 'blue', accents: {
        blue: '#7aa2f7', green: '#9ece6a', purple: '#bb9af7', teal: '#73daca',
        red: '#f7768e', yellow: '#e0af68', orange: '#ff9e64', cyan: '#7dcfff'
    }},
    'rose-pine': { name: 'Rosé Pine', defaultAccent: 'rose', accents: {
        rose: '#ebbcba', pine: '#31748f', foam: '#9ccfd8', iris: '#c4a7e7',
        gold: '#f6c177', love: '#eb6f92'
    }}
};

function applyTheme(theme, accent) {
    const html = document.documentElement;
    html.setAttribute('data-theme', theme);
    html.setAttribute('data-accent', accent);
}

function renderThemeSelector() {
    const container = document.getElementById('theme-selector');
    if (!container) return;
    container.innerHTML = '';
    for (const [id, theme] of Object.entries(THEMES)) {
        const div = document.createElement('div');
        div.className = 'theme-option' + (id === (window.currentUser?.theme || 'catppuccin-mocha') ? ' active' : '');
        div.textContent = theme.name;
        div.dataset.theme = id;
        div.onclick = () => selectTheme(id);
        container.appendChild(div);
    }
}

function renderAccentSelector() {
    const container = document.getElementById('accent-selector');
    if (!container) return;
    container.innerHTML = '';
    const theme = window.currentUser?.theme || 'catppuccin-mocha';
    const accents = THEMES[theme]?.accents || {};
    const currentAccent = window.currentUser?.accent_color || THEMES[theme]?.defaultAccent || 'green';

    for (const [name, color] of Object.entries(accents)) {
        const div = document.createElement('div');
        div.className = 'accent-option' + (name === currentAccent ? ' active' : '');
        div.style.background = color;
        div.dataset.accent = name;
        div.title = name;
        div.onclick = () => selectAccent(name);
        container.appendChild(div);
    }
}

function selectTheme(theme) {
    if (!window.currentUser) return;
    const themeData = THEMES[theme];
    const accent = themeData.defaultAccent;
    window.currentUser.theme = theme;
    window.currentUser.accent_color = accent;
    applyTheme(theme, accent);
    renderThemeSelector();
    renderAccentSelector();
    fetch('/api/settings/appearance', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme, accent_color: accent })
    });
}

function selectAccent(accent) {
    if (!window.currentUser) return;
    window.currentUser.accent_color = accent;
    applyTheme(window.currentUser.theme, accent);
    renderAccentSelector();
    fetch('/api/settings/appearance', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accent_color: accent })
    });
}
