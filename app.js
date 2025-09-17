{\rtf1\ansi\ansicpg1252\cocoartf2821
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\froman\fcharset0 Times-Roman;\f1\fswiss\fcharset0 ArialMT;}
{\colortbl;\red255\green255\blue255;\red0\green0\blue0;}
{\*\expandedcolortbl;;\cssrgb\c0\c0\c0;}
\paperw11900\paperh16840\margl1440\margr1440\vieww28600\viewh18000\viewkind0
\deftab720
\pard\pardeftab720\partightenfactor0

\f0\fs24 \cf0 \expnd0\expndtw0\kerning0
\outl0\strokewidth0 \strokec2 const API = 'https://script.google.com/macros/s/AKfycbzm7Uy2hqccA7By-UMcftJ1CY1sNj9yN45unXx6YuyjUyOdYbhgHxZ0sn58ZWje4NhnAQ/exec'; // .../exec\
const SECRET = '
\f1\fs26\fsmilli13333 \strokec2 MachVollFodseAberZahlAuchDuKackBuxe
\f0\fs24 \strokec2 '; // wie in Settings\
const CLIENT_UUID = localStorage.getItem('client_uuid') || (()=>\{ const u=crypto.randomUUID(); localStorage.setItem('client_uuid',u); return u; \})();\
\
const dots = \{ api: document.getElementById('dot-api'), webhook: document.getElementById('dot-webhook') \};\
const grid = document.getElementById('grid');\
const toast = document.getElementById('toast');\
const modeSpan = document.getElementById('mode');\
const btnMode = document.getElementById('btn-mode');\
const btnLeaderboard = document.getElementById('btn-leaderboard');\
\
let seq = Number(localStorage.getItem('seq')||0);\
let queue = JSON.parse(localStorage.getItem('queue')||'[]');\
\
async function apiGet(path, params=\{\}) \{\
const url = new URL(API);\
url.searchParams.set('path', path);\
url.searchParams.set('secret', SECRET);\
for (const [k,v] of Object.entries(params)) url.searchParams.set(k, v);\
const r = await fetch(url.toString(), \{ cache:'no-store' \});\
if (!r.ok) throw new Error('API '+path+' '+r.status);\
return r.json();\
\}\
async function apiPost(path, body=\{\}) \{\
const url = new URL(API);\
url.searchParams.set('path', path);\
if (path !== 'paypal-webhook') url.searchParams.set('secret', SECRET);\
const r = await fetch(url.toString(), \{ method:'POST', headers:\{'Content-Type':'application/json'\}, body: JSON.stringify(body) \});\
if (!r.ok) throw new Error('API '+path+' '+r.status);\
return r.json();\
\}\
\
function show(msg)\{ toast.textContent = msg; toast.classList.add('show'); setTimeout(()=>toast.classList.remove('show'), 1200); \}\
\
async function init()\{\
try\{\
const status = await apiGet('status');\
dots.api.classList.add(status.ok ? 'ok':'bad');\
modeSpan.textContent = `Modus: $\{status.mode\}`;\
\}catch\{ dots.api.classList.add('bad'); \}\
try\{\
const m = await apiGet('members');\
renderMembers(m.members);\
\}catch(err)\{ show('Mitglieder laden fehlgeschlagen'); \}\
\
if ('serviceWorker' in navigator)\{ navigator.serviceWorker.register('./sw.js'); \}\
setInterval(refreshStatus, 30000);\
window.addEventListener('online', flushQueue);\
flushQueue();\
\}\
\
function renderMembers(members)\{\
grid.innerHTML = '';\
const tpl = document.getElementById('row-tpl');\
for (const member of members)\{\
const node = tpl.content.cloneNode(true);\
\
init();\
}