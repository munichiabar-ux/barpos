const API = 'https://script.google.com/macros/s/AKfycbzm7Uy2hqccA7By-UMcftJ1CY1sNj9yN45unXx6YuyjUyOdYbhgHxZ0sn58ZWje4NhnAQ/exec'; // .../exec
const SECRET = 'MachVollFodseAberZahlAuchDuKackBuxe'; // wie in Settings
const CLIENT_UUID = localStorage.getItem('client_uuid') || (() => {
    const u = crypto.randomUUID();
    localStorage.setItem('client_uuid', u);
    return u;
})();

const dots = { 
    api: document.getElementById('dot-api'), 
    webhook: document.getElementById('dot-webhook') 
};
const grid = document.getElementById('grid');
const toast = document.getElementById('toast');
const modeSpan = document.getElementById('mode');
const btnMode = document.getElementById('btn-mode');
const btnLeaderboard = document.getElementById('btn-leaderboard');

let seq = Number(localStorage.getItem('seq') || 0);
let queue = JSON.parse(localStorage.getItem('queue') || '[]');

async function apiGet(path, params = {}) {
    const url = new URL(API);
    url.searchParams.set('path', path);
    url.searchParams.set('secret', SECRET);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const r = await fetch(url.toString(), { cache: 'no-store' });
    if (!r.ok) throw new Error('API ' + path + ' ' + r.status);
    return r.json();
}

async function apiPost(path, body = {}) {
    const url = new URL(API);
    url.searchParams.set('path', path);
    if (path !== 'paypal-webhook') url.searchParams.set('secret', SECRET);
    const r = await fetch(url.toString(), { 
        method: 'POST', 
        headers: { 'Content-Type': 'application/json' }, 
        body: JSON.stringify(body) 
    });
    if (!r.ok) throw new Error('API ' + path + ' ' + r.status);
    return r.json();
}

function show(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 1200);
}

async function init() {
    try {
        const status = await apiGet('status');
        dots.api.classList.add(status.ok ? 'ok' : 'bad');
        modeSpan.textContent = `Modus: ${status.mode}`;
    } catch {
        dots.api.classList.add('bad');
    }
    try {
        const m = await apiGet('members');
        renderMembers(m.members);
    } catch (err) {
        show('Mitglieder laden fehlgeschlagen');
    }

    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('./sw.js');
    }
    setInterval(refreshStatus, 30000);
    window.addEventListener('online', flushQueue);
    flushQueue();
}

function renderMembers(members) {
    grid.innerHTML = '';
    const tpl = document.getElementById('row-tpl');
    for (const member of members) {
        const node = tpl.content.cloneNode(true);
        // You may want to populate node with member data here
        grid.appendChild(node);
    }
}

// Make sure to call init() when the DOM is ready
document.addEventListener('DOMContentLoaded', init);