window.App = window.App || {};

(function () {
  const CATEGORIES = [
    'Machine Learning', 'Deep Learning', 'NLP', 'Computer Vision',
    'LLMs', 'Python', 'Data Science', 'MLOps', 'Reinforcement Learning',
    'Statistics', 'Mathematics', 'AI Ethics', 'Other'
  ];

  /* ── Init ────────────────────────────── */
  function init() {
    document.getElementById('btn-add-course').onclick    = openAddModal;
    document.getElementById('course-file-input').onchange = importFromFile;
    document.getElementById('course-search').oninput     = renderDebounced;
    document.getElementById('filter-category').onchange  = render;
    document.getElementById('filter-difficulty').onchange = render;
    document.getElementById('filter-status').onchange    = render;
    document.getElementById('sort-courses').onchange     = render;
    populateCategoryFilter();
    render();
  }

  function populateCategoryFilter() {
    const sel = document.getElementById('filter-category');
    sel.innerHTML = '<option value="">All Categories</option>';
    CATEGORIES.forEach(cat => {
      sel.innerHTML += `<option value="${cat}">${cat}</option>`;
    });
  }

  let renderTimer;
  function renderDebounced() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(render, 200);
  }

  /* ── Render ──────────────────────────── */
  function render() {
    const courses  = App.Storage.getCourses();
    const filters  = getFilterValues();
    const filtered = applyFilters(courses, filters);
    const sorted   = sortCourses(filtered, filters.sort);
    const grid     = document.getElementById('courses-grid');
    const empty    = document.getElementById('courses-empty');
    updateCategoryFilter(courses);

    if (sorted.length === 0) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
    } else {
      empty.classList.add('hidden');
      grid.innerHTML = sorted.map(renderCard).join('');
      // Wire status toggles
      grid.querySelectorAll('.status-toggle__btn').forEach(btn => {
        btn.onclick = function () {
          const id     = this.closest('[data-id]').dataset.id;
          const status = this.dataset.status;
          App.Storage.updateCourseStatus(id, status);
          render();
          App.Dashboard.render();
          App.Plan.renderIfExists();
        };
      });
      grid.querySelectorAll('.btn-edit-course').forEach(btn => {
        btn.onclick = function () { openEditModal(this.dataset.id); };
      });
      grid.querySelectorAll('.btn-delete-course').forEach(btn => {
        btn.onclick = function () { deleteCourse(this.dataset.id); };
      });
    }
  }

  function updateCategoryFilter(courses) {
    const sel  = document.getElementById('filter-category');
    const used = [...new Set(courses.flatMap(c => c.category || []))].sort();
    const cur  = sel.value;
    sel.innerHTML = '<option value="">All Categories</option>';
    used.forEach(cat => {
      sel.innerHTML += `<option value="${App.UI.escapeHtml(cat)}"${cat === cur ? ' selected' : ''}>${App.UI.escapeHtml(cat)}</option>`;
    });
  }

  /* ── Card Template ───────────────────── */
  function renderCard(c) {
    const cats = (c.category || []).map(t => App.UI.renderBadge(t, 'category')).join('');
    const url  = c.url
      ? `<a href="${App.UI.escapeHtml(c.url)}" target="_blank" rel="noopener">${App.UI.escapeHtml(c.title)}</a>`
      : App.UI.escapeHtml(c.title);

    const statusBtns = ['not_started', 'in_progress', 'completed'].map(s => {
      const labels = { not_started: '○ Todo', in_progress: '◑ Doing', completed: '● Done' };
      const active = c.status === s ? ' is-active' : '';
      return `<button class="status-toggle__btn${active}" data-status="${s}">${labels[s]}</button>`;
    }).join('');

    return `
      <div class="course-card" data-id="${c.id}">
        <div class="course-card__top">
          <div class="course-card__badges">
            ${App.UI.difficultyBadge(c.difficulty || 'Beginner')}
            ${cats}
          </div>
          <div class="course-card__title">${url}</div>
          ${c.description ? `<div class="course-card__desc">${App.UI.escapeHtml(c.description)}</div>` : ''}
        </div>
        <div class="course-card__meta">
          <span class="course-card__meta-item">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
            ${App.UI.formatHours(c.durationHours)}
          </span>
          <span class="course-card__meta-item" style="margin-left:auto;font-size:0.7rem;color:var(--color-text-light)">
            ${new Date(c.updatedAt || c.createdAt).toLocaleDateString()}
          </span>
        </div>
        <div class="course-card__actions">
          <div class="status-toggle">${statusBtns}</div>
          <div class="course-card__edit-btns">
            <button class="btn btn--ghost btn--sm btn-edit-course" data-id="${c.id}" title="Edit">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
            </button>
            <button class="btn btn--ghost btn--sm btn-delete-course" data-id="${c.id}" title="Delete"
              style="color:var(--color-danger)">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px">
                <polyline points="3 6 5 6 21 6"/>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                <path d="M10 11v6"/><path d="M14 11v6"/>
                <path d="M9 6V4h6v2"/>
              </svg>
            </button>
          </div>
        </div>
      </div>`;
  }

  /* ── Filters / Sort ──────────────────── */
  function getFilterValues() {
    return {
      search:     (document.getElementById('course-search').value || '').toLowerCase().trim(),
      category:   document.getElementById('filter-category').value,
      difficulty: document.getElementById('filter-difficulty').value,
      status:     document.getElementById('filter-status').value,
      sort:       document.getElementById('sort-courses').value
    };
  }

  function applyFilters(courses, f) {
    return courses.filter(c => {
      if (f.search && !(
        c.title.toLowerCase().includes(f.search) ||
        (c.description || '').toLowerCase().includes(f.search) ||
        (c.category || []).some(t => t.toLowerCase().includes(f.search))
      )) return false;
      if (f.category   && !(c.category || []).includes(f.category))  return false;
      if (f.difficulty && c.difficulty !== f.difficulty)              return false;
      if (f.status     && c.status !== f.status)                     return false;
      return true;
    });
  }

  function sortCourses(courses, key) {
    const arr = [...courses];
    if (key === 'oldest')   arr.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    if (key === 'title')    arr.sort((a, b) => a.title.localeCompare(b.title));
    if (key === 'duration') arr.sort((a, b) => (b.durationHours || 0) - (a.durationHours || 0));
    // default: newest first (already stored newest-first)
    return arr;
  }

  /* ── Tag input helper ────────────────── */
  function buildTagInput(containerId, initialTags) {
    const wrapper = document.getElementById(containerId);
    if (!wrapper) return;
    let tags = initialTags ? [...initialTags] : [];

    function renderTags() {
      wrapper.querySelectorAll('.tag-item').forEach(el => el.remove());
      const inp = wrapper.querySelector('.tag-input');
      tags.forEach(tag => {
        const el = document.createElement('span');
        el.className = 'tag-item';
        el.innerHTML = `${App.UI.escapeHtml(tag)}<button type="button" data-tag="${App.UI.escapeHtml(tag)}">&times;</button>`;
        el.querySelector('button').onclick = () => { tags = tags.filter(t => t !== tag); renderTags(); };
        wrapper.insertBefore(el, inp);
      });
      inp.dataset.tags = JSON.stringify(tags);
    }

    const inp = wrapper.querySelector('.tag-input');
    inp.onkeydown = function (e) {
      if ((e.key === 'Enter' || e.key === ',') && this.value.trim()) {
        e.preventDefault();
        const val = this.value.trim().replace(/,/g, '');
        if (val && !tags.includes(val)) { tags.push(val); renderTags(); }
        this.value = '';
      }
      if (e.key === 'Backspace' && !this.value && tags.length) {
        tags.pop(); renderTags();
      }
    };
    wrapper.onclick = () => inp.focus();
    renderTags();
    return () => tags;
  }

  /* ── Add / Edit Modal ────────────────── */
  function openAddModal()    { openFormModal(null); }
  function openEditModal(id) { openFormModal(App.Storage.getCourse(id)); }

  function openFormModal(course) {
    const isEdit = !!course;
    const c = course || {
      title: '', description: '', url: '', category: [],
      difficulty: 'Beginner', durationHours: '', status: 'not_started'
    };

    const diffOptions = ['Beginner', 'Intermediate', 'Advanced'].map(d =>
      `<div class="radio-option">
        <input type="radio" name="difficulty" id="diff-${d}" value="${d}"${c.difficulty === d ? ' checked' : ''}>
        <label for="diff-${d}">${d}</label>
      </div>`
    ).join('');

    const statusOptions = [
      { v: 'not_started', l: 'Not Started' },
      { v: 'in_progress', l: 'In Progress' },
      { v: 'completed',   l: 'Completed' }
    ].map(s =>
      `<option value="${s.v}"${c.status === s.v ? ' selected' : ''}>${s.l}</option>`
    ).join('');

    App.UI.openModal(`
      <div class="modal__header">
        <h2>${isEdit ? 'Edit Course' : 'Add New Course'}</h2>
      </div>
      <form id="course-form" class="modal__body" novalidate>
        <div class="form-group">
          <label for="f-title">Course Title <span style="color:var(--color-danger)">*</span></label>
          <input class="input" id="f-title" type="text" placeholder="e.g. Fast.ai Practical Deep Learning"
            value="${App.UI.escapeHtml(c.title)}" required />
          <span class="form-error hidden" id="f-title-err">Title is required.</span>
        </div>
        <div class="form-group">
          <label for="f-desc">Description</label>
          <textarea class="textarea" id="f-desc" placeholder="What will you learn?">${App.UI.escapeHtml(c.description || '')}</textarea>
        </div>
        <div class="form-group">
          <label for="f-url">URL / Resource Link</label>
          <input class="input" id="f-url" type="url" placeholder="https://..." value="${App.UI.escapeHtml(c.url || '')}" />
        </div>
        <div class="form-group">
          <label>Categories / Tags</label>
          <div class="hint">Press Enter or comma to add a tag</div>
          <div class="tag-input-wrapper" id="tag-input-wrapper">
            <input class="tag-input" placeholder="e.g. ML, Python..." autocomplete="off" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Difficulty</label>
            <div class="radio-group">${diffOptions}</div>
          </div>
          <div class="form-group">
            <label for="f-hours">Duration (hours)</label>
            <input class="input" id="f-hours" type="number" min="0.5" step="0.5"
              placeholder="e.g. 10" value="${App.UI.escapeHtml(String(c.durationHours || ''))}"/>
          </div>
        </div>
        <div class="form-group">
          <label for="f-status">Status</label>
          <select class="select" id="f-status">${statusOptions}</select>
        </div>
      </form>
      <div class="modal__footer">
        <button class="btn btn--secondary" id="form-cancel">Cancel</button>
        <button class="btn btn--primary" id="form-submit">${isEdit ? 'Save Changes' : 'Add Course'}</button>
      </div>
    `);

    const getTags = buildTagInput('tag-input-wrapper', c.category || []);

    document.getElementById('form-cancel').onclick = App.UI.closeModal;
    document.getElementById('form-submit').onclick = () => handleFormSubmit(course ? course.id : null, getTags);
    document.getElementById('course-form').onsubmit = e => { e.preventDefault(); handleFormSubmit(course ? course.id : null, getTags); };
  }

  function handleFormSubmit(existingId, getTags) {
    const title  = document.getElementById('f-title').value.trim();
    const titleErr = document.getElementById('f-title-err');
    if (!title) { titleErr.classList.remove('hidden'); document.getElementById('f-title').focus(); return; }
    titleErr.classList.add('hidden');

    const hours = parseFloat(document.getElementById('f-hours').value) || 0;
    const diff  = document.querySelector('input[name="difficulty"]:checked');

    const course = {
      id:           existingId || null,
      title,
      description:  document.getElementById('f-desc').value.trim(),
      url:          document.getElementById('f-url').value.trim(),
      category:     getTags(),
      difficulty:   diff ? diff.value : 'Beginner',
      durationHours: hours,
      status:       document.getElementById('f-status').value
    };

    App.Storage.saveCourse(course);
    App.UI.closeModal();
    App.UI.showToast(existingId ? 'Course updated.' : 'Course added!', 'success');
    render();
    App.Dashboard.render();
    populateCategoryFilter();
  }

  /* ── Delete ──────────────────────────── */
  async function deleteCourse(id) {
    const course = App.Storage.getCourse(id);
    if (!course) return;
    const ok = await App.UI.showConfirm(`Delete "${course.title}"? This cannot be undone.`);
    if (!ok) return;
    App.Storage.deleteCourse(id);
    App.UI.showToast('Course deleted.', 'info');
    render();
    App.Dashboard.render();
  }

  /* ══════════════════════════════════════
     IMPORT FROM FILE
     ══════════════════════════════════════ */

  /**
   * Triggered when user selects a file via the hidden input.
   */
  function importFromFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = ''; // reset so same file can be re-selected

    const reader = new FileReader();
    reader.onload = function (ev) {
      const courses = parseMarkdownTable(ev.target.result);
      if (courses.length === 0) {
        App.UI.showToast('No courses found in the file. Make sure it contains a markdown table.', 'error');
      } else {
        showImportPreview(courses, file.name);
      }
    };
    reader.onerror = function () {
      App.UI.showToast('Could not read the file. Try again.', 'error');
    };
    reader.readAsText(file);
  }

  /**
   * Parses a markdown table from text.
   * Supports flexible column order and names (case-insensitive).
   * Returns an array of course objects ready for App.Storage.saveCourse().
   */
  function parseMarkdownTable(text) {
    const lines = text.split(/\r?\n/);

    // Find the header line (first line that starts and ends with |)
    let headerIdx = -1;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i].trim();
      if (l.startsWith('|') && l.endsWith('|') && l.includes('|', 1)) {
        headerIdx = i;
        break;
      }
    }
    if (headerIdx === -1) return [];

    // Parse column headers
    const headerCells = splitRow(lines[headerIdx]);
    const colMap = {}; // colIndex → field name

    headerCells.forEach((cell, idx) => {
      const h = cell.toLowerCase().trim();
      if (/^#$|^no\.?$|^s\.?\s*no\.?$|^sr\.?$/.test(h)) { colMap[idx] = 'skip'; return; }
      if (/title|name|course/.test(h))                    { colMap[idx] = 'title'; return; }
      if (/categor|tag/.test(h))                          { colMap[idx] = 'category'; return; }
      if (/difficult|level/.test(h))                      { colMap[idx] = 'difficulty'; return; }
      if (/duration|hour|time/.test(h))                   { colMap[idx] = 'durationHours'; return; }
      if (/url|link|resource|website/.test(h))            { colMap[idx] = 'url'; return; }
      if (/status|progress/.test(h))                      { colMap[idx] = 'status'; return; }
      if (/desc|about/.test(h))                           { colMap[idx] = 'description'; return; }
    });

    if (!Object.values(colMap).includes('title')) return []; // no title column = can't parse

    const courses = [];
    const DIFF_MAP = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };
    const STATUS_MAP = { not_started: 'not_started', 'not started': 'not_started', todo: 'not_started', in_progress: 'in_progress', 'in progress': 'in_progress', doing: 'in_progress', completed: 'completed', done: 'completed', complete: 'completed' };

    for (let i = headerIdx + 1; i < lines.length; i++) {
      const l = lines[i].trim();
      if (!l.startsWith('|')) continue;          // not a table row
      if (/^\|[\s\-:|]+\|$/.test(l)) continue;  // separator row (|---|)

      const cells = splitRow(l);
      const course = { title: '', description: '', url: '', category: [], difficulty: 'Beginner', durationHours: 0, status: 'not_started' };
      let hasTitle = false;

      cells.forEach((cell, idx) => {
        const field = colMap[idx];
        if (!field || field === 'skip') return;
        const val = cell.trim();

        if (field === 'title') {
          // Strip markdown links: [text](url) → text
          const linkMatch = val.match(/\[([^\]]+)\]\([^)]+\)/);
          course.title = (linkMatch ? linkMatch[1] : val).trim();
          if (course.title) hasTitle = true;
        }
        if (field === 'description') course.description = val;
        if (field === 'url') {
          // Extract URL from markdown link if needed
          const linkMatch = val.match(/\[([^\]]+)\]\(([^)]+)\)/);
          course.url = (linkMatch ? linkMatch[2] : val).trim();
        }
        if (field === 'category') {
          course.category = val.split(',').map(t => t.trim()).filter(Boolean);
        }
        if (field === 'difficulty') {
          const key = val.toLowerCase().trim();
          course.difficulty = DIFF_MAP[key] || 'Beginner';
        }
        if (field === 'durationHours') {
          // Strip any text like "hrs", "hours", "h", "hr"
          const num = parseFloat(val.replace(/[^\d.]/g, ''));
          course.durationHours = isNaN(num) ? 0 : num;
        }
        if (field === 'status') {
          const key = val.toLowerCase().trim();
          course.status = STATUS_MAP[key] || 'not_started';
        }
      });

      // Skip rows without a real title (e.g. blank rows, position-number-only rows)
      if (!hasTitle || /^\d+$/.test(course.title)) continue;

      courses.push(course);
    }

    return courses;
  }

  /** Splits a markdown table row into cells, stripping the outer pipes */
  function splitRow(line) {
    return line.replace(/^\||\|$/g, '').split('|');
  }

  /**
   * Shows a preview modal with the parsed courses.
   * User can inspect then confirm the import.
   */
  function showImportPreview(courses, fileName) {
    const rows = courses.map((c, i) => `
      <tr>
        <td style="color:var(--color-text-muted);font-size:0.75rem;padding:0.4rem 0.5rem">${i + 1}</td>
        <td style="padding:0.4rem 0.5rem;font-weight:600;font-size:0.85rem">${App.UI.escapeHtml(c.title)}</td>
        <td style="padding:0.4rem 0.5rem">${App.UI.difficultyBadge(c.difficulty)}</td>
        <td style="padding:0.4rem 0.5rem;font-size:0.8rem;color:var(--color-text-muted)">${(c.category || []).join(', ') || '—'}</td>
        <td style="padding:0.4rem 0.5rem;font-size:0.8rem;color:var(--color-text-muted)">${c.durationHours ? App.UI.formatHours(c.durationHours) : '—'}</td>
      </tr>`
    ).join('');

    App.UI.openModal(`
      <div class="modal__header">
        <h2>Import Preview</h2>
        <p>Found <strong>${courses.length} course${courses.length !== 1 ? 's' : ''}</strong> in <em>${App.UI.escapeHtml(fileName)}</em></p>
      </div>
      <div class="modal__body" style="padding-top:0.75rem">
        <div style="overflow-x:auto;max-height:360px;overflow-y:auto;border:1px solid var(--color-border);border-radius:var(--radius-md)">
          <table style="width:100%;border-collapse:collapse">
            <thead style="position:sticky;top:0;background:var(--color-surface-2)">
              <tr>
                <th style="padding:0.5rem;text-align:left;font-size:0.75rem;color:var(--color-text-muted);border-bottom:1px solid var(--color-border)">#</th>
                <th style="padding:0.5rem;text-align:left;font-size:0.75rem;color:var(--color-text-muted);border-bottom:1px solid var(--color-border)">Title</th>
                <th style="padding:0.5rem;text-align:left;font-size:0.75rem;color:var(--color-text-muted);border-bottom:1px solid var(--color-border)">Difficulty</th>
                <th style="padding:0.5rem;text-align:left;font-size:0.75rem;color:var(--color-text-muted);border-bottom:1px solid var(--color-border)">Categories</th>
                <th style="padding:0.5rem;text-align:left;font-size:0.75rem;color:var(--color-text-muted);border-bottom:1px solid var(--color-border)">Duration</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <p style="font-size:0.8rem;color:var(--color-text-muted);margin-top:0.75rem">
          All courses will be added with status <strong>Not Started</strong>. You can edit them individually after import.
        </p>
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" id="import-cancel">Cancel</button>
        <button class="btn btn--primary" id="import-confirm">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="17 8 12 3 7 8"/>
            <line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
          Import ${courses.length} Course${courses.length !== 1 ? 's' : ''}
        </button>
      </div>
    `, { wide: true });

    document.getElementById('import-cancel').onclick = App.UI.closeModal;
    document.getElementById('import-confirm').onclick = () => {
      courses.forEach(c => App.Storage.saveCourse(c));
      App.UI.closeModal();
      App.UI.showToast(`${courses.length} course${courses.length !== 1 ? 's' : ''} imported successfully!`, 'success');
      render();
      App.Dashboard.render();
      populateCategoryFilter();
    };
  }

  window.App.Courses = {
    init, render, openAddModal, openEditModal, deleteCourse,
    CATEGORIES
  };
})();
