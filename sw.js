{\rtf1\ansi\ansicpg1252\cocoartf2821
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\froman\fcharset0 Times-Roman;}
{\colortbl;\red255\green255\blue255;\red0\green0\blue0;}
{\*\expandedcolortbl;;\cssrgb\c0\c0\c0;}
\paperw11900\paperh16840\margl1440\margr1440\vieww11520\viewh8400\viewkind0
\deftab720
\pard\pardeftab720\partightenfactor0

\f0\fs24 \cf0 \expnd0\expndtw0\kerning0
\outl0\strokewidth0 \strokec2 onst CACHE = 'barpos-v1';\
self.addEventListener('install', e=>\{\
e.waitUntil(caches.open(CACHE).then(c=> c.addAll(['./','./index.html','./styles.css','./app.js','./icon-512.png','./manifest.webmanifest'])));\
\});\
self.addEventListener('fetch', e=>\{\
e.respondWith(caches.match(e.request).then(r=> r || fetch(e.request)));\
\});\
}