window.App = window.App || {};

(function () {

  /* ── Init ────────────────────────────── */
  function init() {
    document.getElementById('btn-manual-plan').onclick = openManualModal;
    document.getElementById('btn-ai-plan').onclick     = openAIModal;
    document.getElementById('btn-delete-plan').onclick = deletePlan;
    render();
  }

  function renderIfExists() {
    const plan = App.Storage.getPlan();
    if (plan) render();
  }

  /* ── Render ──────────────────────────── */
  function render() {
    const plan    = App.Storage.getPlan();
    const view    = document.getElementById('plan-view');
    const empty   = document.getElementById('plan-empty');
    const actions = document.getElementById('plan-header-actions');

    if (!plan) {
      view.classList.add('hidden');
      empty.classList.remove('hidden');
      actions.style.display = 'flex';
      return;
    }

    empty.classList.add('hidden');
    view.classList.remove('hidden');
    actions.style.display = 'flex';
    renderMeta(plan);
    renderWeeks(plan);
  }

  function renderMeta(plan) {
    const courses   = App.Storage.getCourses();
    const allIds    = [...new Set((plan.weeks || []).flatMap(w => w.courseIds || []))];
    const doneCount = allIds.filter(id => {
      const c = courses.find(x => x.id === id);
      return c && c.status === 'completed';
    }).length;
    const pct = allIds.length ? Math.round((doneCount / allIds.length) * 100) : 0;
    const totalHours = allIds.reduce((s, id) => {
      const c = courses.find(x => x.id === id);
      return s + (c ? (parseFloat(c.durationHours) || 0) : 0);
    }, 0);

    document.getElementById('plan-meta').innerHTML = `
      <div class="plan-meta__info">
        <div class="plan-meta__title">${App.UI.escapeHtml(plan.title || 'Learning Plan')}</div>
        ${plan.goal ? `<div class="plan-meta__goal">Goal: ${App.UI.escapeHtml(plan.goal)}</div>` : ''}
        <div class="plan-meta__stats">
          <span class="plan-meta__stat">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/>
              <line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            ${(plan.weeks || []).length} weeks
          </span>
          <span class="plan-meta__stat">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/>
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
            </svg>
            ${allIds.length} courses
          </span>
          <span class="plan-meta__stat">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
            ${App.UI.formatHours(totalHours)}
          </span>
          ${plan.weeklyHours ? `<span class="plan-meta__stat">~${plan.weeklyHours}h/week</span>` : ''}
        </div>
      </div>
      <div class="plan-meta__progress">
        <div class="plan-meta__progress-label">
          <span>Overall Progress</span>
          <span>${pct}%</span>
        </div>
        ${App.UI.renderProgressBar(pct, pct >= 80 ? 'success' : '')}
        <div style="font-size:0.775rem;color:var(--color-text-muted);margin-top:0.35rem">${doneCount} of ${allIds.length} courses completed</div>
      </div>`;
  }

  function renderWeeks(plan) {
    const courses = App.Storage.getCourses();
    const container = document.getElementById('plan-weeks');

    if (plan.rationale) {
      container.innerHTML = `
        <div class="plan-rationale">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
          </svg>
          <span>${App.UI.escapeHtml(plan.rationale)}</span>
        </div>`;
    } else {
      container.innerHTML = '';
    }

    const weeksHtml = (plan.weeks || []).map(week => renderWeekCard(week, courses)).join('');
    container.innerHTML += weeksHtml;

    // Wire complete toggles
    container.querySelectorAll('.week-course-check').forEach(btn => {
      btn.onclick = function () {
        const id        = this.dataset.id;
        const course    = App.Storage.getCourse(id);
        if (!course) return;
        const newStatus = course.status === 'completed' ? 'in_progress' : 'completed';
        App.Storage.updateCourseStatus(id, newStatus);
        render();
        App.Dashboard.render();
        App.Courses.render && App.Courses.render();
      };
    });
  }

  function renderWeekCard(week, courses) {
    const weekCourses = (week.courseIds || [])
      .map(id => courses.find(c => c.id === id))
      .filter(Boolean);

    const allDone = weekCourses.length > 0 && weekCourses.every(c => c.status === 'completed');

    const courseItems = weekCourses.map(c => {
      const done   = c.status === 'completed';
      const titleEl = c.url
        ? `<a href="${App.UI.escapeHtml(c.url)}" target="_blank" rel="noopener" class="week-course-item__title${done ? ' is-done' : ''}">${App.UI.escapeHtml(c.title)}</a>`
        : `<span class="week-course-item__title${done ? ' is-done' : ''}">${App.UI.escapeHtml(c.title)}</span>`;

      return `
        <div class="week-course-item">
          <div class="week-course-item__check${done ? ' is-done' : ''} week-course-check" data-id="${c.id}" title="${done ? 'Mark incomplete' : 'Mark complete'}"></div>
          <div class="week-course-item__info">
            ${titleEl}
            <div class="week-course-item__meta">
              ${App.UI.difficultyBadge(c.difficulty || 'Beginner')}
              &nbsp;${App.UI.formatHours(c.durationHours)}
            </div>
          </div>
        </div>`;
    }).join('');

    return `
      <div class="week-card${allDone ? ' is-complete' : ''}">
        <div class="week-card__inner">
          <div class="week-card__header">
            <div>
              <div class="week-card__label">${App.UI.escapeHtml(week.label || 'Week ' + week.weekNumber)}</div>
              ${week.milestone ? `<div class="week-card__milestone">🎯 ${App.UI.escapeHtml(week.milestone)}</div>` : ''}
            </div>
            ${allDone ? `<span class="badge badge--completed">Complete</span>` : ''}
          </div>
          <div class="week-card__courses">
            ${courseItems || '<p style="font-size:0.8rem;color:var(--color-text-muted)">No courses assigned.</p>'}
          </div>
          ${week.studyTips ? `
            <div class="week-card__tips">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <span class="week-card__tips-text">${App.UI.escapeHtml(week.studyTips)}</span>
            </div>` : ''}
        </div>
      </div>`;
  }

  /* ── Delete Plan ─────────────────────── */
  async function deletePlan() {
    const ok = await App.UI.showConfirm('Delete the current learning plan? Your courses will not be affected.');
    if (!ok) return;
    App.Storage.deletePlan();
    App.UI.showToast('Learning plan deleted.', 'info');
    render();
    App.Dashboard.render();
  }

  /* ══════════════════════════════════════
     MANUAL PLAN MODAL (2-step)
     ══════════════════════════════════════ */
  function openManualModal() {
    const courses = App.Storage.getCourses();
    if (courses.length === 0) {
      App.UI.showToast('Add some courses first before creating a plan.', 'error');
      return;
    }
    showManualStep1(courses);
  }

  function showManualStep1(courses) {
    const items = courses.map(c => `
      <div class="checkbox-item" data-id="${c.id}">
        <input type="checkbox" id="chk-${c.id}" value="${c.id}" />
        <div class="checkbox-item__info">
          <div class="checkbox-item__title">${App.UI.escapeHtml(c.title)}</div>
          <div class="checkbox-item__meta">${c.difficulty || 'Beginner'} &bull; ${App.UI.formatHours(c.durationHours)}</div>
        </div>
        ${App.UI.difficultyBadge(c.difficulty || 'Beginner')}
      </div>`
    ).join('');

    App.UI.openModal(`
      <div class="modal__header">
        <h2>Manual Learning Plan</h2>
        <p>Step 1 of 2 — Select courses to include</p>
      </div>
      <div class="modal__body">
        <div class="step-indicator">
          <div class="step-dot is-active">1</div>
          <div class="step-line"></div>
          <div class="step-dot">2</div>
        </div>
        <div class="form-group">
          <label>Choose courses</label>
          <div class="checkbox-list" id="course-checklist">${items}</div>
        </div>
        <div class="form-group">
          <label for="man-title">Plan Title</label>
          <input class="input" id="man-title" type="text" placeholder="e.g. My AI Learning Path" value="My Learning Plan"/>
        </div>
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" id="man-cancel">Cancel</button>
        <button class="btn btn--primary" id="man-next">Next →</button>
      </div>
    `);

    // Toggle checkbox-item highlight
    document.querySelectorAll('.checkbox-item').forEach(item => {
      const cb = item.querySelector('input[type="checkbox"]');
      item.onclick = (e) => {
        if (e.target !== cb) cb.checked = !cb.checked;
        item.classList.toggle('is-checked', cb.checked);
      };
    });

    document.getElementById('man-cancel').onclick = App.UI.closeModal;
    document.getElementById('man-next').onclick = () => {
      const selected = [...document.querySelectorAll('#course-checklist input:checked')].map(cb => cb.value);
      const title    = document.getElementById('man-title').value.trim() || 'My Learning Plan';
      if (selected.length === 0) { App.UI.showToast('Select at least one course.', 'error'); return; }
      showManualStep2(selected, title, courses);
    };
  }

  function showManualStep2(selectedIds, title, allCourses) {
    const selected = selectedIds.map(id => allCourses.find(c => c.id === id)).filter(Boolean);

    const items = selected.map(c => `
      <div class="week-assign-item">
        <span class="week-assign-item__title">${App.UI.escapeHtml(c.title)}</span>
        <label style="font-size:0.75rem;color:var(--color-text-muted);white-space:nowrap">Week</label>
        <input class="week-assign-item__input" type="number" min="1" max="52" value="1" data-id="${c.id}" />
      </div>`
    ).join('');

    App.UI.openModal(`
      <div class="modal__header">
        <h2>Manual Learning Plan</h2>
        <p>Step 2 of 2 — Assign courses to weeks</p>
      </div>
      <div class="modal__body">
        <div class="step-indicator">
          <div class="step-dot is-done">✓</div>
          <div class="step-line"></div>
          <div class="step-dot is-active">2</div>
        </div>
        <div class="form-group">
          <label>Assign each course to a week number</label>
          <div style="display:flex;flex-direction:column;gap:0.5rem;max-height:320px;overflow-y:auto">
            ${items}
          </div>
        </div>
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" id="man-back">← Back</button>
        <button class="btn btn--primary" id="man-save">Create Plan</button>
      </div>
    `);

    document.getElementById('man-back').onclick = () => showManualStep1(allCourses);
    document.getElementById('man-save').onclick = () => {
      const assignments = {};
      document.querySelectorAll('.week-assign-item__input').forEach(inp => {
        const week = parseInt(inp.value) || 1;
        const id   = inp.dataset.id;
        if (!assignments[week]) assignments[week] = [];
        assignments[week].push(id);
      });

      const weeks = Object.keys(assignments)
        .map(Number).sort((a, b) => a - b)
        .map(wn => ({
          weekNumber: wn,
          label: `Week ${wn}`,
          courseIds: assignments[wn],
          milestone: '',
          studyTips: ''
        }));

      const plan = {
        title,
        goal: '',
        weeklyHours: null,
        mode: 'manual',
        rationale: '',
        weeks
      };

      App.Storage.savePlan(plan);
      App.UI.closeModal();
      App.UI.showToast('Learning plan created!', 'success');
      render();
      App.Dashboard.render();
    };
  }

  /* ══════════════════════════════════════
     AI PLAN MODAL
     ══════════════════════════════════════ */
  function openAIModal() {
    const courses = App.Storage.getCourses();
    if (courses.length === 0) {
      App.UI.showToast('Add some courses first before generating a plan.', 'error');
      return;
    }

    if (!App.Claude.isConfigured()) {
      openSettingsForApiKey(() => openAIModal());
      return;
    }

    showAIForm(courses);
  }

  function openSettingsForApiKey(callback) {
    App.UI.openModal(`
      <div class="modal__header">
        <h2>AI Provider Not Configured</h2>
        <p>Configure your AI provider in Settings to generate learning plans.</p>
      </div>
      <div class="modal__body">
        <p style="font-size:0.9rem;color:var(--color-text)">
          You need to set up an AI provider (Anthropic, Azure OpenAI, or OpenAI) before generating a plan.
        </p>
        <div style="background:var(--color-primary-light);border-radius:var(--radius-md);padding:0.875rem 1rem;font-size:0.85rem;color:var(--color-primary);margin-top:0.25rem">
          Go to <strong>Settings → AI Provider</strong> to choose your provider and add your API key.
        </div>
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" id="key-cancel">Cancel</button>
        <button class="btn btn--primary" id="key-go-settings">Open Settings</button>
      </div>
    `);
    document.getElementById('key-cancel').onclick = App.UI.closeModal;
    document.getElementById('key-go-settings').onclick = () => {
      App.UI.closeModal();
      // Trigger the settings button in the sidebar
      document.getElementById('btn-settings').click();
    };
  }

  function showAIForm(courses) {
    App.UI.openModal(`
      <div class="modal__header">
        <h2>Generate Learning Plan with AI</h2>
        <p>Claude will create a personalized weekly plan from your ${courses.length} courses.</p>
      </div>
      <div class="modal__body">
        <div class="form-group">
          <label for="ai-goal">Your Learning Goal <span style="color:var(--color-danger)">*</span></label>
          <textarea class="textarea" id="ai-goal" placeholder="e.g. Become proficient in building LLM-powered applications using Python, starting from ML fundamentals." rows="3"></textarea>
          <span class="form-error hidden" id="ai-goal-err">Please describe your goal.</span>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="ai-hours">Weekly Study Hours <span style="color:var(--color-danger)">*</span></label>
            <input class="input" id="ai-hours" type="number" min="1" max="80" placeholder="e.g. 10" />
            <span class="form-error hidden" id="ai-hours-err">Enter 1–80 hours.</span>
          </div>
          <div class="form-group">
            <label for="ai-name">Plan Name (optional)</label>
            <input class="input" id="ai-name" type="text" placeholder="e.g. AI Engineer Path" />
          </div>
        </div>
        <div style="background:var(--color-primary-light);border-radius:var(--radius-md);padding:0.75rem 1rem;font-size:0.8rem;color:var(--color-primary)">
          <strong>${courses.length} courses</strong> from your library will be used.
          Courses already completed may be skipped.
        </div>
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" id="ai-cancel">Cancel</button>
        <button class="btn btn--primary" id="ai-generate">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
          </svg>
          Generate Plan
        </button>
      </div>
    `);

    document.getElementById('ai-cancel').onclick = App.UI.closeModal;
    document.getElementById('ai-generate').onclick = handleAIGenerate;
  }

  async function handleAIGenerate() {
    const goal  = (document.getElementById('ai-goal').value || '').trim();
    const hours = parseFloat(document.getElementById('ai-hours').value);
    const name  = (document.getElementById('ai-name').value || '').trim();

    let valid = true;
    if (!goal) { document.getElementById('ai-goal-err').classList.remove('hidden'); valid = false; }
    else document.getElementById('ai-goal-err').classList.add('hidden');
    if (!hours || hours < 1 || hours > 80) { document.getElementById('ai-hours-err').classList.remove('hidden'); valid = false; }
    else document.getElementById('ai-hours-err').classList.add('hidden');
    if (!valid) return;

    const btn = document.getElementById('ai-generate');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> Generating…';

    const courses = App.Storage.getCourses();

    try {
      const result = await App.Claude.generatePlan({ goal, weeklyHours: hours, courses });
      App.UI.closeModal();
      showAIPreview(result, goal, hours, name || result.title);
    } catch (err) {
      btn.disabled = false;
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> Retry`;
      App.UI.showToast(err.message || 'Generation failed. Try again.', 'error');
    }
  }

  function showAIPreview(result, goal, weeklyHours, planName) {
    const courses = App.Storage.getCourses();
    const previewWeeks = (result.weeks || []).slice(0, 3).map(w => renderWeekCard(w, courses)).join('');
    const remaining = (result.weeks || []).length - 3;

    App.UI.openModal(`
      <div class="modal__header">
        <h2>Your AI Learning Plan</h2>
        <p>${App.UI.escapeHtml(result.title || planName)}</p>
      </div>
      <div class="modal__body">
        ${result.rationale ? `
          <div class="plan-rationale">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
            </svg>
            <span>${App.UI.escapeHtml(result.rationale)}</span>
          </div>` : ''}
        <div style="font-size:0.8rem;color:var(--color-text-muted);margin-bottom:0.75rem">
          Preview of first ${Math.min(3, (result.weeks||[]).length)} week(s) of ${(result.weeks||[]).length} total:
        </div>
        <div style="max-height:360px;overflow-y:auto;">
          <div class="plan-weeks" style="padding-left:2rem">${previewWeeks}</div>
          ${remaining > 0 ? `<p style="font-size:0.8rem;color:var(--color-text-muted);padding:0.5rem 0.5rem 0">…and ${remaining} more week(s)</p>` : ''}
        </div>
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" id="preview-regen">Regenerate</button>
        <button class="btn btn--primary" id="preview-accept">Accept Plan</button>
      </div>
    `, { wide: true });

    document.getElementById('preview-regen').onclick = () => {
      App.UI.closeModal();
      showAIForm(courses);
    };
    document.getElementById('preview-accept').onclick = () => {
      const plan = {
        title: planName || result.title || 'AI Learning Plan',
        goal,
        weeklyHours,
        mode: 'ai',
        rationale: result.rationale || '',
        weeks: result.weeks
      };
      App.Storage.savePlan(plan);
      App.UI.closeModal();
      App.UI.showToast('AI learning plan created!', 'success');
      render();
      App.Dashboard.render();
    };
  }

  window.App.Plan = {
    init, render, renderIfExists, deletePlan,
    openManualModal, openAIModal
  };
})();
