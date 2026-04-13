window.App = window.App || {};

(function () {
  const KEY = 'course_app_data';

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return seed();
      return JSON.parse(raw);
    } catch {
      return seed();
    }
  }

  function seed() {
    const data = { courses: [], plan: null, settings: { claudeApiKey: '', theme: 'light' } };
    save(data);
    return data;
  }

  function save(data) {
    localStorage.setItem(KEY, JSON.stringify(data));
  }

  /* ── Courses ─────────────────────────── */
  function getCourses() {
    return load().courses || [];
  }

  function getCourse(id) {
    return getCourses().find(c => c.id === id) || null;
  }

  function saveCourse(course) {
    const data = load();
    const now = new Date().toISOString();
    if (!course.id) {
      course.id = generateId();
      course.createdAt = now;
    }
    course.updatedAt = now;
    const idx = data.courses.findIndex(c => c.id === course.id);
    if (idx === -1) {
      data.courses.unshift(course);
    } else {
      data.courses[idx] = course;
    }
    save(data);
    return course;
  }

  function deleteCourse(id) {
    const data = load();
    data.courses = data.courses.filter(c => c.id !== id);
    // Remove from plan if present
    if (data.plan && data.plan.weeks) {
      data.plan.weeks = data.plan.weeks.map(w => ({
        ...w,
        courseIds: (w.courseIds || []).filter(cid => cid !== id)
      }));
    }
    save(data);
  }

  function updateCourseStatus(id, status) {
    const data = load();
    const course = data.courses.find(c => c.id === id);
    if (course) {
      course.status = status;
      course.updatedAt = new Date().toISOString();
    }
    save(data);
  }

  /* ── Plan ────────────────────────────── */
  function getPlan() {
    return load().plan || null;
  }

  function savePlan(plan) {
    const data = load();
    const now = new Date().toISOString();
    if (!plan.id) plan.id = generateId();
    if (!plan.createdAt) plan.createdAt = now;
    plan.updatedAt = now;
    data.plan = plan;
    save(data);
    return plan;
  }

  function deletePlan() {
    const data = load();
    data.plan = null;
    save(data);
  }

  /* ── Settings ────────────────────────── */
  function getSettings() {
    return load().settings || {};
  }

  function saveSettings(partial) {
    const data = load();
    data.settings = Object.assign({}, data.settings, partial);
    save(data);
  }

  /* ── Utils ───────────────────────────── */
  function generateId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  function exportData() {
    return JSON.stringify(load(), null, 2);
  }

  function importData(json) {
    let parsed;
    try { parsed = JSON.parse(json); } catch { throw new Error('Invalid JSON file.'); }
    if (!Array.isArray(parsed.courses)) throw new Error('Invalid data: missing courses array.');
    save(parsed);
  }

  window.App.Storage = {
    load, save,
    getCourses, getCourse, saveCourse, deleteCourse, updateCourseStatus,
    getPlan, savePlan, deletePlan,
    getSettings, saveSettings,
    generateId, exportData, importData
  };
})();
