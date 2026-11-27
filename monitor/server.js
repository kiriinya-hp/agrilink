import http from 'node:http';
import https from 'node:https';
import tls from 'node:tls';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TARGET_BASE = process.env.MONITOR_TARGET || 'https://agrilink-pyrv.onrender.com';
const PORT = Number(process.env.PORT || process.env.MONITOR_PORT || 4500);
let intervalMs = Number(process.env.MONITOR_INTERVAL_MS || 30_000);
let slowThresholdMs = Number(process.env.MONITOR_SLOW_MS || 3500);
const APDEX_TARGET_MS = Number(process.env.MONITOR_APDEX_MS || 1500);

const HISTORY_FILE = path.join(__dirname, 'status-history.json');
const ACTIVITY_LOG_FILE = path.join(__dirname, 'activity-log.jsonl');
const ALERT_CONFIG_FILE = path.join(__dirname, 'alert-config.json');
const CUSTOM_CHECKS_FILE = path.join(__dirname, 'custom-checks.json');
const AUTH_CONFIG_FILE = path.join(__dirname, 'auth-config.json');

// ══════════════════════════════════════════════════════════════════════════════
// AUTH — Password protection + session management
// ══════════════════════════════════════════════════════════════════════════════
function sha256(str) { return crypto.createHash('sha256').update(str).digest('hex'); }

let authConfig = { passwordHash: sha256('12345') };
try {
  if (fs.existsSync(AUTH_CONFIG_FILE)) {
    const loaded = JSON.parse(fs.readFileSync(AUTH_CONFIG_FILE, 'utf8'));
    if (loaded.passwordHash) authConfig = loaded;
  } else {
    fs.writeFileSync(AUTH_CONFIG_FILE, JSON.stringify(authConfig, null, 2));
  }
} catch {}

function saveAuthConfig() {
  try { fs.writeFileSync(AUTH_CONFIG_FILE, JSON.stringify(authConfig, null, 2)); } catch {}
}

// In-memory session store: token → expiresAt
const sessions = new Map();
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function createSession() {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function isValidSession(token) {
  if (!token || !sessions.has(token)) return false;
  if (Date.now() > sessions.get(token)) { sessions.delete(token); return false; }
  return true;
}

function getSessionToken(req) {
  const cookie = req.headers.cookie || '';
  const match = cookie.match(/(?:^|;\s*)noc_session=([a-f0-9]{64})/);
  return match ? match[1] : null;
}

function isAuthenticated(req) {
  return isValidSession(getSessionToken(req));
}

// ── Animated Login Page ───────────────────────────────────────────────────────
function renderLoginHtml(error = '') {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>AgriShamba NOC — Secure Login</title>
  <style>
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    :root{--green:#10b981;--green2:#059669;--dark:#030712;--card:#0f172a;--border:#1e293b;--text:#e2e8f0;--sub:#94a3b8}
    body{background:var(--dark);color:var(--text);font-family:'Segoe UI',system-ui,sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;overflow:hidden}

    /* ── Particle canvas ── */
    #canvas{position:fixed;inset:0;z-index:0;opacity:0.35}

    /* ── Intro overlay ── */
    #intro{position:fixed;inset:0;z-index:10;display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--dark);transition:opacity 0.8s ease}
    #intro.hidden{opacity:0;pointer-events:none}

    .ring-wrap{position:relative;width:120px;height:120px;margin-bottom:28px}
    .ring{position:absolute;inset:0;border-radius:50%;border:3px solid transparent}
    .ring-1{border-top-color:var(--green);animation:spin 1.2s linear infinite}
    .ring-2{border-right-color:#34d399;animation:spin 2s linear infinite reverse;inset:10px}
    .ring-3{border-bottom-color:#6ee7b7;animation:spin 1.6s linear infinite;inset:20px}
    .logo-center{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:2.4rem}

    .brand-name{font-size:1.6rem;font-weight:800;letter-spacing:0.08em;background:linear-gradient(135deg,#10b981,#34d399,#6ee7b7);-webkit-background-clip:text;-webkit-text-fill-color:transparent;animation:fadeUp 0.6s ease 0.3s both}
    .brand-sub{font-size:0.85rem;color:var(--sub);letter-spacing:0.2em;text-transform:uppercase;margin-top:6px;animation:fadeUp 0.6s ease 0.6s both}
    .loading-bar{width:200px;height:3px;background:#1e293b;border-radius:2px;margin-top:28px;overflow:hidden;animation:fadeUp 0.4s ease 0.9s both}
    .loading-fill{height:100%;background:linear-gradient(90deg,var(--green),#34d399);border-radius:2px;animation:fill 1.8s ease 1s forwards}

    /* ── Login card ── */
    #loginWrap{position:relative;z-index:5;width:100%;max-width:400px;padding:16px;animation:slideUp 0.7s cubic-bezier(.22,1,.36,1) both}
    #loginWrap.hidden{display:none}

    .card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:36px 32px;box-shadow:0 0 60px rgba(16,185,129,0.08),0 25px 50px rgba(0,0,0,0.5)}
    .card-logo{display:flex;align-items:center;gap:12px;margin-bottom:28px}
    .card-icon{width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,var(--green),var(--green2));display:flex;align-items:center;justify-content:center;font-size:1.3rem;box-shadow:0 0 20px rgba(16,185,129,0.4)}
    .card-title{font-size:1.1rem;font-weight:700}
    .card-sub{font-size:0.78rem;color:var(--sub);margin-top:2px}

    .field-label{font-size:0.8rem;color:var(--sub);font-weight:600;letter-spacing:0.05em;text-transform:uppercase;margin-bottom:8px;display:block}
    .pw-wrap{position:relative}
    .pw-input{width:100%;background:#1e293b;border:1px solid #334155;border-radius:8px;padding:12px 44px 12px 14px;color:var(--text);font-size:1rem;outline:none;transition:border-color 0.2s,box-shadow 0.2s}
    .pw-input:focus{border-color:var(--green);box-shadow:0 0 0 3px rgba(16,185,129,0.15)}
    .eye-btn{position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:none;cursor:pointer;color:var(--sub);font-size:1rem;padding:4px}

    .login-btn{width:100%;margin-top:20px;padding:13px;background:linear-gradient(135deg,var(--green),var(--green2));border:none;border-radius:8px;color:#fff;font-size:1rem;font-weight:700;cursor:pointer;letter-spacing:0.03em;transition:opacity 0.2s,transform 0.1s;position:relative;overflow:hidden}
    .login-btn:hover{opacity:0.9}
    .login-btn:active{transform:scale(0.98)}
    .login-btn .ripple{position:absolute;border-radius:50%;background:rgba(255,255,255,0.3);width:0;height:0;top:50%;left:50%;transform:translate(-50%,-50%);animation:ripple 0.6s linear}

    .error-msg{background:#450a0a;border:1px solid #ef4444;border-radius:8px;padding:10px 14px;color:#fca5a5;font-size:0.85rem;margin-bottom:16px;display:flex;align-items:center;gap:8px}
    .footer-txt{text-align:center;font-size:0.75rem;color:#475569;margin-top:20px}

    /* ── Keyframes ── */
    @keyframes spin{to{transform:rotate(360deg)}}
    @keyframes fadeUp{from{opacity:0;transform:translateY(16px)}to{opacity:1;transform:translateY(0)}}
    @keyframes slideUp{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:translateY(0)}}
    @keyframes fill{from{width:0}to{width:100%}}
    @keyframes ripple{to{width:400px;height:400px;opacity:0}}
    @keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(16,185,129,0.4)}50%{box-shadow:0 0 0 12px rgba(16,185,129,0)}}
  </style>
</head>
<body>
<canvas id="canvas"></canvas>

<!-- Intro Animation -->
<div id="intro">
  <div class="ring-wrap">
    <div class="ring ring-1"></div>
    <div class="ring ring-2"></div>
    <div class="ring ring-3"></div>
    <div class="logo-center">🌱</div>
  </div>
  <div class="brand-name">AgriShamba</div>
  <div class="brand-sub">SRE Network Operations Centre</div>
  <div class="loading-bar"><div class="loading-fill"></div></div>
</div>

<!-- Login Card -->
<div id="loginWrap" class="hidden">
  <div class="card">
    <div class="card-logo">
      <div class="card-icon" style="animation:pulse 2s infinite">🌱</div>
      <div>
        <div class="card-title">AgriShamba NOC</div>
        <div class="card-sub">Secure Operations Dashboard</div>
      </div>
    </div>
    ${error ? `<div class="error-msg"><span>⚠️</span>${error}</div>` : ''}
    <form method="POST" action="/api/auth/login" id="loginForm">
      <label class="field-label" for="pw">Access Password</label>
      <div class="pw-wrap">
        <input class="pw-input" id="pw" name="password" type="password" placeholder="Enter your password" autocomplete="current-password" autofocus required/>
        <button type="button" class="eye-btn" id="eyeBtn" title="Show/hide password">👁</button>
      </div>
      <button type="submit" class="login-btn" id="loginBtn">
        <span id="btnText">🔓 Access Dashboard</span>
      </button>
    </form>
    <div class="footer-txt">🔒 Protected by AgriShamba SRE NOC v3</div>
  </div>
</div>

<script>
  // ── Particle canvas background ──────────────────────────────────────────────
  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  let W, H, particles;
  function resize() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  function initParticles() {
    particles = Array.from({ length: 60 }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() * 1.5 + 0.5,
      vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4,
      a: Math.random()
    }));
  }
  function animateParticles() {
    ctx.clearRect(0, 0, W, H);
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0) p.x = W; if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = \`rgba(16,185,129,\${p.a * 0.6})\`;
      ctx.fill();
    }
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x, dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < 100) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = \`rgba(16,185,129,\${0.08 * (1 - dist/100)})\`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
    requestAnimationFrame(animateParticles);
  }
  window.addEventListener('resize', () => { resize(); initParticles(); });
  resize(); initParticles(); animateParticles();

  // ── Intro → Login transition ────────────────────────────────────────────────
  setTimeout(() => {
    document.getElementById('intro').classList.add('hidden');
    setTimeout(() => {
      document.getElementById('intro').style.display = 'none';
      document.getElementById('loginWrap').classList.remove('hidden');
    }, 800);
  }, 2800);

  // ── Eye toggle ──────────────────────────────────────────────────────────────
  document.getElementById('eyeBtn').addEventListener('click', () => {
    const pw = document.getElementById('pw');
    pw.type = pw.type === 'password' ? 'text' : 'password';
  });

  // ── Ripple on button ────────────────────────────────────────────────────────
  document.getElementById('loginBtn').addEventListener('click', function(e) {
    document.getElementById('btnText').textContent = '⏳ Verifying...';
    const r = document.createElement('span');
    r.className = 'ripple';
    this.appendChild(r);
    setTimeout(() => r.remove(), 700);
  });
</script>
</body>
</html>`;
}

// ── Change-password page (shown after login via /settings/password) ───────────
function renderChangePasswordHtml(msg = '', isError = false) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1.0"/>
  <title>Change Password — AgriShamba NOC</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{background:#030712;color:#e2e8f0;font-family:'Segoe UI',system-ui,sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px}
    .card{background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:36px 32px;width:100%;max-width:400px;box-shadow:0 25px 50px rgba(0,0,0,0.5)}
    .title{font-size:1.1rem;font-weight:700;margin-bottom:24px;display:flex;align-items:center;gap:10px}
    .field{margin-bottom:16px}
    label{font-size:0.8rem;color:#94a3b8;font-weight:600;letter-spacing:0.05em;text-transform:uppercase;display:block;margin-bottom:8px}
    input{width:100%;background:#1e293b;border:1px solid #334155;border-radius:8px;padding:11px 14px;color:#e2e8f0;font-size:0.95rem;outline:none;transition:border-color 0.2s}
    input:focus{border-color:#10b981;box-shadow:0 0 0 3px rgba(16,185,129,0.15)}
    .btn{width:100%;margin-top:8px;padding:12px;background:linear-gradient(135deg,#10b981,#059669);border:none;border-radius:8px;color:#fff;font-size:1rem;font-weight:700;cursor:pointer}
    .back{display:block;text-align:center;margin-top:16px;color:#10b981;font-size:0.85rem;text-decoration:none}
    .msg{padding:10px 14px;border-radius:8px;font-size:0.85rem;margin-bottom:16px}
    .msg.ok{background:#052e16;border:1px solid #10b981;color:#34d399}
    .msg.err{background:#450a0a;border:1px solid #ef4444;color:#fca5a5}
  </style>
</head>
<body>
<div class="card">
  <div class="title">🔑 Change Dashboard Password</div>
  ${msg ? `<div class="msg ${isError ? 'err' : 'ok'}">${msg}</div>` : ''}
  <form method="POST" action="/auth/change-password">
    <div class="field"><label>Current Password</label><input type="password" name="currentPassword" placeholder="Current password" required/></div>
    <div class="field"><label>New Password</label><input type="password" name="newPassword" placeholder="New password (min 4 chars)" required/></div>
    <div class="field"><label>Confirm New Password</label><input type="password" name="confirmPassword" placeholder="Repeat new password" required/></div>
    <button type="submit" class="btn">🔐 Update Password</button>
  </form>
  <a href="/" class="back">← Back to Dashboard</a>
</div>
</body>
</html>`;
}


const MAX_HISTORY = 240;
const MAX_EVENTS = 250;

const BUILTIN_CHECKS = [
  {
    id: 'health',
    category: 'Core API',
    name: 'Backend Health & Headers',
    path: '/health',
    expectJsonField: 'status',
    auditHeaders: true
  },
  {
    id: 'listings',
    category: 'Marketplace',
    name: 'Marketplace & MongoDB',
    path: '/api/listings',
    expectJsonField: 'success'
  },
  {
    id: 'demands',
    category: 'Demand & Bids',
    name: 'Buyer Demands & Bidding',
    path: '/api/demands',
    expectJsonField: 'success'
  },
  {
    id: 'chama',
    category: 'Group Buying',
    name: 'Chama Pooled Orders',
    path: '/api/chama/pools',
    expectJsonField: 'success'
  },
  {
    id: 'transporters',
    category: 'Logistics',
    name: 'Fleet & Drivers API',
    path: '/api/transporters/count',
    expectJsonField: 'success'
  },
  {
    id: 'prices',
    category: 'Market Intel',
    name: 'Commodity Price Ticker',
    path: '/api/market/commodity-prices',
    expectJsonField: 'success'
  },
  {
    id: 'weather',
    category: 'AgriTech',
    name: 'Kilimo Weather Advisory',
    path: '/api/weather/advisory',
    expectJsonField: 'success'
  },
  {
    id: 'agronomy',
    category: 'Agronomy',
    name: 'Crop Production Benchmarks',
    path: '/api/agronomy/production-benchmarks',
    expectJsonField: 'success'
  },
  {
    id: 'mpesa',
    category: 'Payments',
    name: 'M-Pesa Daraja Config',
    path: '/api/payments/mpesa/config',
    expectAnyJson: true
  },
  {
    id: 'fx',
    category: 'FinTech FX',
    name: 'Multi-Currency Exchange Rates',
    path: '/api/system/exchange-rates',
    expectJsonField: 'success'
  },
  {
    id: 'security_guard',
    category: 'Security',
    name: 'Auth Guard (401 Check)',
    path: '/api/notifications',
    expectStatus: 401
  },
  {
    id: 'frontend',
    category: 'Web App',
    name: 'Frontend SPA & Bundle',
    path: '/',
    expectHtml: true
  }
];

let customChecks = [];
try {
  if (fs.existsSync(CUSTOM_CHECKS_FILE)) {
    const loaded = JSON.parse(fs.readFileSync(CUSTOM_CHECKS_FILE, 'utf8'));
    if (Array.isArray(loaded)) customChecks = loaded;
  }
} catch {
  customChecks = [];
}

function saveCustomChecks() {
  try {
    fs.writeFileSync(CUSTOM_CHECKS_FILE, JSON.stringify(customChecks, null, 2));
  } catch {}
}

let alertConfig = {
  enabled: true,
  ntfyTopic: process.env.NTFY_TOPIC || '',
  ntfyServer: process.env.NTFY_SERVER || 'https://ntfy.sh',
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramChatId: process.env.TELEGRAM_CHAT_ID || '',
  webhookUrl: process.env.ALERT_WEBHOOK_URL || '',
  // WhatsApp via CallMeBot (free) — https://www.callmebot.com/blog/free-api-whatsapp-messages/
  whatsappPhone: process.env.WHATSAPP_PHONE || '',       // e.g. +254712345678
  whatsappApiKey: process.env.CALLMEBOT_API_KEY || '',   // from CallMeBot activation
  // Email via Resend (free 100/day) — https://resend.com
  resendApiKey: process.env.RESEND_API_KEY || '',
  emailFrom: process.env.EMAIL_FROM || 'alerts@agrishamba.com',
  emailTo: process.env.EMAIL_TO || '',                   // your Gmail or any email
  // SMS via Africa's Talking (free sandbox for Kenya) — https://africastalking.com
  atApiKey: process.env.AT_API_KEY || '',
  atUsername: process.env.AT_USERNAME || 'sandbox',      // 'sandbox' for testing
  atPhone: process.env.AT_PHONE || '',                   // e.g. +254712345678
  notifyOnWarning: false,
  notifyOnRecovery: true,
  cooldownMinutes: 5
};

try {
  if (fs.existsSync(ALERT_CONFIG_FILE)) {
    const loaded = JSON.parse(fs.readFileSync(ALERT_CONFIG_FILE, 'utf8'));
    alertConfig = { ...alertConfig, ...loaded };
  }
} catch {}

function saveAlertConfig() {
  try {
    fs.writeFileSync(ALERT_CONFIG_FILE, JSON.stringify(alertConfig, null, 2));
  } catch {}
}

let state = {
  target: TARGET_BASE,
  startedAt: new Date().toISOString(),
  lastCheckedAt: null,
  intervalMs,
  slowThresholdMs,
  maintenanceMode: false,
  overallStatus: 'STARTING',
  uptimePercent: 100,
  slaTargetPercent: 99.9,
  errorBudgetRemainingPercent: 100,
  apdexScore: 1.0,
  p50LatencyMs: 0,
  p95LatencyMs: 0,
  p99LatencyMs: 0,
  dnsLatencyMs: 0,
  resolvedIp: null,
  mttrMinutes: 0,
  totalChecks: 0,
  successfulChecks: 0,
  sslInfo: null,
  securityAudit: { grade: 'PENDING', score: 0, total: 5, details: [] },
  lastAlertSentAt: null,
  customChecksCount: customChecks.length,
  projectAnalytics: {
    marketplace: { activeListings: 0, totalValueKes: 0, avgPriceKes: 0, categories: [] },
    demands: { totalDemands: 0, openDemands: 0, totalBids: 0, openVolumeKg: 0 },
    chama: { activePools: 0, totalMembers: 0, totalTargetKes: 0, totalRaisedKes: 0 },
    logistics: { driversOnline: 0 },
    commodities: { count: 0, isLive: false, lastUpdatedEAT: '', topItems: [] },
    weather: { regionsCount: 0, source: '', forecastDate: '', isLive: false },
    agronomy: { benchmarksCount: 0 },
    fintech: { mpesaMode: 'checking', baseCurrency: 'KES', rates: {} }
  },
  latestResults: [],
  history: [],
  incidents: [],
  events: []
};

try {
  if (fs.existsSync(HISTORY_FILE)) {
    const saved = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    if (Array.isArray(saved.history)) state.history = saved.history.slice(0, MAX_HISTORY);
    if (Array.isArray(saved.incidents)) state.incidents = saved.incidents.slice(0, 80);
    if (Array.isArray(saved.events)) state.events = saved.events.slice(0, MAX_EVENTS);
    if (typeof saved.totalChecks === 'number') state.totalChecks = saved.totalChecks;
    if (typeof saved.successfulChecks === 'number') state.successfulChecks = saved.successfulChecks;
  }
} catch {}

// SSE Subscribers for instant real-time UI updates
const sseClients = new Set();

function broadcastState() {
  const payload = `data: ${JSON.stringify(state)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

function appendActivityEvent(level, source, message, meta = {}) {
  const entry = {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    level,
    source,
    message,
    meta
  };
  state.events.unshift(entry);
  if (state.events.length > MAX_EVENTS) state.events.length = MAX_EVENTS;

  try {
    fs.appendFileSync(ACTIVITY_LOG_FILE, JSON.stringify(entry) + '\n');
  } catch {}
}

function saveHistory() {
  try {
    fs.writeFileSync(
      HISTORY_FILE,
      JSON.stringify({
        totalChecks: state.totalChecks,
        successfulChecks: state.successfulChecks,
        history: state.history.slice(0, MAX_HISTORY),
        incidents: state.incidents.slice(0, 80),
        events: state.events.slice(0, MAX_EVENTS)
      }, null, 2)
    );
  } catch {}
}

function postRequest(urlString, bodyBuffer, headers = {}) {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(urlString);
      const client = parsed.protocol === 'https:' ? https : http;
      const req = client.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: parsed.pathname + parsed.search,
          method: 'POST',
          headers: { 'Content-Length': bodyBuffer.length, ...headers },
          timeout: 10_000
        },
        (res) => {
          let data = '';
          res.on('data', (c) => (data += c));
          res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, statusCode: res.statusCode, body: data }));
        }
      );
      req.on('timeout', () => { req.destroy(); resolve({ ok: false, error: 'Request timeout' }); });
      req.on('error', (err) => resolve({ ok: false, error: err.message }));
      req.write(bodyBuffer);
      req.end();
    } catch (err) {
      resolve({ ok: false, error: err.message });
    }
  });
}

// ── WhatsApp via CallMeBot (free, no npm needed) ──────────────────────────────
async function sendWhatsAppAlert({ title, message }) {
  if (!alertConfig.whatsappPhone || !alertConfig.whatsappApiKey) return null;
  try {
    const phone = encodeURIComponent(alertConfig.whatsappPhone.trim());
    const apikey = encodeURIComponent(alertConfig.whatsappApiKey.trim());
    const text = encodeURIComponent(`🚨 ${title}\n\n${message}\n\n📡 ${TARGET_BASE}`);
    const url = `https://api.callmebot.com/whatsapp.php?phone=${phone}&text=${text}&apikey=${apikey}`;
    return new Promise((resolve) => {
      const req = https.get(url, { timeout: 10000 }, (res) => {
        let body = '';
        res.on('data', c => body += c);
        res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, statusCode: res.statusCode, body }));
      });
      req.on('error', err => resolve({ ok: false, error: err.message }));
      req.on('timeout', () => { req.destroy(); resolve({ ok: false, error: 'Timeout' }); });
    });
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// ── Email via Resend API (free 100 emails/day) ────────────────────────────────
async function sendEmailAlert({ title, message }) {
  if (!alertConfig.resendApiKey || !alertConfig.emailTo) return null;
  try {
    const isDown = title.includes('DOWN') || title.includes('DEGRADED');
    const color = isDown ? '#ef4444' : title.includes('RECOVERED') ? '#10b981' : '#f59e0b';
    const html = `
<div style="font-family:sans-serif;max-width:560px;margin:auto;border:1px solid #e5e7eb;border-radius:8px;overflow:hidden">
  <div style="background:${color};padding:16px 24px;">
    <h2 style="color:#fff;margin:0;font-size:1.1rem;">🚨 ${title}</h2>
  </div>
  <div style="padding:24px;background:#0f172a;color:#e2e8f0;font-size:0.95rem;line-height:1.6;">
    <pre style="white-space:pre-wrap;margin:0 0 16px;">${message}</pre>
    <a href="${TARGET_BASE}" style="display:inline-block;background:${color};color:#fff;padding:8px 16px;border-radius:4px;text-decoration:none;">Open AgriShamba →</a>
  </div>
  <div style="padding:12px 24px;background:#1e293b;color:#64748b;font-size:0.8rem;">AgriShamba SRE NOC Monitor • ${new Date().toUTCString()}</div>
</div>`;
    const payload = Buffer.from(JSON.stringify({
      from: alertConfig.emailFrom || 'alerts@agrishamba.com',
      to: [alertConfig.emailTo.trim()],
      subject: title,
      html
    }), 'utf8');
    const res = await postRequest('https://api.resend.com/emails', payload, {
      'Authorization': `Bearer ${alertConfig.resendApiKey.trim()}`,
      'Content-Type': 'application/json'
    });
    return res;
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// ── SMS via Africa's Talking (great for Kenya 🇰🇪, free sandbox) ──────────────
async function sendSmsAlert({ title, message }) {
  if (!alertConfig.atApiKey || !alertConfig.atPhone) return null;
  try {
    const username = (alertConfig.atUsername || 'sandbox').trim();
    const isLive = username !== 'sandbox';
    const apiBase = isLive
      ? 'https://api.africastalking.com/version1/messaging'
      : 'https://api.sandbox.africastalking.com/version1/messaging';
    const smsText = `AgriShamba NOC\n${title}\n${message.slice(0, 140)}`.slice(0, 160);
    const formBody = new URLSearchParams({
      username,
      to: alertConfig.atPhone.trim(),
      message: smsText
    }).toString();
    const payload = Buffer.from(formBody, 'utf8');
    const res = await postRequest(apiBase, payload, {
      'apiKey': alertConfig.atApiKey.trim(),
      'Accept': 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded'
    });
    return res;
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function dispatchPhoneAlerts({ title, message, priority = 'high', tags = 'rotating_light' }) {
  const deliveries = [];

  if (alertConfig.ntfyTopic && alertConfig.ntfyTopic.trim()) {
    const cleanTopic = alertConfig.ntfyTopic.trim().replace(/^\/+/, '');
    const base = (alertConfig.ntfyServer || 'https://ntfy.sh').replace(/\/+$/, '');
    const ntfyUrl = `${base}/${encodeURIComponent(cleanTopic)}`;
    const res = await postRequest(ntfyUrl, Buffer.from(message, 'utf8'), {
      'Title': title,
      'Priority': priority,
      'Tags': tags,
      'Click': TARGET_BASE,
      'Content-Type': 'text/plain; charset=utf-8'
    });
    deliveries.push({ channel: 'ntfy.sh', ok: res.ok, detail: res.ok ? `Sent to ${cleanTopic}` : (res.error || `HTTP ${res.statusCode}`) });
  }

  if (alertConfig.telegramBotToken && alertConfig.telegramChatId) {
    const tgUrl = `https://api.telegram.org/bot${alertConfig.telegramBotToken.trim()}/sendMessage`;
    const payload = Buffer.from(JSON.stringify({
      chat_id: alertConfig.telegramChatId.trim(),
      text: `${title}\n\n${message}\n\nTarget: ${TARGET_BASE}`
    }), 'utf8');
    const res = await postRequest(tgUrl, payload, { 'Content-Type': 'application/json' });
    deliveries.push({ channel: 'Telegram', ok: res.ok, detail: res.ok ? 'Delivered' : (res.error || `HTTP ${res.statusCode}`) });
  }

  if (alertConfig.webhookUrl && alertConfig.webhookUrl.trim()) {
    const payload = Buffer.from(JSON.stringify({
      content: `**${title}**\n${message}\nTarget: ${TARGET_BASE}`,
      text: `*${title}*\n${message}\nTarget: ${TARGET_BASE}`,
      title, message, target: TARGET_BASE, timestamp: new Date().toISOString()
    }), 'utf8');
    const res = await postRequest(alertConfig.webhookUrl.trim(), payload, { 'Content-Type': 'application/json' });
    deliveries.push({ channel: 'Webhook', ok: res.ok, detail: res.ok ? 'Delivered' : (res.error || `HTTP ${res.statusCode}`) });
  }

  // WhatsApp via CallMeBot
  const waRes = await sendWhatsAppAlert({ title, message });
  if (waRes !== null) {
    deliveries.push({ channel: 'WhatsApp', ok: waRes.ok, detail: waRes.ok ? 'Sent via CallMeBot' : (waRes.error || `HTTP ${waRes.statusCode}`) });
  }

  // Email via Resend
  const emailRes = await sendEmailAlert({ title, message });
  if (emailRes !== null) {
    deliveries.push({ channel: 'Email', ok: emailRes.ok, detail: emailRes.ok ? `Sent to ${alertConfig.emailTo}` : (emailRes.error || `HTTP ${emailRes.statusCode}`) });
  }

  // SMS via Africa's Talking
  const smsRes = await sendSmsAlert({ title, message });
  if (smsRes !== null) {
    deliveries.push({ channel: 'SMS', ok: smsRes.ok, detail: smsRes.ok ? `SMS sent to ${alertConfig.atPhone}` : (smsRes.error || `HTTP ${smsRes.statusCode}`) });
  }

  if (deliveries.length > 0) {
    state.lastAlertSentAt = new Date().toISOString();
    const summary = deliveries.map((d) => `${d.channel}: ${d.ok ? 'OK' : d.detail}`).join(' | ');
    const anyOk = deliveries.some((d) => d.ok);
    appendActivityEvent(anyOk ? 'ALERT' : 'ERROR', 'Phone Alert Dispatch', `${title} -> ${summary}`);
  }

  return deliveries;
}

async function checkDnsResolution(targetUrl) {
  const start = Date.now();
  try {
    const parsed = new URL(targetUrl);
    const res = await dns.lookup(parsed.hostname);
    return { ok: true, ip: res.address, latencyMs: Date.now() - start };
  } catch (err) {
    return { ok: false, ip: null, latencyMs: Date.now() - start, error: err.message };
  }
}

function checkTlsCertificate(targetUrl) {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== 'https:') {
        resolve({ valid: false, reason: 'Not HTTPS' });
        return;
      }
      const socket = tls.connect(
        { host: parsed.hostname, port: Number(parsed.port || 443), servername: parsed.hostname, timeout: 8000 },
        () => {
          const cert = socket.getPeerCertificate();
          socket.end();
          if (!cert || !cert.valid_to) {
            resolve({ valid: false, reason: 'No certificate returned' });
            return;
          }
          const expiresAt = new Date(cert.valid_to);
          const daysRemaining = Math.floor((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
          resolve({
            valid: daysRemaining > 0,
            issuer: cert.issuer?.O || cert.issuer?.CN || 'TLS Authority',
            validTo: expiresAt.toISOString(),
            daysRemaining
          });
        }
      );
      socket.on('error', (err) => resolve({ valid: false, reason: err.message }));
      socket.on('timeout', () => { socket.destroy(); resolve({ valid: false, reason: 'TLS handshake timeout' }); });
    } catch (err) {
      resolve({ valid: false, reason: err.message });
    }
  });
}

function evaluateSecurityHeaders(headers) {
  const checks = [
    { key: 'strict-transport-security', label: 'HSTS', ok: Boolean(headers['strict-transport-security']) },
    { key: 'x-content-type-options', label: 'NoSniff', ok: headers['x-content-type-options'] === 'nosniff' },
    { key: 'x-frame-options', label: 'FrameGuard', ok: Boolean(headers['x-frame-options']) },
    { key: 'cross-origin-opener-policy', label: 'COOP (OAuth)', ok: headers['cross-origin-opener-policy'] === 'same-origin-allow-popups' },
    { key: 'content-security-policy', label: 'CSP', ok: Boolean(headers['content-security-policy']) }
  ];
  const score = checks.filter((c) => c.ok).length;
  let grade = 'C';
  if (score === 5) grade = 'A+';
  else if (score === 4) grade = 'A';
  else if (score === 3) grade = 'B';
  else if (score <= 1) grade = 'D';
  return { grade, score, total: checks.length, details: checks };
}

function computePercentile(sortedNums, p) {
  if (sortedNums.length === 0) return 0;
  const idx = Math.min(sortedNums.length - 1, Math.max(0, Math.ceil((p / 100) * sortedNums.length) - 1));
  return sortedNums[idx];
}

function computeSreMetrics() {
  const latencies = state.history.map((h) => h.avgLatencyMs).filter((n) => typeof n === 'number').sort((a, b) => a - b);
  state.p50LatencyMs = computePercentile(latencies, 50);
  state.p95LatencyMs = computePercentile(latencies, 95);
  state.p99LatencyMs = computePercentile(latencies, 99);

  if (state.history.length > 0) {
    let satisfied = 0;
    let tolerating = 0;
    for (const h of state.history) {
      if (h.overallStatus === 'DOWN' || h.passedCount < h.totalCount) continue;
      if (h.avgLatencyMs <= APDEX_TARGET_MS) satisfied += 1;
      else if (h.avgLatencyMs <= APDEX_TARGET_MS * 4) tolerating += 1;
    }
    state.apdexScore = Number(((satisfied + tolerating * 0.5) / state.history.length).toFixed(2));
  }

  if (state.totalChecks > 0) {
    const failedRatio = (state.totalChecks - state.successfulChecks) / state.totalChecks;
    const allowedRatio = (100 - state.slaTargetPercent) / 100;
    const consumed = allowedRatio > 0 ? (failedRatio / allowedRatio) * 100 : 0;
    state.errorBudgetRemainingPercent = Number(Math.max(0, 100 - consumed).toFixed(1));
  }

  const recoveryDurations = state.incidents
    .filter((inc) => inc.to === 'OPERATIONAL' && typeof inc.durationMs === 'number')
    .map((inc) => inc.durationMs);
  if (recoveryDurations.length > 0) {
    const avgMs = recoveryDurations.reduce((a, b) => a + b, 0) / recoveryDurations.length;
    state.mttrMinutes = Number((avgMs / 60_000).toFixed(1));
  }
}

function probeUrl(urlString, timeoutMs = 12_000) {
  return new Promise((resolve) => {
    const start = Date.now();
    const client = urlString.startsWith('https') ? https : http;
    const req = client.get(urlString, { timeout: timeoutMs }, (res) => {
      let body = '';
      res.on('data', (chunk) => { if (body.length < 131_072) body += chunk; });
      res.on('end', () => {
        resolve({
          ok: res.statusCode >= 200 && res.statusCode < 400,
          statusCode: res.statusCode,
          headers: res.headers,
          latencyMs: Date.now() - start,
          body
        });
      });
    });
    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, statusCode: 0, headers: {}, latencyMs: Date.now() - start, error: `Timeout after ${timeoutMs}ms` });
    });
    req.on('error', (err) => {
      resolve({ ok: false, statusCode: 0, headers: {}, latencyMs: Date.now() - start, error: err.message });
    });
  });
}

let isChecking = false;
let pollTimer = null;

function resetPollTimer() {
  if (pollTimer) clearInterval(pollTimer);
  pollTimer = setInterval(() => runHealthCycle('SCHEDULED'), intervalMs);
}

async function runHealthCycle(trigger = 'SCHEDULED') {
  if (isChecking) return;
  isChecking = true;

  try {
    const timestamp = new Date().toISOString();
    const results = [];

    const dnsRes = await checkDnsResolution(TARGET_BASE);
    state.dnsLatencyMs = dnsRes.latencyMs;
    state.resolvedIp = dnsRes.ip;
    if (!dnsRes.ok) appendActivityEvent('ERROR', 'DNS Lookup', `Failed to resolve host: ${dnsRes.error}`);

    if (!state.sslInfo || state.totalChecks % 20 === 0) {
      state.sslInfo = await checkTlsCertificate(TARGET_BASE);
      if (state.sslInfo && !state.sslInfo.valid) {
        appendActivityEvent('ERROR', 'SSL/TLS', `Certificate issue: ${state.sslInfo.reason}`);
      } else if (state.sslInfo && state.sslInfo.daysRemaining < 14) {
        appendActivityEvent('WARN', 'SSL/TLS', `Certificate expires in ${state.sslInfo.daysRemaining} days`);
      }
    }

    const allChecks = [
      ...BUILTIN_CHECKS,
      ...customChecks.map((c) => ({ ...c, isCustom: true }))
    ];
    state.customChecksCount = customChecks.length;

    for (const check of allChecks) {
      const url = check.url ? check.url : `${TARGET_BASE}${check.path}`;
      const res = await probeUrl(url);
      let healthy = res.ok;
      let warning = false;
      let detail = res.error || `HTTP ${res.statusCode}`;

      if (check.expectStatus) {
        healthy = res.statusCode === check.expectStatus;
        detail = healthy ? `HTTP ${res.statusCode} • Auth Guard Active` : `Expected ${check.expectStatus}, got ${res.statusCode || 'ERR'}`;
      } else if (healthy && check.expectJsonField) {
        try {
          const parsed = JSON.parse(res.body);
          if (!parsed[check.expectJsonField]) {
            healthy = false;
            detail = `Missing JSON field "${check.expectJsonField}"`;
          } else if (check.id === 'listings' && Array.isArray(parsed.listings)) {
            const listings = parsed.listings;
            const catMap = {};
            const kesRate = Number(state.projectAnalytics?.fintech?.rates?.KES || 130);
            let totalValueKes = 0;
            let priceSum = 0;
            for (const item of listings) {
              const cat = item.category || 'Other';
              catMap[cat] = (catMap[cat] || 0) + 1;
              const rawP = Number(item.unitPrice || item.price || item.pricePerUnit || 0);
              const pKes = item.unitPrice !== undefined ? rawP * kesRate : rawP;
              const q = Number(item.availableQty || item.quantity || item.availableQuantity || 1);
              priceSum += pKes;
              totalValueKes += pKes * q;
            }
            const categories = Object.entries(catMap)
              .map(([name, count]) => ({ name, count }))
              .sort((a, b) => b.count - a.count)
              .slice(0, 6);
            state.projectAnalytics.marketplace = {
              activeListings: listings.length,
              totalValueKes: Math.round(totalValueKes),
              avgPriceKes: listings.length ? Math.round(priceSum / listings.length) : 0,
              categories
            };
            detail = `HTTP ${res.statusCode} • ${listings.length} active listings`;
          } else if (check.id === 'demands') {
            const demands = Array.isArray(parsed.demands) ? parsed.demands : [];
            const m = parsed.metrics || {};
            const openCount = demands.filter((d) => (d.status || 'OPEN').toUpperCase() === 'OPEN').length;
            const totalBids = demands.reduce((sum, d) => sum + (Array.isArray(d.bids) ? d.bids.length : Number(d.bidCount || 0)), 0);
            state.projectAnalytics.demands = {
              totalDemands: demands.length,
              openDemands: typeof m.openDemands === 'number' ? m.openDemands : openCount,
              totalBids: typeof m.totalBids === 'number' ? m.totalBids : totalBids,
              openVolumeKg: Number(m.totalVolumeKg || m.openVolumeKg || 0)
            };
            detail = `HTTP ${res.statusCode} • ${demands.length} demands • ${state.projectAnalytics.demands.totalBids} bids`;
          } else if (check.id === 'chama' && Array.isArray(parsed.pools)) {
            const pools = parsed.pools;
            const totalMembers = pools.reduce((s, p) => s + (Array.isArray(p.members) ? p.members.length : Number(p.memberCount || 0)), 0);
            const totalTargetKes = pools.reduce((s, p) => s + Number(p.targetAmount || p.targetKes || 0), 0);
            const totalRaisedKes = pools.reduce((s, p) => s + Number(p.currentAmount || p.raisedKes || 0), 0);
            state.projectAnalytics.chama = {
              activePools: pools.length,
              totalMembers,
              totalTargetKes: Math.round(totalTargetKes),
              totalRaisedKes: Math.round(totalRaisedKes)
            };
            detail = `HTTP ${res.statusCode} • ${pools.length} Chama pools`;
          } else if (check.id === 'transporters' && typeof parsed.count === 'number') {
            state.projectAnalytics.logistics = { driversOnline: parsed.count };
            detail = `HTTP ${res.statusCode} • ${parsed.count} drivers online`;
          } else if (check.id === 'prices') {
            const items = Array.isArray(parsed.commodities) ? parsed.commodities : (Array.isArray(parsed.prices) ? parsed.prices : (Array.isArray(parsed.data) ? parsed.data : []));
            state.projectAnalytics.commodities = {
              count: items.length,
              isLive: Boolean(parsed.isLive),
              lastUpdatedEAT: parsed.lastUpdatedEAT || parsed.lastUpdated || '',
              topItems: items.slice(0, 6).map((c) => ({
                name: c.name || c.commodity || c.crop || 'Commodity',
                price: Number(c.price || c.wholesalePrice || c.currentPrice || 0),
                unit: c.unit || 'kg',
                trend: c.trend || c.change || ''
              }))
            };
            detail = `HTTP ${res.statusCode} • ${items.length || 'OK'} commodities`;
          } else if (check.id === 'weather') {
            const regionsCount = Array.isArray(parsed.regions) ? parsed.regions.length : (parsed.regions ? Object.keys(parsed.regions).length : 0);
            state.projectAnalytics.weather = {
              regionsCount,
              source: parsed.source || 'Kilimo AI',
              forecastDate: parsed.aiForecastDate || parsed.lastUpdated || '',
              isLive: Boolean(parsed.isLive)
            };
            detail = `HTTP ${res.statusCode} • ${regionsCount} regions tracked`;
          } else if (check.id === 'agronomy') {
            const bCount = Array.isArray(parsed.benchmarks) ? parsed.benchmarks.length : (parsed.benchmarks ? Object.keys(parsed.benchmarks).length : 0);
            state.projectAnalytics.agronomy = { benchmarksCount: bCount };
            detail = `HTTP ${res.statusCode} • ${bCount} crop benchmarks`;
          } else if (check.id === 'fx') {
            state.projectAnalytics.fintech.baseCurrency = parsed.baseCurrency || 'KES';
            state.projectAnalytics.fintech.rates = parsed.rates || {};
            const rateCount = Object.keys(state.projectAnalytics.fintech.rates).length;
            detail = `HTTP ${res.statusCode} • ${rateCount} FX pairs (${state.projectAnalytics.fintech.baseCurrency})`;
          } else if (check.id === 'health') {
            state.securityAudit = evaluateSecurityHeaders(res.headers);
            const coop = res.headers['cross-origin-opener-policy'] || 'none';
            detail = `HTTP ${res.statusCode} • ${parsed.status} • Sec ${state.securityAudit.grade}`;
            if (coop !== 'same-origin-allow-popups') {
              warning = true;
              appendActivityEvent('WARN', 'Security Headers', `COOP header is "${coop}" (expected same-origin-allow-popups)`);
            }
          }
        } catch {
          healthy = false;
          detail = 'Invalid JSON response';
        }
      } else if (healthy && check.expectAnyJson) {
        try {
          const parsed = JSON.parse(res.body);
          state.projectAnalytics.fintech.mpesaMode = parsed.environment || parsed.mode || 'configured';
          detail = `HTTP ${res.statusCode} • M-Pesa (${state.projectAnalytics.fintech.mpesaMode})`;
        } catch {
          healthy = false;
          detail = 'Invalid JSON response';
        }
      } else if (healthy && check.expectHtml) {
        const hasHtml = res.body.includes('<html') || res.body.includes('<!doctype html') || res.body.includes('<!DOCTYPE html');
        const bundleMatch = res.body.match(/\/assets\/index-[A-Za-z0-9_-]+\.js/);
        if (!hasHtml) {
          healthy = false;
          detail = 'Unexpected HTML payload';
        } else {
          detail = bundleMatch ? `HTTP ${res.statusCode} • ${path.basename(bundleMatch[0])}` : `HTTP ${res.statusCode} • SPA Loaded`;
        }
      } else if (healthy && check.isCustom) {
        detail = `HTTP ${res.statusCode} • Custom Watch OK`;
      }

      if (healthy && res.latencyMs > slowThresholdMs) {
        warning = true;
        appendActivityEvent('WARN', check.name, `High latency: ${res.latencyMs}ms (>${slowThresholdMs}ms)`);
      }

      if (!healthy) {
        appendActivityEvent('ERROR', check.name, `Probe failed: ${detail}`, { statusCode: res.statusCode, latencyMs: res.latencyMs });
      }

      results.push({
        id: check.id,
        category: check.category || 'Custom',
        name: check.name,
        url,
        isCustom: Boolean(check.isCustom),
        healthy,
        warning,
        statusCode: res.statusCode,
        latencyMs: res.latencyMs,
        detail
      });
    }

    const passedCount = results.filter((r) => r.healthy).length;
    const warnCount = results.filter((r) => r.warning).length;
    const previousStatus = state.overallStatus;

    let overallStatus = 'OPERATIONAL';
    if (passedCount === 0) overallStatus = 'DOWN';
    else if (passedCount < results.length) overallStatus = 'DEGRADED';
    else if (warnCount > 0) overallStatus = 'WARNING';

    const avgLatencyMs = Math.round(results.reduce((sum, r) => sum + r.latencyMs, 0) / Math.max(1, results.length));

    state.lastCheckedAt = timestamp;
    state.overallStatus = overallStatus;
    state.latestResults = results;
    state.totalChecks += 1;
    state.intervalMs = intervalMs;
    state.slowThresholdMs = slowThresholdMs;
    if (passedCount === results.length) state.successfulChecks += 1;
    state.uptimePercent = Number(((state.successfulChecks / state.totalChecks) * 100).toFixed(2));

    state.history.unshift({ timestamp, overallStatus, avgLatencyMs, passedCount, totalCount: results.length });
    if (state.history.length > MAX_HISTORY) state.history.length = MAX_HISTORY;

    if (previousStatus !== 'STARTING' && previousStatus !== overallStatus) {
      const failedNames = results.filter((r) => !r.healthy).map((r) => `${r.name}: ${r.detail}`).join(' | ');
      let durationMs = null;
      if (overallStatus === 'OPERATIONAL' && state.incidents.length > 0) {
        durationMs = Date.now() - new Date(state.incidents[0].timestamp).getTime();
      }
      state.incidents.unshift({
        timestamp,
        from: previousStatus,
        to: overallStatus,
        durationMs,
        details: failedNames || 'All subsystems operational'
      });
      if (state.incidents.length > 80) state.incidents.length = 80;

      const evtLevel = overallStatus === 'OPERATIONAL' ? 'RECOVERY' : 'ERROR';
      appendActivityEvent(evtLevel, 'System State', `Transitioned ${previousStatus} -> ${overallStatus}`, { details: failedNames });

      if (alertConfig.enabled && !state.maintenanceMode) {
        const cooldownMs = (alertConfig.cooldownMinutes || 5) * 60_000;
        const lastAlertMs = state.lastAlertSentAt ? new Date(state.lastAlertSentAt).getTime() : 0;
        const isOutage = overallStatus === 'DOWN' || overallStatus === 'DEGRADED';
        const isWarning = overallStatus === 'WARNING' && alertConfig.notifyOnWarning;
        const isRecovery = overallStatus === 'OPERATIONAL' && alertConfig.notifyOnRecovery && (previousStatus === 'DOWN' || previousStatus === 'DEGRADED');

        if (isRecovery) {
          await dispatchPhoneAlerts({
            title: 'AgriShamba RECOVERED',
            message: `Your site is back OPERATIONAL (${passedCount}/${results.length} checks healthy, avg ${avgLatencyMs}ms).`,
            priority: 'default',
            tags: 'white_check_mark'
          });
        } else if ((isOutage || isWarning) && (Date.now() - lastAlertMs > cooldownMs || overallStatus === 'DOWN')) {
          await dispatchPhoneAlerts({
            title: `AgriShamba Alert: ${overallStatus}`,
            message: `${passedCount}/${results.length} checks passed.\nIssues: ${failedNames || 'High latency warning'}`,
            priority: overallStatus === 'DOWN' ? 'urgent' : 'high',
            tags: 'rotating_light'
          });
        }
      }
    } else if (trigger === 'MANUAL') {
      appendActivityEvent('INFO', 'Manual Audit', `Scan completed: ${overallStatus} (${passedCount}/${results.length} OK, avg ${avgLatencyMs}ms)`);
    } else if (state.totalChecks === 1) {
      appendActivityEvent('INFO', 'NOC Startup', `Initial ${results.length}-point SRE scan: ${overallStatus} (${passedCount}/${results.length} OK, avg ${avgLatencyMs}ms)`);
    }

    computeSreMetrics();
    console.log(`[NOC] ${timestamp} | ${overallStatus} | ${passedCount}/${results.length} OK | Avg ${avgLatencyMs}ms | Apdex ${state.apdexScore}`);
    saveHistory();
    broadcastState();
  } finally {
    isChecking = false;
  }
}

function generateCsvReport() {
  const rows = [['Timestamp', 'Status', 'Passed', 'Total', 'AvgLatencyMs']];
  for (const h of state.history) {
    rows.push([h.timestamp, h.overallStatus, h.passedCount, h.totalCount, h.avgLatencyMs]);
  }
  return rows.map((r) => r.join(',')).join('\n');
}

function renderDashboardHtml() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>AgriShamba SRE NOC — Continuous Monitor &amp; Phone Alerts</title>
  <style>
    :root {
      --bg: #04070e;
      --panel: rgba(11, 18, 32, 0.84);
      --panel-solid: #0b1220;
      --card: rgba(16, 26, 46, 0.82);
      --border: rgba(56, 189, 248, 0.14);
      --border-hi: rgba(16, 185, 129, 0.38);
      --text: #f8fafc;
      --muted: #94a3b8;
      --emerald: #10b981;
      --emerald-bright: #34d399;
      --amber: #f59e0b;
      --red: #ef4444;
      --blue: #38bdf8;
      --violet: #a78bfa;
      --in-oklab: ;
      --shadow-soft: 0 4px 20px rgba(0, 0, 0, 0.35), 0 1px 0 rgba(255, 255, 255, 0.04) inset;
      --shadow-glow: 0 10px 36px rgba(16, 185, 129, 0.12), 0 4px 16px rgba(0, 0, 0, 0.45);
    }
    @supports (background: linear-gradient(in oklab, white, black)) {
      :root { --in-oklab: in oklab; }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Inter', 'Segoe UI', system-ui, -apple-system, sans-serif;
      background-color: var(--bg);
      background-image:
        radial-gradient(circle at 12% 8%, rgba(16, 185, 129, 0.14) 0%, transparent 40%),
        radial-gradient(circle at 88% 12%, rgba(56, 189, 248, 0.12) 0%, transparent 42%),
        radial-gradient(circle at 50% 95%, rgba(167, 139, 250, 0.08) 0%, transparent 45%),
        radial-gradient(circle, rgba(148, 163, 184, 0.10) 1px, transparent 1.5px);
      background-size: 100% 100%, 100% 100%, 100% 100%, 28px 28px;
      background-attachment: fixed;
      color: var(--text);
      padding: 20px;
      min-height: 100vh;
    }
    .wrap { max-width: 1400px; margin: 0 auto; }

    /* ── Top Command Bar ── */
    .topbar {
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px;
      margin-bottom: 18px; padding: 14px 18px;
      background: var(--panel);
      backdrop-filter: blur(14px);
      border: 1px solid var(--border);
      border-radius: 16px;
      box-shadow: var(--shadow-soft);
    }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand-orb {
      position: relative; width: 42px; height: 42px; border-radius: 12px;
      background: linear-gradient(135deg var(--in-oklab), #10b981, #0ea5e9);
      display: grid; place-items: center; font-size: 1.3rem;
      box-shadow: 0 0 24px rgba(16, 185, 129, 0.35);
      flex-shrink: 0;
    }
    .pulse-dot {
      position: absolute; top: -3px; right: -3px; width: 12px; height: 12px; border-radius: 50%;
      background: var(--emerald-bright); border: 2px solid var(--bg);
    }
    @media (prefers-reduced-motion: no-preference) {
      body:not(.motion-paused) .pulse-dot { animation: pulse 2.2s ease-out infinite; }
      body:not(.motion-paused) .scan-sweep::after { animation: sweep 4.5s linear infinite; }
      body:not(.motion-paused) .ticker-track { animation: tickerScroll 28s linear infinite; }
      body:not(.motion-paused) .ticker-wrap:hover .ticker-track { animation-play-state: paused; }
      body:not(.motion-paused) .reveal-card { animation: cardIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) both; }
    }
    @keyframes pulse {
      0% { box-shadow: 0 0 0 0 rgba(52, 211, 153, 0.75); }
      70% { box-shadow: 0 0 0 10px rgba(52, 211, 153, 0); }
      100% { box-shadow: 0 0 0 0 rgba(52, 211, 153, 0); }
    }
    @keyframes sweep {
      0% { transform: translateX(-100%); }
      100% { transform: translateX(220%); }
    }
    @keyframes tickerScroll {
      0% { transform: translateX(0); }
      100% { transform: translateX(-50%); }
    }
    @keyframes cardIn {
      from { opacity: 0; transform: translateY(10px) scale(0.985); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    h1 { margin: 0; font-size: 1.25rem; font-weight: 800; letter-spacing: -0.01em; }
    .sub { color: var(--muted); font-size: 0.8rem; margin-top: 2px; }
    .actions { display: flex; gap: 7px; flex-wrap: wrap; align-items: center; }
    .btn {
      background: linear-gradient(135deg var(--in-oklab), #10b981, #059669);
      color: #022c22; border: none; padding: 8px 13px; border-radius: 10px;
      font-weight: 700; font-size: 0.78rem; cursor: pointer;
      transition: transform 0.16s ease, opacity 0.16s ease, border-color 0.16s ease;
    }
    .btn:hover { opacity: 0.92; transform: translateY(-1px); }
    .btn:active { transform: translateY(0) scale(0.98); }
    .btn-ghost { background: var(--card); color: var(--text); border: 1px solid var(--border); }
    .btn-ghost:hover { border-color: var(--border-hi); }
    .btn-warn { background: rgba(245, 158, 11, 0.18); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.45); }

    /* ── Live Commodity Ticker Ribbon ── */
    .ticker-wrap {
      overflow: hidden; border-radius: 12px; margin-bottom: 16px;
      background: rgba(11, 18, 32, 0.78); border: 1px solid var(--border);
      padding: 8px 14px; display: flex; align-items: center; gap: 12px;
      mask-image: linear-gradient(to right, transparent, black 3%, black 97%, transparent);
    }
    .ticker-label {
      font-size: 0.7rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em;
      color: var(--emerald-bright); white-space: nowrap; z-index: 2;
    }
    .ticker-viewport { overflow: hidden; flex: 1; }
    .ticker-track { display: flex; gap: 18px; width: max-content; }
    .tick-item {
      display: inline-flex; align-items: center; gap: 6px; font-size: 0.78rem;
      background: rgba(30, 41, 59, 0.65); padding: 4px 10px; border-radius: 999px;
      border: 1px solid rgba(148, 163, 184, 0.14); white-space: nowrap;
    }
    .tick-item strong { color: #f8fafc; }
    .tick-price { color: var(--emerald-bright); font-weight: 700; }

    /* ── Hero Posture + Radial Ring + Latency ── */
    .hero { display: grid; grid-template-columns: 1.65fr 1fr; gap: 14px; margin-bottom: 16px; }
    @media (max-width: 960px) { .hero { grid-template-columns: 1fr; } }
    .panel {
      position: relative; overflow: hidden;
      background: var(--panel); backdrop-filter: blur(14px);
      border: 1px solid var(--border); border-radius: 16px; padding: 16px 18px;
      box-shadow: var(--shadow-soft);
    }
    .scan-sweep::after {
      content: ""; position: absolute; inset: 0; width: 45%;
      background: linear-gradient(90deg, transparent, rgba(16, 185, 129, 0.05), transparent);
      pointer-events: none;
    }
    .hero-top { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
    .ring-gauge {
      --p: 100%;
      width: 82px; height: 82px; border-radius: 50%; flex-shrink: 0;
      background: conic-gradient(var(--emerald) var(--p), rgba(30, 41, 59, 0.9) 0%);
      display: grid; place-items: center; position: relative;
      box-shadow: 0 0 24px rgba(16, 185, 129, 0.18);
    }
    .ring-inner {
      width: 64px; height: 64px; border-radius: 50%; background: var(--panel-solid);
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      font-weight: 800; font-size: 0.95rem; line-height: 1.05;
    }
    .ring-inner span { font-size: 0.62rem; color: var(--muted); font-weight: 600; text-transform: uppercase; }
    .status-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; }
    .pill { padding: 5px 13px; border-radius: 999px; font-weight: 800; font-size: 0.74rem; letter-spacing: 0.04em; }
    .OPERATIONAL { background: rgba(16, 185, 129, 0.16); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.45); }
    .WARNING, .DEGRADED { background: rgba(245, 158, 11, 0.16); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.45); }
    .DOWN, .STARTING { background: rgba(239, 68, 68, 0.16); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.45); }

    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); gap: 9px; margin-top: 14px; }
    .kpi {
      background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px;
      transition: transform 0.2s ease, border-color 0.2s ease;
    }
    .kpi:hover { transform: translateY(-2px); border-color: var(--border-hi); }
    .kpi .label { color: var(--muted); font-size: 0.67rem; text-transform: uppercase; letter-spacing: 0.06em; }
    .kpi .val { font-size: 1.12rem; font-weight: 800; margin-top: 4px; }
    .uptime-bar { display: flex; gap: 3px; height: 22px; align-items: stretch; margin-top: 10px; }
    .ubar-seg { flex: 1; border-radius: 3px; min-width: 3px; cursor: pointer; opacity: 0.88; transition: transform 0.15s ease, opacity 0.15s ease; }
    .ubar-seg:hover { opacity: 1; transform: scaleY(1.16); }
    svg.spark { width: 100%; height: 96px; margin-top: 8px; overflow: visible; }

    /* ── Section Analytics Command Deck ── */
    .section-title {
      font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.09em; color: var(--muted);
      margin: 20px 0 10px 0; display: flex; justify-content: space-between; align-items: center; font-weight: 700;
    }
    .analytics-deck {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 12px; margin-bottom: 16px;
    }
    .acard {
      background: linear-gradient(160deg var(--in-oklab), rgba(17, 27, 48, 0.92), rgba(10, 16, 30, 0.95));
      border: 1px solid var(--border); border-radius: 15px; padding: 14px 16px;
      box-shadow: var(--shadow-soft);
      transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .acard:hover { transform: translateY(-2px); border-color: var(--border-hi); box-shadow: var(--shadow-glow); }
    .acard-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .acard-title { font-weight: 800; font-size: 0.92rem; display: flex; align-items: center; gap: 7px; }
    .acard-tag { font-size: 0.68rem; padding: 3px 8px; border-radius: 999px; background: rgba(56, 189, 248, 0.12); color: var(--blue); font-weight: 700; }
    .astats { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
    .astat { background: rgba(6, 10, 20, 0.55); border: 1px solid rgba(148, 163, 184, 0.1); border-radius: 10px; padding: 8px 10px; }
    .astat .k { font-size: 0.66rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
    .astat .v { font-size: 1.05rem; font-weight: 800; margin-top: 2px; color: #f8fafc; }
    .dist-row { margin-top: 8px; display: flex; flex-direction: column; gap: 5px; }
    .dist-item { display: flex; align-items: center; gap: 8px; font-size: 0.74rem; }
    .dist-name { width: 88px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--muted); }
    .dist-track { flex: 1; height: 6px; background: #1e293b; border-radius: 999px; overflow: hidden; }
    .dist-fill { height: 100%; border-radius: 999px; background: linear-gradient(90deg var(--in-oklab), #10b981, #38bdf8); transition: width 0.5s ease; }
    .sec-chips { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
    .sec-chip { font-size: 0.69rem; padding: 3px 8px; border-radius: 6px; font-weight: 700; }
    .sec-ok { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35); }
    .sec-miss { background: rgba(239, 68, 68, 0.14); color: #fca5a5; border: 1px solid rgba(239, 68, 68, 0.35); }

    /* ── Subsystem Health Matrix ── */
    .matrix { display: grid; grid-template-columns: repeat(auto-fit, minmax(248px, 1fr)); gap: 11px; }
    .card {
      background: var(--card); border: 1px solid var(--border); border-radius: 13px; padding: 12px 14px;
      display: flex; flex-direction: column; gap: 6px; position: relative;
      transition: transform 0.2s ease, border-color 0.2s ease;
    }
    .card:hover { transform: translateY(-2px); border-color: var(--border-hi); }
    .card-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
    .cat { font-size: 0.67rem; font-weight: 700; text-transform: uppercase; color: var(--blue); letter-spacing: 0.05em; }
    .card h3 { margin: 2px 0 0 0; font-size: 0.9rem; }
    .badge-ok { color: #34d399; font-size: 0.72rem; font-weight: 800; }
    .badge-warn { color: #fbbf24; font-size: 0.72rem; font-weight: 800; }
    .badge-err { color: #f87171; font-size: 0.72rem; font-weight: 800; }
    .detail { color: var(--muted); font-size: 0.78rem; }
    .bar-bg { height: 5px; background: #1e293b; border-radius: 999px; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 999px; transition: width 0.45s ease; }

    /* ── Activity & Incidents Split ── */
    .split { display: grid; grid-template-columns: 1.2fr 1fr; gap: 14px; margin-top: 16px; }
    @media (max-width: 900px) { .split { grid-template-columns: 1fr; } }
    .feed { max-height: 310px; overflow-y: auto; display: flex; flex-direction: column; gap: 7px; }
    .evt { background: var(--card); border: 1px solid var(--border); border-left: 3px solid var(--blue); border-radius: 9px; padding: 8px 11px; font-size: 0.79rem; }
    .evt.ERROR { border-left-color: var(--red); }
    .evt.WARN { border-left-color: var(--amber); }
    .evt.RECOVERY { border-left-color: var(--emerald); }
    .evt.ALERT { border-left-color: #c084fc; }
    .evt-head { display: flex; justify-content: space-between; color: var(--muted); font-size: 0.71rem; margin-bottom: 2px; }
    .chip { background: var(--card); color: var(--muted); border: 1px solid var(--border); padding: 4px 10px; border-radius: 999px; font-size: 0.72rem; cursor: pointer; font-weight: 600; }
    .chip.active { background: var(--blue); color: #082f49; border-color: var(--blue); }
    table { width: 100%; border-collapse: collapse; font-size: 0.79rem; }
    th, td { padding: 7px 8px; border-bottom: 1px solid var(--border); text-align: left; }
    th { color: var(--muted); font-size: 0.7rem; text-transform: uppercase; }
    .del-btn { background: transparent; border: none; color: var(--muted); cursor: pointer; font-size: 0.75rem; padding: 2px 5px; }
    .del-btn:hover { color: var(--red); }

    /* ── Native Accessible <dialog> Modals ── */
    dialog.noc-dialog {
      background: var(--panel-solid); color: var(--text);
      border: 1px solid var(--border-hi); border-radius: 18px;
      max-width: 540px; width: calc(100% - 28px); padding: 22px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
      opacity: 0; transform: translateY(10px) scale(0.98);
      transition: opacity 0.2s ease-out, transform 0.2s ease-out, display, overlay;
      transition-behavior: allow-discrete;
    }
    dialog.noc-dialog[open] { opacity: 1; transform: translateY(0) scale(1); }
    @starting-style {
      dialog.noc-dialog[open] { opacity: 0; transform: translateY(10px) scale(0.98); }
    }
    dialog.noc-dialog:modal { overscroll-behavior: contain; }
    dialog.noc-dialog::backdrop {
      overflow: hidden; overscroll-behavior: contain;
      background: rgba(2, 6, 15, 0.78); backdrop-filter: blur(8px);
    }
    .field { margin-bottom: 11px; }
    .field label { display: block; font-size: 0.76rem; color: var(--muted); margin-bottom: 4px; font-weight: 600; }
    .field input, .field select { width: 100%; background: rgba(16, 26, 46, 0.9); border: 1px solid var(--border); color: var(--text); padding: 9px 11px; border-radius: 9px; font-size: 0.84rem; }

    @media print {
      body { background: #fff; color: #000; }
      .actions, .btn, .chip, .del-btn, .ticker-wrap { display: none !important; }
      .panel, .card, .kpi, .acard { border-color: #cbd5e1; background: #fff; color: #000; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="topbar">
      <div class="brand">
        <div class="brand-orb" aria-hidden="true">🌱<div class="pulse-dot" id="pulseDot"></div></div>
        <div>
          <h1>AgriShamba Command Deck &amp; SRE NOC</h1>
          <div class="sub">Target: <strong>${TARGET_BASE}</strong> (<span id="resolvedIp">DNS...</span>) • SSE Live • <span id="countdown">Next scan in --s</span></div>
        </div>
      </div>
      <div class="actions">
        <button type="button" class="btn btn-ghost" id="motionBtn" onclick="toggleMotion()">⏸ Pause Motion</button>
        <button type="button" class="btn btn-ghost" onclick="openAlertsModal()">📱 Phone Alerts</button>
        <button type="button" class="btn btn-ghost" onclick="openCustomModal()">➕ Watch URL</button>
        <button type="button" class="btn btn-ghost" onclick="openSettingsModal()">⚙ Settings</button>
        <button type="button" class="btn btn-ghost" id="maintBtn" onclick="toggleMaintenance()">🛠 Maintenance: OFF</button>
        <button type="button" class="btn btn-ghost" onclick="window.open('/api/export/csv')">📄 CSV</button>
        <button type="button" class="btn btn-ghost" onclick="window.print()">🖨 Print SLA</button>
        <button type="button" class="btn btn-ghost" onclick="window.location.href='/auth/change-password'">🔑 Password</button>
        <form method="POST" action="/api/auth/logout" style="display:inline" onsubmit="return confirm('Log out of AgriShamba NOC?')">
          <button type="submit" class="btn btn-ghost" style="color:#fca5a5;border-color:rgba(239,68,68,0.3)">🚪 Logout</button>
        </form>
        <button type="button" class="btn" onclick="triggerCheck()">▶ Scan Now</button>
      </div>
    </div>

    <!-- Live Commodity Price Ticker Ribbon -->
    <div class="ticker-wrap" aria-label="Live Commodity Market Prices">
      <div class="ticker-label">📈 Live Market</div>
      <div class="ticker-viewport">
        <div class="ticker-track" id="commodityTicker">
          <div class="tick-item"><span>Loading live Kenyan commodity prices...</span></div>
        </div>
      </div>
    </div>

    <div class="hero">
      <div class="panel scan-sweep">
        <div class="hero-top">
          <div style="display:flex;align-items:center;gap:16px;">
            <div class="ring-gauge" id="healthRing" aria-label="Overall health percentage">
              <div class="ring-inner"><strong id="ringPct">--%</strong><span>Health</span></div>
            </div>
            <div>
              <div style="font-weight:800;font-size:1.05rem;">Global SRE Health &amp; 99.9% SLA Posture</div>
              <div class="sub" id="lastChecked">Initializing 12-point telemetry...</div>
            </div>
          </div>
          <span id="statusPill" class="pill STARTING">STARTING</span>
        </div>
        <div class="kpis">
          <div class="kpi"><div class="label">Uptime</div><div class="val" id="uptime">--%</div></div>
          <div class="kpi"><div class="label">Apdex Score</div><div class="val" id="apdex">--</div></div>
          <div class="kpi"><div class="label">SLA Budget</div><div class="val" id="slaBudget">--%</div></div>
          <div class="kpi"><div class="label">P50 / P95</div><div class="val" id="percentiles">--</div></div>
          <div class="kpi"><div class="label">Security Grade</div><div class="val" id="secGrade">--</div></div>
          <div class="kpi"><div class="label">SSL Cert</div><div class="val" id="sslDays">--</div></div>
        </div>
        <div class="sub" style="margin-top:12px;">Uptime Timeline (Last 60 Scans)</div>
        <div class="uptime-bar" id="uptimeBar"></div>
      </div>

      <div class="panel" style="display:flex;flex-direction:column;justify-content:space-between;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-weight:800;font-size:0.94rem;">Latency Trend &amp; Tail Risk</span>
          <span class="sub" id="dnsBadge">DNS: --ms</span>
        </div>
        <svg class="spark" id="sparkSvg" viewBox="0 0 400 96" preserveAspectRatio="none"></svg>
        <div class="sub" id="sparkMeta">Collecting latency samples...</div>
      </div>
    </div>

    <!-- Live Per-Section Project Analytics Command Deck -->
    <div class="section-title">
      <span>📊 Live Project Section Analytics (How Every Module Is Working)</span>
      <span id="analyticsSync" style="color:var(--emerald-bright);font-size:0.75rem;">Real-time Telemetry</span>
    </div>
    <div class="analytics-deck" id="analyticsDeck"></div>

    <div class="section-title">
      <span>🛰 Subsystem &amp; Custom Endpoint Telemetry</span>
      <span id="passSummary" style="color:var(--text);">-- / -- Healthy</span>
    </div>
    <div class="matrix" id="checksGrid"></div>

    <div class="split">
      <div class="panel">
        <div class="status-row" style="margin-bottom:9px;">
          <span style="font-weight:700;">Live Activity &amp; Phone Alert Audit Feed</span>
          <div style="display:flex;gap:6px;">
            <button type="button" class="chip active" onclick="setFilter('ALL', this)">All</button>
            <button type="button" class="chip" onclick="setFilter('ALERTS', this)">Errors &amp; Alerts</button>
            <button type="button" class="chip" onclick="setFilter('RECOVERY', this)">Recoveries</button>
          </div>
        </div>
        <div class="feed" id="eventsFeed"></div>
      </div>

      <div class="panel">
        <div style="font-weight:700;margin-bottom:9px;">Incident Log &amp; Recent Scans (MTTR: <span id="mttrVal">0m</span>)</div>
        <table>
          <thead><tr><th>Time</th><th>State</th><th>Passed</th><th>Avg</th></tr></thead>
          <tbody id="historyBody"></tbody>
        </table>
      </div>
    </div>
  </div>

  <!-- Phone Alert Modal -->
  <dialog class="noc-dialog" id="alertsModal" closedby="any" aria-labelledby="alerts-title">
    <div class="status-row" style="margin-bottom:12px;">
      <h1 id="alerts-title" style="margin:0;font-size:1.05rem;">📱 Alert Channels</h1>
      <form method="dialog"><button class="btn btn-ghost" aria-label="Close alert settings">✕</button></form>
    </div>

      <details open style="margin-bottom:12px;">
        <summary style="cursor:pointer;font-weight:600;color:#34d399;padding:6px 0;">📲 WhatsApp (Free via CallMeBot)</summary>
        <div style="padding:8px 0 0 4px;">
          <div class="field">
            <label>Your WhatsApp Number (with country code)</label>
            <input id="waPhone" placeholder="e.g. +254712345678" />
          </div>
          <div class="field">
            <label>CallMeBot API Key <a href="https://www.callmebot.com/blog/free-api-whatsapp-messages/" target="_blank" style="color:#34d399;font-size:0.8rem;">▶ Get Free Key</a></label>
            <input id="waApiKey" placeholder="e.g. 123456" />
          </div>
          <div class="sub" style="color:#94a3b8;margin-bottom:6px;">⚡ To activate: Save the number +34 644 59 97 23 on your phone, then send it the WhatsApp message: <strong>I allow callmebot to send me messages</strong>. You'll receive your API key.</div>
        </div>
      </details>

      <details style="margin-bottom:12px;">
        <summary style="cursor:pointer;font-weight:600;color:#60a5fa;padding:6px 0;">📧 Email (Free via Resend — 100/day)</summary>
        <div style="padding:8px 0 0 4px;">
          <div class="field">
            <label>Resend API Key <a href="https://resend.com/signup" target="_blank" style="color:#60a5fa;font-size:0.8rem;">▶ Sign Up Free</a></label>
            <input id="resendKey" placeholder="re_xxxxxxxxxxxx" />
          </div>
          <div class="field">
            <label>Send Alerts To (your email)</label>
            <input id="emailTo" placeholder="e.g. yourname@gmail.com" type="email" />
          </div>
          <div class="sub" style="color:#94a3b8;margin-bottom:6px;">⚡ Resend free tier: 100 emails/day, 3,000/month. No credit card needed. Styled HTML alert emails.</div>
        </div>
      </details>

      <details style="margin-bottom:12px;">
        <summary style="cursor:pointer;font-weight:600;color:#f59e0b;padding:6px 0;">💬 SMS — Africa's Talking (Kenya 🇰🇪)</summary>
        <div style="padding:8px 0 0 4px;">
          <div class="field">
            <label>Africa's Talking API Key <a href="https://africastalking.com/sign_up" target="_blank" style="color:#f59e0b;font-size:0.8rem;">▶ Sign Up Free</a></label>
            <input id="atKey" placeholder="atsk_xxxxxxxxxxxxxxxxxxxxxxxx" />
          </div>
          <div class="field">
            <label>Username (use <strong>sandbox</strong> for testing)</label>
            <input id="atUser" placeholder="sandbox" />
          </div>
          <div class="field">
            <label>Your Phone Number (with country code)</label>
            <input id="atPhone" placeholder="e.g. +254712345678" />
          </div>
          <div class="sub" style="color:#94a3b8;margin-bottom:6px;">⚡ Sandbox is completely free. Change username to your registered AT username to send live SMS.</div>
        </div>
      </details>

      <details style="margin-bottom:12px;">
        <summary style="cursor:pointer;font-weight:600;color:#a78bfa;padding:6px 0;">🔔 Other Channels (ntfy / Telegram / Webhook)</summary>
        <div style="padding:8px 0 0 4px;">
          <div class="field">
            <label>1. ntfy.sh Topic (Free Instant Android/iOS Push)</label>
            <input id="ntfyTopic" placeholder="e.g. agrishamba-alerts-2026" />
          </div>
          <div class="field">
            <label>2. Telegram Bot Token (Optional)</label>
            <input id="tgToken" placeholder="123456:ABC-DEF..." />
          </div>
          <div class="field">
            <label>Telegram Chat ID (Optional)</label>
            <input id="tgChatId" placeholder="e.g. 987654321" />
          </div>
          <div class="field">
            <label>3. Discord / Slack / Custom Webhook URL (Optional)</label>
            <input id="webhookUrl" placeholder="https://discord.com/api/webhooks/..." />
          </div>
        </div>
      </details>

      <div id="alertSaveMsg" class="sub" style="margin-bottom:10px;color:#34d399;"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;">
        <button type="button" class="btn btn-ghost" onclick="sendTestAlert()">📲 Send Test Alert</button>
        <button type="button" class="btn" onclick="saveAlerts()">💾 Save All</button>
      </div>
  </dialog>

  <!-- Custom Watchlist Modal -->
  <dialog class="noc-dialog" id="customModal" closedby="any" aria-labelledby="custom-title">
    <div class="status-row" style="margin-bottom:12px;">
      <h1 id="custom-title" style="margin:0;font-size:1.05rem;">➕ Add Custom URL to Monitor</h1>
      <form method="dialog"><button class="btn btn-ghost" aria-label="Close custom URL modal">✕</button></form>
    </div>
    <div class="field">
      <label for="customName">Service / Endpoint Name</label>
      <input id="customName" placeholder="e.g. Render Dashboard or Payment Webhook" autofocus />
    </div>
    <div class="field">
      <label for="customUrl">Full URL (https://...)</label>
      <input id="customUrl" placeholder="https://agrilink-pyrv.onrender.com/api/listings" />
    </div>
    <div id="customMsg" class="sub" style="margin-bottom:10px;color:#34d399;"></div>
    <div style="display:flex;gap:8px;justify-content:flex-end;">
      <button type="button" class="btn" onclick="addCustomCheck()">Add &amp; Scan Now</button>
    </div>
  </dialog>

  <!-- Monitor Settings Modal -->
  <dialog class="noc-dialog" id="settingsModal" closedby="any" aria-labelledby="settings-title">
    <div class="status-row" style="margin-bottom:12px;">
      <h1 id="settings-title" style="margin:0;font-size:1.05rem;">⚙ Monitor Thresholds &amp; Interval</h1>
      <form method="dialog"><button class="btn btn-ghost" aria-label="Close monitor settings">✕</button></form>
    </div>
    <div class="field">
      <label for="pollIntervalSel">Scan Interval</label>
      <select id="pollIntervalSel" autofocus>
        <option value="15000">Every 15 seconds</option>
        <option value="30000">Every 30 seconds (Recommended)</option>
        <option value="60000">Every 1 minute</option>
        <option value="300000">Every 5 minutes</option>
      </select>
    </div>
    <div class="field">
      <label for="slowThresholdInput">Slow Latency Warning Threshold (ms)</label>
      <input id="slowThresholdInput" type="number" min="500" step="250" />
    </div>
    <div id="settingsMsg" class="sub" style="margin-bottom:10px;color:#34d399;"></div>
    <div style="display:flex;gap:8px;justify-content:flex-end;">
      <button type="button" class="btn" onclick="saveSettings()">Apply Settings</button>
    </div>
  </dialog>

  <script>
    let currentFilter = 'ALL';
    let latestSnapshot = null;
    let secondsLeft = Math.round(${intervalMs} / 1000);

    function closeModal(id) { document.getElementById(id).close(); }
    function openCustomModal() { document.getElementById('customMsg').textContent = ''; document.getElementById('customModal').showModal(); }
    function openSettingsModal() {
      document.getElementById('settingsMsg').textContent = '';
      if (latestSnapshot) {
        document.getElementById('pollIntervalSel').value = String(latestSnapshot.intervalMs || 30000);
        document.getElementById('slowThresholdInput').value = String(latestSnapshot.slowThresholdMs || 3500);
      }
      document.getElementById('settingsModal').showModal();
    }
    function openAlertsModal() {
      document.getElementById('alertsModal').showModal();
      fetch('/api/alerts/config').then(r => r.json()).then(cfg => {
        document.getElementById('ntfyTopic').value = cfg.ntfyTopic || '';
        document.getElementById('tgToken').value = cfg.telegramBotToken || '';
        document.getElementById('tgChatId').value = cfg.telegramChatId || '';
        document.getElementById('webhookUrl').value = cfg.webhookUrl || '';
        document.getElementById('waPhone').value = cfg.whatsappPhone || '';
        document.getElementById('waApiKey').value = cfg.whatsappApiKey || '';
        document.getElementById('resendKey').value = cfg.resendApiKey || '';
        document.getElementById('emailTo').value = cfg.emailTo || '';
        document.getElementById('atKey').value = cfg.atApiKey || '';
        document.getElementById('atUser').value = cfg.atUsername || 'sandbox';
        document.getElementById('atPhone').value = cfg.atPhone || '';
      });
    }

    async function saveAlerts() {
      const body = {
        ntfyTopic: document.getElementById('ntfyTopic').value,
        telegramBotToken: document.getElementById('tgToken').value,
        telegramChatId: document.getElementById('tgChatId').value,
        webhookUrl: document.getElementById('webhookUrl').value,
        whatsappPhone: document.getElementById('waPhone').value,
        whatsappApiKey: document.getElementById('waApiKey').value,
        resendApiKey: document.getElementById('resendKey').value,
        emailTo: document.getElementById('emailTo').value,
        atApiKey: document.getElementById('atKey').value,
        atUsername: document.getElementById('atUser').value,
        atPhone: document.getElementById('atPhone').value
      };
      const res = await fetch('/api/alerts/config', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      document.getElementById('alertSaveMsg').textContent = data.ok ? '✅ All channels saved!' : '❌ Failed';
    }

    async function sendTestAlert() {
      await saveAlerts();
      document.getElementById('alertSaveMsg').textContent = 'Sending test alert...';
      const res = await fetch('/api/alerts/test', { method: 'POST' });
      const data = await res.json();
      document.getElementById('alertSaveMsg').textContent = (!data.deliveries || data.deliveries.length === 0)
        ? '⚠️ Enter an ntfy topic, Telegram bot, or Webhook first.'
        : data.deliveries.map(d => d.channel + ': ' + (d.ok ? '✅ Sent!' : '❌ ' + d.detail)).join(' | ');
    }

    async function addCustomCheck() {
      const name = document.getElementById('customName').value.trim();
      const url = document.getElementById('customUrl').value.trim();
      if (!name || !url.startsWith('http')) {
        document.getElementById('customMsg').textContent = '⚠️ Enter a valid name and https:// URL.';
        return;
      }
      await fetch('/api/custom-checks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, url }) });
      closeModal('customModal');
      triggerCheck();
    }

    async function removeCustomCheck(id) {
      await fetch('/api/custom-checks?id=' + encodeURIComponent(id), { method: 'DELETE' });
      triggerCheck();
    }

    async function saveSettings() {
      const intervalMs = Number(document.getElementById('pollIntervalSel').value);
      const slowThresholdMs = Number(document.getElementById('slowThresholdInput').value);
      await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ intervalMs, slowThresholdMs }) });
      secondsLeft = Math.round(intervalMs / 1000);
      closeModal('settingsModal');
    }

    async function toggleMaintenance() { await fetch('/api/maintenance', { method: 'POST' }); }

    function setFilter(f, el) {
      currentFilter = f;
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      el.classList.add('active');
      if (latestSnapshot) renderEvents(latestSnapshot.events || []);
    }

    function renderSparkline(history) {
      const svg = document.getElementById('sparkSvg');
      const samples = [...history].slice(0, 40).reverse();
      if (samples.length < 2) { svg.innerHTML = ''; return; }
      const maxLat = Math.max(500, ...samples.map(s => s.avgLatencyMs));
      const pts = samples.map((s, i) => ((i / (samples.length - 1)) * 400).toFixed(1) + ',' + (78 - (s.avgLatencyMs / maxLat) * 68).toFixed(1)).join(' ');
      svg.innerHTML = '<polyline fill="none" stroke="#10b981" stroke-width="2.5" stroke-linejoin="round" points="' + pts + '" />';
      const minLat = Math.min(...samples.map(s => s.avgLatencyMs));
      document.getElementById('sparkMeta').textContent = 'Last ' + samples.length + ' scans • Min: ' + minLat + 'ms • Peak: ' + maxLat + 'ms • P99: ' + (latestSnapshot?.p99LatencyMs || 0) + 'ms';
    }

    function renderEvents(events) {
      const filtered = events.filter(e => {
        if (currentFilter === 'ALERTS') return e.level === 'ERROR' || e.level === 'WARN' || e.level === 'ALERT';
        if (currentFilter === 'RECOVERY') return e.level === 'RECOVERY';
        return true;
      });
      const feed = document.getElementById('eventsFeed');
      if (filtered.length === 0) { feed.innerHTML = '<div class="sub">No events match this filter.</div>'; return; }
      feed.innerHTML = filtered.slice(0, 50).map(e => \`
        <div class="evt \${e.level}">
          <div class="evt-head"><strong>[\${e.level}] \${e.source}</strong><span>\${new Date(e.timestamp).toLocaleTimeString()}</span></div>
          <div>\${e.message}</div>
        </div>
      \`).join('');
    }

    function toggleMotion() {
      const paused = document.body.classList.toggle('motion-paused');
      document.getElementById('motionBtn').textContent = paused ? '▶ Resume Motion' : '⏸ Pause Motion';
    }

    // Light-dismiss fallback for browsers without <dialog closedby="any">
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dlg) => {
        const r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      for (const dlg of document.querySelectorAll('dialog[closedby="any"]')) {
        let pressedOutside = false;
        dlg.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dlg); });
        dlg.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dlg)) dlg.close(); });
      }
    }

    function fmtKes(n) { return 'KES ' + Number(n || 0).toLocaleString(); }

    function renderTicker(commodities) {
      const track = document.getElementById('commodityTicker');
      const items = (commodities && commodities.topItems) || [];
      if (!items.length) return;
      const html = items.map(c =>
        '<div class="tick-item"><strong>' + c.name + '</strong><span class="tick-price">KES ' + Number(c.price || 0).toLocaleString() + '/' + (c.unit || 'kg') + '</span></div>'
      ).join('');
      track.innerHTML = html + html;
    }

    function renderAnalyticsDeck(data) {
      const a = data.projectAnalytics || {};
      const m = a.marketplace || {};
      const d = a.demands || {};
      const ch = a.chama || {};
      const log = a.logistics || {};
      const com = a.commodities || {};
      const w = a.weather || {};
      const agr = a.agronomy || {};
      const fin = a.fintech || {};
      const sec = data.securityAudit || {};
      const ssl = data.sslInfo || {};

      const maxCat = Math.max(1, ...(m.categories || []).map(c => c.count));
      const catBars = (m.categories || []).length
        ? m.categories.map(c => '<div class="dist-item"><span class="dist-name">' + c.name + '</span><div class="dist-track"><div class="dist-fill" style="width:' + Math.round((c.count / maxCat) * 100) + '%"></div></div><strong>' + c.count + '</strong></div>').join('')
        : '<div class="sub">No categories yet</div>';

      const rateEntries = Object.entries(fin.rates || {}).slice(0, 4);
      const ratesHtml = rateEntries.length
        ? rateEntries.map(([cur, val]) => '<div class="astat"><div class="k">1 ' + (fin.baseCurrency || 'KES') + ' → ' + cur + '</div><div class="v">' + Number(val).toFixed(4) + '</div></div>').join('')
        : '<div class="astat"><div class="k">FX Feed</div><div class="v">Syncing...</div></div>';

      const secChips = (sec.details || []).map(s => '<span class="sec-chip ' + (s.ok ? 'sec-ok' : 'sec-miss') + '">' + (s.ok ? '✓ ' : '✕ ') + s.label + '</span>').join('');

      document.getElementById('analyticsDeck').innerHTML = \`
        <div class="acard reveal-card">
          <div class="acard-head"><div class="acard-title">🛒 Marketplace &amp; Inventory</div><span class="acard-tag">MongoDB Live</span></div>
          <div class="astats">
            <div class="astat"><div class="k">Active Listings</div><div class="v">\${m.activeListings || 0}</div></div>
            <div class="astat"><div class="k">Inventory Value</div><div class="v">\${fmtKes(m.totalValueKes)}</div></div>
            <div class="astat"><div class="k">Avg Unit Price</div><div class="v">\${fmtKes(m.avgPriceKes)}</div></div>
            <div class="astat"><div class="k">Categories</div><div class="v">\${(m.categories || []).length}</div></div>
          </div>
          <div class="dist-row">\${catBars}</div>
        </div>

        <div class="acard reveal-card">
          <div class="acard-head"><div class="acard-title">📢 Demands, Bidding &amp; Chama</div><span class="acard-tag">B2B Trade</span></div>
          <div class="astats">
            <div class="astat"><div class="k">Open Demands</div><div class="v">\${d.openDemands || 0} <span class="sub">/ \${d.totalDemands || 0}</span></div></div>
            <div class="astat"><div class="k">Total Bids</div><div class="v">\${d.totalBids || 0}</div></div>
            <div class="astat"><div class="k">Chama Pools</div><div class="v">\${ch.activePools || 0}</div></div>
            <div class="astat"><div class="k">Pool Raised</div><div class="v">\${fmtKes(ch.totalRaisedKes)}</div></div>
          </div>
          <div class="sub" style="margin-top:10px;">Chama Members: <strong>\${ch.totalMembers || 0}</strong> • Target: <strong>\${fmtKes(ch.totalTargetKes)}</strong></div>
        </div>

        <div class="acard reveal-card">
          <div class="acard-head"><div class="acard-title">🚛 Logistics, Weather &amp; Agronomy</div><span class="acard-tag">Field Ops</span></div>
          <div class="astats">
            <div class="astat"><div class="k">Drivers Online</div><div class="v">\${log.driversOnline || 0}</div></div>
            <div class="astat"><div class="k">Weather Regions</div><div class="v">\${w.regionsCount || 0}</div></div>
            <div class="astat"><div class="k">Commodities</div><div class="v">\${com.count || 0}</div></div>
            <div class="astat"><div class="k">Crop Benchmarks</div><div class="v">\${agr.benchmarksCount || 0}</div></div>
          </div>
          <div class="sub" style="margin-top:10px;">Feed: <strong>\${w.source || 'Kilimo AI'}</strong> • Updated: <strong>\${com.lastUpdatedEAT || 'Live'}</strong></div>
        </div>

        <div class="acard reveal-card">
          <div class="acard-head"><div class="acard-title">💳 FinTech, M-Pesa &amp; Security</div><span class="acard-tag">\${(fin.mpesaMode || 'Daraja').toUpperCase()}</span></div>
          <div class="astats">\${ratesHtml}</div>
          <div class="sec-chips">\${secChips || '<span class="sub">Auditing headers...</span>'}</div>
          <div class="sub" style="margin-top:8px;">SSL Issuer: <strong>\${ssl.issuer || 'TLS'}</strong> • Expires in <strong>\${ssl.daysRemaining ?? '--'}d</strong></div>
        </div>
      \`;
    }

    function applyState(data) {
      latestSnapshot = data;
      const pill = document.getElementById('statusPill');
      pill.textContent = data.maintenanceMode ? 'MAINTENANCE' : data.overallStatus;
      pill.className = 'pill ' + (data.maintenanceMode ? 'WARNING' : data.overallStatus);

      document.getElementById('maintBtn').textContent = data.maintenanceMode ? '🛠 Maintenance: ON' : '🛠 Maintenance: OFF';
      document.getElementById('maintBtn').className = data.maintenanceMode ? 'btn btn-warn' : 'btn btn-ghost';
      document.getElementById('pulseDot').style.background = data.overallStatus === 'OPERATIONAL' ? '#10b981' : (data.overallStatus === 'DOWN' ? '#ef4444' : '#f59e0b');
      document.getElementById('lastChecked').textContent = 'Last scan: ' + (data.lastCheckedAt ? new Date(data.lastCheckedAt).toLocaleString() : 'Pending...');
      document.getElementById('resolvedIp').textContent = data.resolvedIp || 'DNS...';
      document.getElementById('dnsBadge').textContent = 'DNS: ' + (data.dnsLatencyMs || 0) + 'ms';

      const results = data.latestResults || [];
      const healthyCount = results.filter(r => r.healthy).length;
      const healthPct = results.length ? Math.round((healthyCount / results.length) * 100) : 100;
      const ringEl = document.getElementById('healthRing');
      ringEl.style.setProperty('--p', healthPct + '%');
      document.getElementById('ringPct').textContent = results.length ? (healthPct + '%') : '--%';

      document.getElementById('uptime').textContent = data.uptimePercent + '%';
      document.getElementById('apdex').textContent = (data.history && data.history.length > 1) ? data.apdexScore : '--';
      document.getElementById('slaBudget').textContent = (data.history && data.history.length > 1) ? (data.errorBudgetRemainingPercent + '%') : '--%';
      document.getElementById('percentiles').textContent = (data.p50LatencyMs > 0) ? (data.p50LatencyMs + ' / ' + data.p95LatencyMs + 'ms') : '--';
      document.getElementById('secGrade').textContent = data.securityAudit?.grade || '--';
      document.getElementById('mttrVal').textContent = (data.mttrMinutes || 0) + 'm';
      document.getElementById('sslDays').textContent = data.sslInfo?.daysRemaining ? data.sslInfo.daysRemaining + 'd' : 'OK';

      const barSamples = [...(data.history || [])].slice(0, 60).reverse();
      document.getElementById('uptimeBar').innerHTML = barSamples.map(b => {
        const col = b.overallStatus === 'OPERATIONAL' ? '#10b981' : (b.overallStatus === 'DOWN' ? '#ef4444' : '#f59e0b');
        return '<div class="ubar-seg" style="background:' + col + '" title="' + new Date(b.timestamp).toLocaleTimeString() + ' • ' + b.overallStatus + ' (' + b.avgLatencyMs + 'ms)"></div>';
      }).join('');

      document.getElementById('passSummary').textContent = healthyCount + ' / ' + results.length + ' Healthy';

      document.getElementById('checksGrid').innerHTML = results.map(r => {
        const badgeClass = !r.healthy ? 'badge-err' : (r.warning ? 'badge-warn' : 'badge-ok');
        const badgeText = !r.healthy ? '● ERROR' : (r.warning ? '● SLOW/WARN' : '● HEALTHY');
        const pct = Math.min(100, Math.max(8, Math.round((r.latencyMs / 4000) * 100)));
        const barColor = !r.healthy ? '#ef4444' : (r.warning ? '#f59e0b' : '#10b981');
        const delBtn = r.isCustom ? '<button class="del-btn" onclick="removeCustomCheck(\\'' + r.id + '\\')" title="Remove">✕</button>' : '';
        return \`
          <div class="card reveal-card">
            <div class="card-top">
              <div><div class="cat">\${r.category}</div><h3>\${r.name}</h3></div>
              <div style="display:flex;align-items:center;gap:4px;"><span class="\${badgeClass}">\${badgeText}</span>\${delBtn}</div>
            </div>
            <div class="detail">\${r.detail} • <strong>\${r.latencyMs}ms</strong></div>
            <div class="bar-bg"><div class="bar-fill" style="width:\${pct}%;background:\${barColor};"></div></div>
          </div>
        \`;
      }).join('');

      document.getElementById('historyBody').innerHTML = (data.history || []).slice(0, 12).map(h => \`
        <tr>
          <td>\${new Date(h.timestamp).toLocaleTimeString()}</td>
          <td><span class="\${h.overallStatus === 'OPERATIONAL' ? 'badge-ok' : 'badge-err'}">\${h.overallStatus}</span></td>
          <td>\${h.passedCount}/\${h.totalCount}</td>
          <td>\${h.avgLatencyMs}ms</td>
        </tr>
      \`).join('');

      renderTicker(data.projectAnalytics?.commodities);
      renderAnalyticsDeck(data);
      renderSparkline(data.history || []);
      renderEvents(data.events || []);
    }

    async function triggerCheck() {
      await fetch('/api/check-now', { method: 'POST' });
      if (latestSnapshot) secondsLeft = Math.round((latestSnapshot.intervalMs || 30000) / 1000);
    }

    fetch('/api/status').then(r => r.json()).then(applyState);
    const es = new EventSource('/api/stream');
    es.onmessage = (evt) => { try { applyState(JSON.parse(evt.data)); } catch {} };

    setInterval(() => {
      const targetSec = Math.round(((latestSnapshot?.intervalMs) || 30000) / 1000);
      secondsLeft = secondsLeft <= 1 ? targetSec : secondsLeft - 1;
      document.getElementById('countdown').textContent = 'Next scan in ' + secondsLeft + 's';
    }, 1000);
  </script>
</body>
</html>`;
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); } catch { resolve({}); }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url, `http://localhost:${PORT}`);

  // ── Helper: parse URL-encoded form body ──────────────────────────────────
  function readFormBody(r) {
    return new Promise(resolve => {
      let raw = '';
      r.on('data', c => raw += c);
      r.on('end', () => {
        const params = {};
        for (const pair of raw.split('&')) {
          const [k, v] = pair.split('=').map(decodeURIComponent);
          if (k) params[k] = v || '';
        }
        resolve(params);
      });
    });
  }

  // ── AUTH: Login POST ─────────────────────────────────────────────────────
  if (reqUrl.pathname === '/api/auth/login' && req.method === 'POST') {
    const form = await readFormBody(req);
    const pw = (form.password || '').trim();
    if (sha256(pw) === authConfig.passwordHash) {
      const token = createSession();
      res.writeHead(302, {
        'Set-Cookie': `noc_session=${token}; HttpOnly; Path=/; Max-Age=${SESSION_TTL_MS / 1000}; SameSite=Strict`,
        'Location': '/'
      });
      res.end();
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderLoginHtml('❌ Incorrect password. Please try again.'));
    }
    return;
  }

  // ── AUTH: Logout ─────────────────────────────────────────────────────────
  if (reqUrl.pathname === '/api/auth/logout' && req.method === 'POST') {
    const token = getSessionToken(req);
    if (token) sessions.delete(token);
    res.writeHead(302, {
      'Set-Cookie': 'noc_session=; HttpOnly; Path=/; Max-Age=0',
      'Location': '/'
    });
    res.end();
    return;
  }

  // ── AUTH: Change password page (GET) ─────────────────────────────────────
  if (reqUrl.pathname === '/auth/change-password' && req.method === 'GET') {
    if (!isAuthenticated(req)) { res.writeHead(302, { Location: '/' }); res.end(); return; }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderChangePasswordHtml());
    return;
  }

  // ── AUTH: Change password (POST) ─────────────────────────────────────────
  if (reqUrl.pathname === '/auth/change-password' && req.method === 'POST') {
    if (!isAuthenticated(req)) { res.writeHead(302, { Location: '/' }); res.end(); return; }
    const form = await readFormBody(req);
    const { currentPassword, newPassword, confirmPassword } = form;
    if (sha256(currentPassword || '') !== authConfig.passwordHash) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderChangePasswordHtml('❌ Current password is incorrect.', true));
      return;
    }
    if (!newPassword || newPassword.length < 4) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderChangePasswordHtml('❌ New password must be at least 4 characters.', true));
      return;
    }
    if (newPassword !== confirmPassword) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderChangePasswordHtml('❌ Passwords do not match.', true));
      return;
    }
    authConfig.passwordHash = sha256(newPassword);
    saveAuthConfig();
    // Invalidate all sessions — everyone must re-login with new password
    sessions.clear();
    appendActivityEvent('INFO', 'Auth', 'Dashboard password changed. All sessions invalidated.');
    res.writeHead(302, {
      'Set-Cookie': 'noc_session=; HttpOnly; Path=/; Max-Age=0',
      'Location': '/'
    });
    res.end();
    return;
  }

  // ── AUTH: Gate — block unauthenticated requests ───────────────────────────
  if (!isAuthenticated(req)) {
    // Allow JSON API calls to return 401 (for programmatic clients)
    if (reqUrl.pathname.startsWith('/api/')) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Unauthorized. Please log in at the dashboard.' }));
      return;
    }
    // Show animated login page for browser requests
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(renderLoginHtml());
    return;
  }

  // ════════════════════════════════════════════════════════════════════════════
  // ALL ROUTES BELOW ARE PROTECTED (authenticated only)
  // ════════════════════════════════════════════════════════════════════════════

  if (reqUrl.pathname === '/api/stream' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });
    res.write(`data: ${JSON.stringify(state)}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  if (reqUrl.pathname === '/api/status' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(state));
    return;
  }

  if (reqUrl.pathname === '/api/export/csv' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="agrishamba-sla-${new Date().toISOString().slice(0, 10)}.csv"`
    });
    res.end(generateCsvReport());
    return;
  }

  if (reqUrl.pathname === '/api/check-now' && req.method === 'POST') {
    await runHealthCycle('MANUAL');
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, state }));
    return;
  }

  if (reqUrl.pathname === '/api/maintenance' && req.method === 'POST') {
    state.maintenanceMode = !state.maintenanceMode;
    appendActivityEvent('INFO', 'Maintenance', `Maintenance mode ${state.maintenanceMode ? 'ENABLED' : 'DISABLED'}`);
    broadcastState();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, maintenanceMode: state.maintenanceMode }));
    return;
  }

  if (reqUrl.pathname === '/api/settings' && req.method === 'POST') {
    const body = await readJsonBody(req);
    if (typeof body.intervalMs === 'number' && body.intervalMs >= 5000) {
      intervalMs = body.intervalMs;
      state.intervalMs = intervalMs;
      resetPollTimer();
    }
    if (typeof body.slowThresholdMs === 'number' && body.slowThresholdMs >= 500) {
      slowThresholdMs = body.slowThresholdMs;
      state.slowThresholdMs = slowThresholdMs;
    }
    appendActivityEvent('INFO', 'Settings', `Updated scan interval to ${intervalMs / 1000}s, slow threshold ${slowThresholdMs}ms`);
    broadcastState();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, intervalMs, slowThresholdMs }));
    return;
  }

  if (reqUrl.pathname === '/api/custom-checks' && req.method === 'POST') {
    const body = await readJsonBody(req);
    if (body.name && body.url) {
      customChecks.push({ id: `custom_${Date.now()}`, category: 'Custom', name: String(body.name).slice(0, 50), url: String(body.url) });
      saveCustomChecks();
      appendActivityEvent('INFO', 'Custom Watch', `Added custom monitor: ${body.name}`);
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, customChecks }));
    return;
  }

  if (reqUrl.pathname === '/api/custom-checks' && req.method === 'DELETE') {
    const id = reqUrl.searchParams.get('id');
    customChecks = customChecks.filter((c) => c.id !== id);
    saveCustomChecks();
    appendActivityEvent('INFO', 'Custom Watch', `Removed custom monitor ${id}`);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, customChecks }));
    return;
  }

  if (reqUrl.pathname === '/api/alerts/config' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(alertConfig));
    return;
  }

  if (reqUrl.pathname === '/api/alerts/config' && req.method === 'POST') {
    const body = await readJsonBody(req);
    alertConfig = { ...alertConfig, ...body };
    saveAlertConfig();
    appendActivityEvent('INFO', 'Phone Alerts', 'Updated phone alert configuration');
    broadcastState();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, alertConfig }));
    return;
  }

  if (reqUrl.pathname === '/api/alerts/test' && req.method === 'POST') {
    const deliveries = await dispatchPhoneAlerts({
      title: 'AgriShamba Test Alert',
      message: `Live test from AgriShamba SRE Monitor.\nStatus: ${state.overallStatus} (${state.uptimePercent}% uptime).`,
      priority: 'high',
      tags: 'bell'
    });
    broadcastState();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, deliveries }));
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(renderDashboardHtml());
});

server.listen(PORT, () => {
  console.log(`AgriShamba SRE NOC Monitor running at http://localhost:${PORT}`);
  console.log(`Watching target: ${TARGET_BASE} every ${intervalMs / 1000}s`);
  runHealthCycle('STARTUP');
  resetPollTimer();
});
