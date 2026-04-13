window.App = window.App || {};

(function () {
  /* ── Modal ───────────────────────────── */
  function openModal(htmlContent, options) {
    const overlay = document.getElementById('modal-overlay');
    const modal   = document.getElementById('modal');
    const content = document.getElementById('modal-content');
    content.innerHTML = htmlContent;
    if (options && options.wide) modal.classList.add('modal--wide');
    else modal.classList.remove('modal--wide');
    overlay.classList.remove('hidden');
    // focus first input
    setTimeout(() => {
      const first = content.querySelector('input, textarea, select');
      if (first) first.focus();
    }, 50);
  }

  function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    const content = document.getElementById('modal-content');
    overlay.classList.add('hidden');
    content.innerHTML = '';
  }

  /* ── Toast ───────────────────────────── */
  const TOAST_DURATION = 3500;

  function showToast(message, type) {
    type = type || 'info';
    const container = document.getElementById('toast-container');
    const icons = {
      success: '<svg class="toast__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>',
      error:   '<svg class="toast__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
      info:    '<svg class="toast__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>'
    };
    const toast = document.createElement('div');
    toast.className = 'toast toast--' + type;
    toast.innerHTML = (icons[type] || icons.info) + '<span>' + escapeHtml(message) + '</span>';
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(20px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, TOAST_DURATION);
  }

  /* ── Confirm Dialog ──────────────────── */
  function showConfirm(message, confirmLabel) {
    return new Promise(resolve => {
      confirmLabel = confirmLabel || 'Delete';
      openModal(`
        <div class="modal__header">
          <h2>Confirm Action</h2>
        </div>
        <div class="modal__body">
          <p style="font-size:0.9rem;color:var(--color-text)">${escapeHtml(message)}</p>
        </div>
        <div class="modal__footer">
          <button class="btn btn--secondary" id="confirm-cancel">Cancel</button>
          <button class="btn btn--danger" id="confirm-ok">${escapeHtml(confirmLabel)}</button>
        </div>
      `);
      document.getElementById('confirm-cancel').onclick = () => { closeModal(); resolve(false); };
      document.getElementById('confirm-ok').onclick     = () => { closeModal(); resolve(true); };
    });
  }

  /* ── Badge rendering ─────────────────── */
  function renderBadge(text, variant) {
    return `<span class="badge badge--${variant}">${escapeHtml(text)}</span>`;
  }

  function difficultyBadge(difficulty) {
    const map = { 'Beginner': 'beginner', 'Intermediate': 'intermediate', 'Advanced': 'advanced' };
    return renderBadge(difficulty, map[difficulty] || 'beginner');
  }

  function statusBadge(status) {
    const map = { 'not_started': 'not-started', 'in_progress': 'in-progress', 'completed': 'completed' };
    const labels = { 'not_started': 'Not Started', 'in_progress': 'In Progress', 'completed': 'Completed' };
    return renderBadge(labels[status] || status, map[status] || 'not-started');
  }

  /* ── Progress Bar ────────────────────── */
  function renderProgressBar(pct, variant) {
    pct = Math.max(0, Math.min(100, Math.round(pct)));
    const cls = variant ? ' progress-bar--' + variant : '';
    return `
      <div class="progress-bar${cls}">
        <div class="progress-bar__fill" style="width:${pct}%"></div>
      </div>`;
  }

  /* ── Utilities ───────────────────────── */
  function formatHours(n) {
    n = parseFloat(n) || 0;
    return n === 1 ? '1 hr' : n + ' hrs';
  }

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  window.App.UI = {
    openModal, closeModal,
    showToast, showConfirm,
    renderBadge, difficultyBadge, statusBadge,
    renderProgressBar,
    formatHours, escapeHtml
  };
})();
