/* dashboard.js — OpenFang Agent Dashboard */

// ============================================
// Data
// ============================================
const AGENTS = [
  {
    id: 'agent-1',
    name: 'research-sentinel',
    hand: 'ResearchHand™',
    icon: '🔍',
    iconBg: 'rgba(6,182,212,0.15)',
    status: 'active',
    task: 'Scanning HackerNews, arXiv, Reddit for AI news…',
    schedule: '0 * * * *',
    runtime: '2h 14m',
    tasks: 847,
    llm: 'GPT-4o',
  },
  {
    id: 'agent-2',
    name: 'social-autopilot',
    hand: 'SocialHand™',
    icon: '📢',
    iconBg: 'rgba(124,58,237,0.15)',
    status: 'active',
    task: 'Writing 12 posts for X and LinkedIn…',
    schedule: '0 9 * * 1-5',
    runtime: '45m',
    tasks: 312,
    llm: 'Claude 3.5',
  },
  {
    id: 'agent-3',
    name: 'video-pipeline',
    hand: 'VideoHand™',
    icon: '🎬',
    iconBg: 'rgba(16,185,129,0.15)',
    status: 'idle',
    task: 'Waiting for next run at 16:00…',
    schedule: '0 16 * * *',
    runtime: '—',
    tasks: 88,
    llm: 'Gemini Flash',
  },
  {
    id: 'agent-4',
    name: 'lead-hunter',
    hand: 'LeadHand™',
    icon: '🎯',
    iconBg: 'rgba(245,158,11,0.15)',
    status: 'active',
    task: 'Enriching 240 SaaS founder leads from LinkedIn…',
    schedule: '0 */6 * * *',
    runtime: '1h 03m',
    tasks: 1204,
    llm: 'GPT-4o',
  },
];

const FEED_TEMPLATES = [
  (a) => `Fetched 12 new articles from arXiv`,
  (a) => `Generated summary report — 1,840 tokens`,
  (a) => `Stored 47 new vector embeddings`,
  (a) => `Posted thread to X: "Top AI Papers This Week"`,
  (a) => `Scraped 340 LinkedIn profiles`,
  (a) => `Sent Telegram digest to #intel-channel`,
  (a) => `Ran fact-check on 8 claims — 7 verified`,
  (a) => `Exported PDF report (24 pages)`,
  (a) => `Detected trend spike: "agent OS" +340%`,
  (a) => `Updated knowledge graph: +23 nodes, +61 edges`,
  (a) => `Qualified 18 new leads — score > 80`,
  (a) => `Auto-edited video: /clip_042.mp4 → 2:14 final cut`,
  (a) => `Scheduled 6 LinkedIn posts for next week`,
  (a) => `Memory pruned: removed 120 stale embeddings`,
  (a) => `LLM call succeeded in 1.2s (GPT-4o)`,
];

const SCHEDULES = [
  { hand: '🔍 ResearchHand™', next: 'in 46 minutes', status: 'active' },
  { hand: '📢 SocialHand™',   next: 'Tomorrow, 9:00', status: 'idle' },
  { hand: '🎬 VideoHand™',    next: 'Today, 16:00', status: 'idle' },
  { hand: '🎯 LeadHand™',     next: 'in 3h 17m', status: 'active' },
];

// ============================================
// State
// ============================================
let feedPaused = false;
let feedInterval = null;
let selectedHand = { name: 'VideoHand™', icon: '🎬' };
let nodeCount = 3201;
let edgeCount = 7844;

// ============================================
// Live Clock
// ============================================
function updateClock() {
  const el = document.getElementById('live-time');
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
setInterval(updateClock, 1000);
updateClock();

// ============================================
// Render Agent List
// ============================================
function renderAgents() {
  const container = document.getElementById('agent-list');
  if (!container) return;

  container.innerHTML = '';
  AGENTS.forEach((agent, idx) => {
    const el = document.createElement('div');
    el.className = 'card agent-card';
    el.style.animationDelay = `${idx * 80}ms`;
    el.innerHTML = `
      <div class="agent-icon" style="background:${agent.iconBg};">${agent.icon}</div>
      <div class="agent-info">
        <div class="agent-name">${agent.name}</div>
        <div class="agent-task">${agent.task}</div>
        <div class="agent-meta">
          <span class="status-dot ${agent.status}"></span>
          <span>${agent.hand}</span>
          <span>·</span>
          <span>⏱ ${agent.runtime}</span>
          <span>·</span>
          <span>✅ ${agent.tasks.toLocaleString()} tasks</span>
        </div>
      </div>
      <div class="agent-actions">
        <span class="badge badge-${agent.status === 'active' ? 'green' : 'amber'}">${agent.status}</span>
        <button class="btn btn-ghost btn-sm" style="padding:6px 12px;" onclick="toggleAgent('${agent.id}')">
          ${agent.status === 'active' ? '⏸' : '▶'}
        </button>
      </div>
    `;
    container.appendChild(el);
  });
}

function toggleAgent(id) {
  const agent = AGENTS.find(a => a.id === id);
  if (!agent) return;
  agent.status = agent.status === 'active' ? 'idle' : 'active';
  if (agent.status === 'active') {
    agent.runtime = '0m';
  }
  renderAgents();
  updateMetrics();
}

function updateMetrics() {
  const activeCount = AGENTS.filter(a => a.status === 'active').length;
  const el = document.getElementById('metric-agents');
  if (el) el.textContent = activeCount;
  const badge = document.getElementById('agent-count-badge');
  if (badge) badge.textContent = AGENTS.length;
}

// ============================================
// Activity Feed
// ============================================
function renderInitialFeed() {
  const feed = document.getElementById('activity-feed');
  if (!feed) return;
  for (let i = 0; i < 12; i++) {
    const item = makeFeedItem(true);
    feed.appendChild(item);
  }
}

function makeFeedItem(initial = false) {
  const agent = AGENTS[Math.floor(Math.random() * AGENTS.length)];
  const action = FEED_TEMPLATES[Math.floor(Math.random() * FEED_TEMPLATES.length)](agent);
  const now = new Date();
  const timeStr = initial
    ? `-${Math.floor(Math.random() * 59)}m`
    : now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const el = document.createElement('div');
  el.className = 'feed-item';
  el.innerHTML = `
    <span class="feed-time">${timeStr}</span>
    <span class="feed-agent">${agent.name}</span>
    <span class="feed-action">${action}</span>
  `;
  return el;
}

function addFeedItem() {
  if (feedPaused) return;
  const feed = document.getElementById('activity-feed');
  if (!feed) return;

  const item = makeFeedItem(false);
  item.style.opacity = '0';
  item.style.transform = 'translateX(-10px)';
  feed.insertBefore(item, feed.firstChild);

  requestAnimationFrame(() => {
    item.style.transition = 'opacity 0.4s, transform 0.4s';
    item.style.opacity = '1';
    item.style.transform = 'none';
  });

  // Remove old items beyond 40
  while (feed.children.length > 40) {
    feed.removeChild(feed.lastChild);
  }

  // update graph counts
  nodeCount += Math.floor(Math.random() * 3);
  edgeCount += Math.floor(Math.random() * 7);
  const nc = document.getElementById('node-count');
  const ec = document.getElementById('edge-count');
  if (nc) nc.textContent = nodeCount.toLocaleString() + ' nodes';
  if (ec) ec.textContent = edgeCount.toLocaleString() + ' edges';
}

function toggleFeed() {
  feedPaused = !feedPaused;
  const btn = document.getElementById('feed-pause');
  if (btn) btn.textContent = feedPaused ? '▶ Resume' : '⏸ Pause';
}

// ============================================
// Knowledge Graph Canvas
// ============================================
let graphNodes = [];
let graphEdges = [];
let animFrame;

function initKnowledgeGraph() {
  const canvas = document.getElementById('kg-canvas');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  canvas.width = canvas.offsetWidth;
  canvas.height = canvas.offsetHeight;

  // Create nodes
  const nodeCount = 28;
  const colors = ['#7c3aed', '#06b6d4', '#10b981', '#a855f7', '#22d3ee'];
  for (let i = 0; i < nodeCount; i++) {
    graphNodes.push({
      x: Math.random() * (canvas.width - 40) + 20,
      y: Math.random() * (canvas.height - 40) + 20,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      r: Math.random() * 4 + 2,
      color: colors[Math.floor(Math.random() * colors.length)],
      pulse: Math.random() * Math.PI * 2,
    });
  }

  // Create edges
  for (let i = 0; i < 40; i++) {
    const a = Math.floor(Math.random() * nodeCount);
    const b = Math.floor(Math.random() * nodeCount);
    if (a !== b) graphEdges.push([a, b]);
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw edges
    graphEdges.forEach(([a, b]) => {
      const na = graphNodes[a], nb = graphNodes[b];
      if (!na || !nb) return;
      const dist = Math.hypot(na.x - nb.x, na.y - nb.y);
      if (dist > 150) return;
      const alpha = Math.max(0, 1 - dist / 150) * 0.4;
      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.lineTo(nb.x, nb.y);
      ctx.strokeStyle = `rgba(124,58,237,${alpha})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // Draw nodes
    graphNodes.forEach(node => {
      node.pulse += 0.04;
      const pulseFactor = 1 + Math.sin(node.pulse) * 0.2;
      const r = node.r * pulseFactor;

      // Glow
      const grd = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, r * 4);
      grd.addColorStop(0, node.color + '80');
      grd.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.arc(node.x, node.y, r * 4, 0, Math.PI * 2);
      ctx.fillStyle = grd;
      ctx.fill();

      // Core dot
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      ctx.fillStyle = node.color;
      ctx.fill();

      // Move
      node.x += node.vx;
      node.y += node.vy;
      if (node.x < 10 || node.x > canvas.width - 10)  node.vx *= -1;
      if (node.y < 10 || node.y > canvas.height - 10) node.vy *= -1;
    });

    animFrame = requestAnimationFrame(draw);
  }

  draw();

  // Add a new node occasionally
  setInterval(() => {
    if (graphNodes.length < 50) {
      const colors2 = ['#7c3aed','#06b6d4','#10b981','#a855f7','#22d3ee'];
      graphNodes.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        vx: (Math.random() - 0.5) * 0.4,
        vy: (Math.random() - 0.5) * 0.4,
        r: Math.random() * 4 + 2,
        color: colors2[Math.floor(Math.random() * colors2.length)],
        pulse: 0,
      });
      const last = graphNodes.length - 1;
      const conn = Math.floor(Math.random() * (graphNodes.length - 1));
      graphEdges.push([last, conn]);
    }
  }, 3000);

  // Resize handler
  window.addEventListener('resize', () => {
    canvas.width = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  });
}

// ============================================
// Resource Usage live updates
// ============================================
function updateResources() {
  const cpuTarget = 15 + Math.random() * 40;
  const memTarget = 60 + Math.random() * 20;

  animateBar('cpu-bar', 'cpu-val', cpuTarget, '%');
  animateBar('mem-bar', 'mem-val', memTarget, '%');
}

function animateBar(barId, valId, target, suffix) {
  const bar = document.getElementById(barId);
  const val = document.getElementById(valId);
  if (!bar || !val) return;
  bar.style.width = target.toFixed(0) + '%';
  val.textContent = target.toFixed(0) + suffix;
}

// ============================================
// Schedules
// ============================================
function renderSchedules() {
  const container = document.getElementById('schedule-list');
  if (!container) return;
  container.innerHTML = '';
  SCHEDULES.forEach(s => {
    const el = document.createElement('div');
    el.style.cssText = 'display:flex;align-items:center;gap:12px;padding:10px;border-radius:10px;background:var(--bg-card);border:1px solid var(--border-subtle);';
    el.innerHTML = `
      <span style="width:36px;text-align:center;font-size:1rem;">${s.hand.split(' ')[0]}</span>
      <div style="flex:1;">
        <div style="font-size:0.8rem;font-weight:600;">${s.hand.slice(2)}</div>
        <div style="font-size:0.72rem;color:var(--text-muted);">${s.next}</div>
      </div>
      <span class="status-dot ${s.status}"></span>
    `;
    container.appendChild(el);
  });
}

// ============================================
// Modal
// ============================================
function openModal() {
  document.getElementById('modal-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

function handleOverlayClick(e) {
  if (e.target === document.getElementById('modal-overlay')) closeModal();
}

function selectHand(el, name, icon) {
  document.querySelectorAll('.hand-option').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
  selectedHand = { name, icon };
  // auto-fill agent name
  const nameInput = document.getElementById('agent-name-input');
  if (nameInput && !nameInput.value) {
    nameInput.value = name.toLowerCase().replace('™', '').replace(' ', '-') + '-agent';
  }
}

function deployHand() {
  const nameInput = document.getElementById('agent-name-input');
  const agentName = nameInput.value.trim() || `${selectedHand.name.toLowerCase().replace('™','')}-${Date.now()}`;
  const schedule = document.getElementById('agent-schedule').value;
  const llm = document.getElementById('agent-llm').value;

  const newAgent = {
    id: 'agent-' + Date.now(),
    name: agentName,
    hand: selectedHand.name,
    icon: selectedHand.icon,
    iconBg: 'rgba(124,58,237,0.15)',
    status: 'active',
    task: `Starting up ${selectedHand.name}…`,
    schedule,
    runtime: '0m',
    tasks: 0,
    llm,
  };

  AGENTS.unshift(newAgent);
  renderAgents();
  updateMetrics();
  closeModal();
  nameInput.value = '';

  // Update agent count badge
  document.getElementById('agent-count-badge').textContent = AGENTS.length;

  // Show toast
  showToast(`🚀 ${agentName} deployed successfully!`);
}

// ============================================
// Toast Notification
// ============================================
function showToast(message) {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position:fixed;bottom:24px;right:24px;z-index:9999;
    background:rgba(16,185,129,0.15);
    border:1px solid rgba(16,185,129,0.4);
    color:#34d399;
    padding:12px 20px;
    border-radius:12px;
    font-size:0.85rem;
    font-weight:600;
    backdrop-filter:blur(16px);
    box-shadow:0 8px 32px rgba(0,0,0,0.4);
    opacity:0;
    transform:translateY(10px);
    transition:opacity 0.3s, transform 0.3s;
  `;
  toast.textContent = message;
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.style.opacity = '1';
    toast.style.transform = 'none';
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(10px)';
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  });
}

// ============================================
// Hand chip toggle
// ============================================
function toggleHand(el) {
  el.classList.toggle('active');
}

// ============================================
// Sidebar navigation toggle
// ============================================
document.querySelectorAll('.sidebar-nav a').forEach(link => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    document.querySelectorAll('.sidebar-nav a').forEach(l => l.classList.remove('active'));
    link.classList.add('active');
  });
});

// ============================================
// Tasks counter (live increment)
// ============================================
function incrementTasks() {
  const el = document.getElementById('metric-tasks');
  if (!el) return;
  let val = parseInt(el.textContent.replace(',', ''));
  val += Math.floor(Math.random() * 3);
  el.textContent = val.toLocaleString();
}

// ============================================
// Memory vector counter
// ============================================
function incrementMemory() {
  const el = document.getElementById('metric-memory');
  if (!el) return;
  let val = parseFloat(el.textContent) * 1000;
  val += Math.floor(Math.random() * 20);
  el.textContent = (val / 1000).toFixed(1) + 'K';
}

// ============================================
// Init
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  renderAgents();
  renderInitialFeed();
  renderSchedules();
  initKnowledgeGraph();

  // Live feed every 2.5s
  feedInterval = setInterval(addFeedItem, 2500);

  // Resource updates every 5s
  setInterval(updateResources, 5000);

  // Task counter every 3s
  setInterval(incrementTasks, 3000);

  // Memory counter every 4s
  setInterval(incrementMemory, 4000);
});
