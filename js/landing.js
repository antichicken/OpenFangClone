/* landing.js — OpenFang Landing Page Interactions */

// ---- Navbar scroll effect ----
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 60);
});

// ---- Animated terminal typing ----
const terminalLines = [
  { type: 'command', text: 'curl -fsSL https://openfang.sh/install | sh' },
  { type: 'output', text: '⚡ Downloading openfang v0.9.2 (32MB)...', delay: 500 },
  { type: 'success', text: '✓ Installed to /usr/local/bin/openfang', delay: 900 },
  { type: 'sep' },
  { type: 'command', text: 'openfang init', delay: 1200 },
  { type: 'success', text: '✓ Config written → ~/.openfang/config.toml', delay: 1600 },
  { type: 'success', text: '✓ SQLite memory store initialized', delay: 1800 },
  { type: 'success', text: '✓ Default Hands™ registered', delay: 2000 },
  { type: 'sep' },
  { type: 'command', text: 'openfang start', delay: 2400 },
  { type: 'success', text: '✓ Agent runtime started (PID 4821)', delay: 2800 },
  { type: 'info',    text: '# Dashboard live at http://localhost:4200', delay: 3000 },
];

async function animateTerminal() {
  const body = document.getElementById('terminal-body');
  if (!body) return;

  for (const line of terminalLines) {
    await delay(line.delay || 300);
    const el = document.createElement('div');

    if (line.type === 'sep') {
      el.style.cssText = 'height:8px;';
    } else if (line.type === 'command') {
      el.className = 'terminal-line';
      el.innerHTML = `<span class="terminal-prompt">$</span><span class="terminal-text">${await typeText(line.text)}</span>`;
    } else if (line.type === 'success') {
      el.className = 'terminal-output terminal-success';
      el.textContent = line.text;
    } else if (line.type === 'info') {
      el.className = 'terminal-output';
      el.style.color = '#67e8f9';
      el.textContent = line.text;
    } else {
      el.className = 'terminal-output';
      el.textContent = line.text;
    }

    body.appendChild(el);
    body.scrollTop = body.scrollHeight;
  }

  // blinking cursor at end
  const cursorLine = document.createElement('div');
  cursorLine.className = 'terminal-line';
  cursorLine.innerHTML = '<span class="terminal-prompt">$</span> <span class="terminal-cursor"></span>';
  body.appendChild(cursorLine);
}

function typeText(text) {
  return Promise.resolve(text); // simplified (instant), full typing handled below
}

function delay(ms) {
  return new Promise(r => setTimeout(r, ms));
}

// ---- Animated stat counters ----
function animateCounters() {
  const stats = document.querySelectorAll('.stat-value[data-target]');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const target = parseInt(el.dataset.target);
        animateCount(el, target);
        observer.unobserve(el);
      }
    });
  }, { threshold: 0.5 });

  stats.forEach(s => observer.observe(s));
}

function animateCount(el, target) {
  const duration = 1200;
  const start = performance.now();
  const update = (now) => {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(eased * target) + (target >= 100 ? '+' : '');
    if (progress < 1) requestAnimationFrame(update);
  };
  requestAnimationFrame(update);
}

// ---- Scroll reveal ----
function initScrollReveal() {
  const cards = document.querySelectorAll('.card');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        entry.target.style.animationDelay = `${i * 60}ms`;
        entry.target.classList.add('slide-in');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  cards.forEach(c => observer.observe(c));
}

// ---- Init ----
document.addEventListener('DOMContentLoaded', () => {
  animateTerminal();
  animateCounters();
  initScrollReveal();

  // hero button ripple
  const heroBtn = document.getElementById('hero-demo-btn');
  if (heroBtn) {
    heroBtn.addEventListener('click', (e) => {
      const ripple = document.createElement('span');
      ripple.style.cssText = `
        position:absolute;width:20px;height:20px;border-radius:50%;
        background:rgba(255,255,255,0.4);transform:scale(0);
        animation:ripple 0.5s ease-out;pointer-events:none;
        left:${e.offsetX - 10}px;top:${e.offsetY - 10}px;
      `;
      heroBtn.style.position = 'relative';
      heroBtn.style.overflow = 'hidden';
      heroBtn.appendChild(ripple);
      setTimeout(() => ripple.remove(), 500);
    });
  }
});

// Ripple keyframe
const style = document.createElement('style');
style.textContent = `@keyframes ripple { to { transform: scale(8); opacity: 0; } }`;
document.head.appendChild(style);
