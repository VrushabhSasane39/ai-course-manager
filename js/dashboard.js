window.App = window.App || {};

(function () {

  function init() {
    render();
  }

  function render() {
    const courses = App.Storage.getCourses();
    const plan    = App.Storage.getPlan();
    const stats   = calcStats(courses, plan);
    renderStatCards(stats);
    renderActivePlanSummary(plan, courses);
    renderRecentCourses(courses);
  }

  /* ── Stats ───────────────────────────── */
  function calcStats(courses, plan) {
    const total       = courses.length;
    const completed   = courses.filter(c => c.status === 'completed').length;
    const inProgress  = courses.filter(c => c.status === 'in_progress').length;
    const totalHours  = courses.reduce((s, c) => s + (parseFloat(c.durationHours) || 0), 0);
    const donePct     = total ? Math.round((completed / total) * 100) : 0;

    let planProgress = null;
    if (plan && plan.weeks) {
      const planCourseIds = [...new Set(plan.weeks.flatMap(w => w.courseIds || []))];
      const planDone = planCourseIds.filter(id => {
        const c = courses.find(x => x.id === id);
        return c && c.status === 'completed';
      }).length;
      planProgress = planCourseIds.length
        ? Math.round((planDone / planCourseIds.length) * 100)
        : 0;
    }

    return { total, completed, inProgress, totalHours, donePct, planProgress };
  }

  function renderStatCards(s) {
    const grid = document.getElementById('stats-grid');
    grid.innerHTML = [
      { label: 'Total Courses',  value: s.total,       sub: s.total === 1 ? '1 course saved' : `${s.total} courses saved`,    variant: 'primary' },
      { label: 'Completed',      value: s.completed,   sub: `${s.donePct}% completion rate`,    variant: 'success' },
      { label: 'In Progress',    value: s.inProgress,  sub: 'courses active',                   variant: 'warning' },
      { label: 'Total Hours',    value: App.UI.formatHours(s.totalHours), sub: 'of content saved', variant: 'info', isStr: true }
    ].map(card => `
      <div class="stat-card stat-card--${card.variant}">
        <div class="stat-card__label">${card.label}</div>
        <div class="stat-card__value">${card.isStr ? card.value : card.value}</div>
        <div class="stat-card__sub">${card.sub}</div>
      </div>`
    ).join('');
  }

  /* ── Active Plan Summary ─────────────── */
  function renderActivePlanSummary(plan, courses) {
    const el = document.getElementById('plan-summary-content');
    if (!plan) {
      el.innerHTML = `
        <div class="plan-summary-empty">
          <p>No learning plan yet.</p>
          <a href="#plan" class="btn btn--primary btn--sm" style="margin-top:0.25rem">Create a Plan</a>
        </div>`;
      return;
    }

    const planCourseIds = [...new Set((plan.weeks || []).flatMap(w => w.courseIds || []))];
    const planDone = planCourseIds.filter(id => {
      const c = courses.find(x => x.id === id);
      return c && c.status === 'completed';
    }).length;
    const pct = planCourseIds.length ? Math.round((planDone / planCourseIds.length) * 100) : 0;
    const progressVariant = pct >= 80 ? 'success' : pct >= 40 ? '' : '';

    el.innerHTML = `
      <div class="plan-progress-info">
        <div class="plan-progress-info__title">${App.UI.escapeHtml(plan.title || 'My Learning Plan')}</div>
        <div class="plan-progress-info__meta">${plan.weeks ? plan.weeks.length : 0} weeks &bull; ${planCourseIds.length} courses</div>
        <div>
          <div class="plan-progress-info__bar-label">
            <span>Progress</span>
            <span><strong>${planDone}</strong> / ${planCourseIds.length} done (${pct}%)</span>
          </div>
          ${App.UI.renderProgressBar(pct, progressVariant)}
        </div>
        <a href="#plan" class="btn btn--secondary btn--sm" style="margin-top:0.25rem;align-self:flex-start">View Plan</a>
      </div>`;
  }

  /* ── Recent Courses ──────────────────── */
  function renderRecentCourses(courses) {
    const el = document.getElementById('recent-courses-content');
    const recent = [...courses]
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
      .slice(0, 5);

    if (recent.length === 0) {
      el.innerHTML = '<p style="font-size:0.875rem;color:var(--color-text-muted)">No courses yet.</p>';
      return;
    }

    el.innerHTML = `<div class="recent-course-list">` +
      recent.map(c => `
        <div class="recent-course-item">
          <span class="recent-course-item__title" title="${App.UI.escapeHtml(c.title)}">${App.UI.escapeHtml(c.title)}</span>
          ${App.UI.statusBadge(c.status)}
        </div>`
      ).join('') +
      `</div>`;
  }

  window.App.Dashboard = { init, render, calcStats };
})();
