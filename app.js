const API = 'https://script.google.com/macros/s/AKfycbzm7Uy2hqccA7By-UMcftJ1CY1sNj9yN45unXx6YuyjUyOdYbhgHxZ0sn58ZWje4NhnAQ/exec';
const SECRET = 'MachVollFodseAberZahlAuchDuKackBuxe';
const CLIENT_UUID = localStorage.getItem('client_uuid') || (() => {
  const uuid = crypto.randomUUID();
  localStorage.setItem('client_uuid', uuid);
  return uuid;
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

let seq = Number.parseInt(localStorage.getItem('seq') || '0', 10) || 0;
let queue;
try {
  const stored = JSON.parse(localStorage.getItem('queue') || '[]');
  queue = Array.isArray(stored) ? stored : [];
} catch (error) {
  console.warn('Konnte Queue nicht laden, starte neu.', error);
  queue = [];
}

let statusCache = null;
let flushInProgress = false;
let toastTimer = null;

const euroFormatter = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR'
});

function persistQueue() {
  localStorage.setItem('queue', JSON.stringify(queue));
  localStorage.setItem('seq', String(seq));
}

function nextSeq() {
  seq += 1;
  localStorage.setItem('seq', String(seq));
  return seq;
}

function buildAction(path, body = {}) {
  const payload = {
    ...body,
    client_uuid: CLIENT_UUID,
    seq: nextSeq(),
    timestamp: body.timestamp || new Date().toISOString()
  };
  return { path, body: payload };
}

async function apiGet(path, params = {}) {
  const url = new URL(API);
  url.searchParams.set('path', path);
  url.searchParams.set('secret', SECRET);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      url.searchParams.set(key, String(value));
    }
  });
  const response = await fetch(url.toString(), { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(`API ${path} ${response.status}`);
  }
  return response.json();
}

async function apiPost(path, body = {}) {
  const url = new URL(API);
  url.searchParams.set('path', path);
  if (path !== 'paypal-webhook') {
    url.searchParams.set('secret', SECRET);
  }
  const response = await fetch(url.toString(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    throw new Error(`API ${path} ${response.status}`);
  }
  return response.json();
}

function show(message) {
  if (!toast) {
    return;
  }
  toast.textContent = message;
  toast.classList.add('show');
  if (toastTimer) {
    clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => {
    toast.classList.remove('show');
  }, 2000);
}

function updateDot(element, state) {
  if (!element) {
    return;
  }
  element.classList.remove('ok', 'bad');
  if (state === true) {
    element.classList.add('ok');
  } else if (state === false) {
    element.classList.add('bad');
  }
}

function updateStatus(status) {
  statusCache = status || null;
  const ok = status ? status.ok !== false : null;
  updateDot(dots.api, ok);
  const mode = status?.mode ?? '—';
  if (modeSpan) {
    modeSpan.textContent = `Modus: ${mode}`;
  }
  const webhookState = status?.webhook_ok ?? status?.webhook?.ok ?? status?.webhook ?? null;
  updateDot(dots.webhook, webhookState === true ? true : webhookState === false ? false : null);
}

function formatPrice(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  let amount = Number(value);
  if (Number.isNaN(amount)) {
    return null;
  }
  if (Math.abs(amount) > 20) {
    amount = amount / 100;
  }
  return euroFormatter.format(amount);
}

function extractDrinkInfo(member, key, fallbackLabel) {
  const lowerKey = key.toLowerCase();
  const info = {
    label: fallbackLabel,
    price: null,
    disabled: Boolean(member?.disabled || member?.suspended || member?.paused)
  };

  const drinkObject =
    (member?.drinks && member.drinks[lowerKey]) ||
    (member?.products && member.products[lowerKey]) ||
    (member?.items && member.items[lowerKey]) ||
    (typeof member?.[lowerKey] === 'object' ? member[lowerKey] : null) ||
    (typeof member?.[`${lowerKey}Drink`] === 'object' ? member[`${lowerKey}Drink`] : null);

  if (drinkObject) {
    info.label = drinkObject.label || drinkObject.name || info.label;
    if (drinkObject.price !== undefined) {
      info.price = drinkObject.price;
    } else if (drinkObject.amount !== undefined) {
      info.price = drinkObject.amount;
    }
    if (drinkObject.enabled === false || drinkObject.available === false) {
      info.disabled = true;
    }
  }

  const priceCandidates = [
    member?.[`price_${lowerKey}`],
    member?.[`price${key}`],
    member?.[`price${lowerKey.charAt(0).toUpperCase() + lowerKey.slice(1)}`],
    member?.[`price${key}`],
    member?.[`price${lowerKey}`],
    member?.[`price${lowerKey.toUpperCase()}`],
    member?.[`${lowerKey}_price`],
    member?.[`${lowerKey}Price`],
    member?.prices?.[lowerKey]
  ];

  for (const candidate of priceCandidates) {
    if (candidate !== undefined && candidate !== null) {
      info.price = candidate;
      break;
    }
  }

  if (typeof member?.[lowerKey] === 'string' && !drinkObject) {
    info.label = member[lowerKey];
  } else if (typeof member?.[lowerKey] === 'number' && info.price === null) {
    info.price = member[lowerKey];
  }

  if (member?.available && member.available[lowerKey] === false) {
    info.disabled = true;
  }
  if (member?.[`disable_${lowerKey}`] || member?.[`${lowerKey}Disabled`]) {
    info.disabled = true;
  }

  return info;
}

function getMemberIdentifier(member) {
  return (
    member?.id ??
    member?.member_id ??
    member?.memberId ??
    member?.uuid ??
    member?.slug ??
    member?.email ??
    member?.name
  );
}

function buildPurchasePayload(member, variant, drinkInfo) {
  const memberId = getMemberIdentifier(member);
  const payload = {
    member_id: memberId,
    memberId,
    member: memberId,
    name: member?.name,
    variant,
    drink: variant,
    type: variant,
    mode: statusCache?.mode,
    displayName: member?.displayName ?? member?.name
  };
  if (drinkInfo?.price !== null && drinkInfo?.price !== undefined) {
    payload.price = drinkInfo.price;
    payload.amount = drinkInfo.price;
  }
  if (drinkInfo?.label) {
    payload.label = drinkInfo.label;
  }
  return payload;
}

async function sendOrQueue(action, successMessage) {
  if (!navigator.onLine) {
    queue.push(action);
    persistQueue();
    show('Offline – Vorgang gespeichert');
    return false;
  }

  try {
    await apiPost(action.path, action.body);
    if (successMessage) {
      show(successMessage);
    }
    return true;
  } catch (error) {
    console.error('Aktion fehlgeschlagen, wird gequeued', error);
    queue.push(action);
    persistQueue();
    show('Serverfehler – späterer Versuch');
    return false;
  }
}

async function flushQueue() {
  if (flushInProgress || queue.length === 0 || !navigator.onLine) {
    return;
  }
  flushInProgress = true;
  try {
    while (queue.length) {
      const next = queue[0];
      await apiPost(next.path, next.body);
      queue.shift();
      persistQueue();
    }
    show('Synchronisiert');
  } catch (error) {
    console.error('Queue flush fehlgeschlagen', error);
  } finally {
    flushInProgress = false;
  }
}

async function refreshStatus() {
  try {
    const status = await apiGet('status');
    updateStatus(status);
  } catch (error) {
    console.error('Status konnte nicht geladen werden', error);
    updateDot(dots.api, false);
  }
}

async function refreshMembers() {
  try {
    const response = await apiGet('members');
    const members = Array.isArray(response) ? response : response?.members ?? [];
    renderMembers(members);
  } catch (error) {
    console.error('Mitglieder konnten nicht geladen werden', error);
    show('Mitglieder laden fehlgeschlagen');
  }
}

function renderMembers(members) {
  if (!grid) {
    return;
  }
  grid.innerHTML = '';
  const template = document.getElementById('row-tpl');
  if (!template) {
    return;
  }
  if (!members.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'Keine Mitglieder gefunden.';
    grid.appendChild(empty);
    return;
  }

  for (const member of members) {
    const fragment = template.content.cloneNode(true);
    const row = fragment.querySelector('.row');
    const nameEl = fragment.querySelector('.name');
    if (nameEl) {
      nameEl.textContent = member?.name ?? 'Unbekannt';
      const details = [];
      if (typeof member?.balance === 'number') {
        const formatted = formatPrice(member.balance);
        if (formatted) {
          details.push(`Saldo: ${formatted}`);
        }
      }
      if (member?.note) {
        details.push(member.note);
      }
      if (details.length) {
        const small = document.createElement('small');
        small.textContent = details.join(' · ');
        nameEl.appendChild(small);
      }
    }

    const whiteButton = fragment.querySelector('.btn.white');
    const blackButton = fragment.querySelector('.btn.black');

    if (whiteButton) {
      setupDrinkButton(whiteButton, member, 'white', 'Weiß');
    }
    if (blackButton) {
      setupDrinkButton(blackButton, member, 'black', 'Schwarz');
    }

    if (row) {
      grid.appendChild(row);
    }
  }
}

function setupDrinkButton(button, member, key, fallbackLabel) {
  const drinkInfo = extractDrinkInfo(member, key, fallbackLabel);
  const parts = [drinkInfo.label];
  const priceText = formatPrice(drinkInfo.price);
  if (priceText) {
    parts.push(priceText);
  }
  button.textContent = parts.join(' ');
  button.disabled = drinkInfo.disabled;
  button.addEventListener('click', async () => {
    const action = buildAction('purchase', buildPurchasePayload(member, key, drinkInfo));
    const success = await sendOrQueue(action, `${member?.name ?? 'Mitglied'} · ${drinkInfo.label}`);
    if (success) {
      await refreshMembers();
    }
  });
}

async function handleModeClick() {
  if (!navigator.onLine) {
    show('Offline – Moduswechsel nicht möglich');
    return;
  }

  const attempts = [
    { path: 'toggle-mode', body: {} },
    { path: 'cycle-mode', body: {} },
    { path: 'mode', body: { action: 'toggle' } }
  ];

  for (const attempt of attempts) {
    try {
      const body = { ...attempt.body, client_uuid: CLIENT_UUID, seq: nextSeq() };
      const response = await apiPost(attempt.path, body);
      if (response?.status) {
        updateStatus(response.status);
      } else {
        await refreshStatus();
      }
      show('Modus gewechselt');
      return;
    } catch (error) {
      console.warn(`Moduswechsel via ${attempt.path} fehlgeschlagen`, error);
    }
  }
  show('Moduswechsel fehlgeschlagen');
}

function openLeaderboard() {
  const url = new URL(API);
  url.searchParams.set('path', 'leaderboard');
  url.searchParams.set('secret', SECRET);
  url.searchParams.set('client_uuid', CLIENT_UUID);
  window.open(url.toString(), '_blank', 'noopener');
}

async function init() {
  if (btnMode) {
    btnMode.addEventListener('click', handleModeClick);
  }
  if (btnLeaderboard) {
    btnLeaderboard.addEventListener('click', openLeaderboard);
  }

  await Promise.all([refreshStatus(), refreshMembers()]);

  if ('serviceWorker' in navigator) {
    try {
      await navigator.serviceWorker.register('./sw.js');
    } catch (error) {
      console.warn('ServiceWorker Registrierung fehlgeschlagen', error);
    }
  }

  window.addEventListener('online', () => {
    updateDot(dots.api, true);
    flushQueue();
  });
  window.addEventListener('offline', () => updateDot(dots.api, false));

  flushQueue();
  window.setInterval(refreshStatus, 30000);
}

init().catch(error => {
  console.error('Initialisierung fehlgeschlagen', error);
  show('Initialisierung fehlgeschlagen');
});
