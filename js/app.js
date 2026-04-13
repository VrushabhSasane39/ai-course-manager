window.App = window.App || {};

(function () {

  const PAGES = ['dashboard', 'courses', 'plan'];

  /* ── Router ──────────────────────────── */
  function navigate(page) {
    if (!PAGES.includes(page)) page = 'dashboard';

    // Show/hide pages
    PAGES.forEach(p => {
      const el = document.getElementById('page-' + p);
      if (el) el.classList.toggle('page--active', p === page);
    });

    // Active nav link
    document.querySelectorAll('.nav-link').forEach(link => {
      link.classList.toggle('nav-link--active', link.dataset.page === page);
    });

    // Init page
    if (page === 'dashboard') App.Dashboard.init();
    if (page === 'courses')   App.Courses.init();
    if (page === 'plan')      App.Plan.init();

    // Close sidebar on mobile
    closeSidebar();
  }

  /* ── Sidebar mobile toggle ───────────── */
  function openSidebar() {
    document.getElementById('sidebar').classList.add('is-open');
    document.getElementById('sidebar-overlay').classList.add('is-visible');
  }

  function closeSidebar() {
    document.getElementById('sidebar').classList.remove('is-open');
    const ov = document.getElementById('sidebar-overlay');
    if (ov) ov.classList.remove('is-visible');
  }

  /* ── Settings Modal ──────────────────── */
  function openSettings() {
    const s = App.Storage.getSettings();
    const curProvider = s.aiProvider || 'anthropic';

    /* ── provider field templates ── */
    function anthropicFields() {
      const models = App.Claude.PROVIDERS.find(p => p.id === 'anthropic').models;
      const curModel = s.claudeModel || models[0];
      return `
        <div class="form-group">
          <label for="set-claude-key">API Key</label>
          <div class="api-key-input-wrapper">
            <input class="input" id="set-claude-key" type="password"
              placeholder="sk-ant-..." value="${App.UI.escapeHtml(s.claudeApiKey || '')}" autocomplete="off"/>
            <button class="api-key-toggle key-vis-toggle" type="button" data-target="set-claude-key">
              ${eyeIcon()}
            </button>
          </div>
          <span class="hint">Get yours at <a href="https://console.anthropic.com" target="_blank" style="color:var(--color-primary)">console.anthropic.com</a></span>
        </div>
        <div class="form-group">
          <label for="set-claude-model">Model</label>
          <select class="select" id="set-claude-model">
            ${models.map(m => `<option value="${m}"${m === curModel ? ' selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>`;
    }

    function azureFields() {
      const curVersion = s.azureApiVersion || '2025-01-01-preview';
      const knownVersions = [
        '2025-04-01-preview',
        '2025-03-01-preview',
        '2025-01-01-preview',
        '2024-12-01-preview',
        '2024-10-01-preview',
        '2024-08-01-preview',
        '2024-05-01-preview',
        '2024-02-01'
      ];
      return `
        <!-- Helpful reference box -->
        <div style="background:var(--color-info-light);border:1px solid #bfdbfe;border-radius:var(--radius-md);padding:0.75rem 1rem;font-size:0.8rem;color:#1e40af;margin-bottom:0.25rem">
          <strong>💡 Two ways to fill the Endpoint URL:</strong><br><br>
          <strong>Option A — Base endpoint only</strong> (then fill Deployment Name separately):<br>
          <code style="font-size:0.75rem;background:rgba(0,0,0,0.06);padding:2px 5px;border-radius:3px">https://your-resource.cognitiveservices.azure.com</code><br><br>
          <strong>Option B — Full Target URI</strong> from Azure Portal (Deployment Name field is ignored):<br>
          <code style="font-size:0.75rem;background:rgba(0,0,0,0.06);padding:2px 5px;border-radius:3px">https://your-resource.cognitiveservices.azure.com/openai/deployments/your-deploy</code>
        </div>

        <div class="form-group">
          <label for="set-az-endpoint">Endpoint URL</label>
          <input class="input" id="set-az-endpoint" type="text"
            placeholder="https://YOUR-RESOURCE.cognitiveservices.azure.com  (base or full Target URI)"
            value="${App.UI.escapeHtml(s.azureEndpoint || '')}" autocomplete="off"/>
          <span class="hint">Azure Portal → Your OpenAI resource → <strong>Target URI</strong> or <strong>Endpoint</strong>. Paste the full URI or just the base URL.</span>
        </div>

        <div class="form-group">
          <label for="set-az-deployment">Deployment Name <span style="font-weight:400;color:var(--color-text-muted)">(only needed if Endpoint URL is the base URL)</span></label>
          <input class="input" id="set-az-deployment" type="text"
            placeholder="e.g. Vru-n8n-gpt-4.1-mini  (exact name, case-sensitive)"
            value="${App.UI.escapeHtml(s.azureDeployment || '')}" autocomplete="off"/>
          <span class="hint">The <strong>deployment name</strong> from Azure OpenAI Studio — case-sensitive. Not needed if you pasted the full Target URI above.</span>
        </div>

        <div class="form-group">
          <label for="set-az-key">API Key</label>
          <div class="api-key-input-wrapper">
            <input class="input" id="set-az-key" type="password"
              placeholder="Azure API key..."
              value="${App.UI.escapeHtml(s.azureApiKey || '')}" autocomplete="off"/>
            <button class="api-key-toggle key-vis-toggle" type="button" data-target="set-az-key">
              ${eyeIcon()}
            </button>
          </div>
          <span class="hint">Azure Portal → Your OpenAI resource → Keys and Endpoint → KEY 1 or KEY 2</span>
        </div>

        <div class="form-group">
          <label for="set-az-version">API Version <span style="color:var(--color-danger)">*</span></label>
          <input class="input" id="set-az-version" type="text"
            list="az-version-list"
            placeholder="e.g. 2025-01-01-preview"
            value="${App.UI.escapeHtml(curVersion)}" autocomplete="off"/>
          <datalist id="az-version-list">
            ${knownVersions.map(v => `<option value="${v}">`).join('')}
          </datalist>
          <span class="hint">
            <strong>For gpt-4.1 / gpt-4o models (2025):</strong> use <code style="background:var(--color-bg);padding:1px 4px;border-radius:3px">2025-01-01-preview</code> or newer.
            Type any version or pick from the suggestions.
          </span>
        </div>`;
    }

    function openaiFields() {
      const models = App.Claude.PROVIDERS.find(p => p.id === 'openai').models;
      const curModel = s.openaiModel || models[0];
      return `
        <div class="form-group">
          <label for="set-oai-key">API Key</label>
          <div class="api-key-input-wrapper">
            <input class="input" id="set-oai-key" type="password"
              placeholder="sk-..." value="${App.UI.escapeHtml(s.openaiApiKey || '')}" autocomplete="off"/>
            <button class="api-key-toggle key-vis-toggle" type="button" data-target="set-oai-key">
              ${eyeIcon()}
            </button>
          </div>
          <span class="hint">Get yours at <a href="https://platform.openai.com/api-keys" target="_blank" style="color:var(--color-primary)">platform.openai.com</a></span>
        </div>
        <div class="form-group">
          <label for="set-oai-model">Model</label>
          <select class="select" id="set-oai-model">
            ${models.map(m => `<option value="${m}"${m === curModel ? ' selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>`;
    }

    function eyeIcon() {
      return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
        <circle cx="12" cy="12" r="3"/>
      </svg>`;
    }

    function providerFieldsHtml(p) {
      if (p === 'anthropic') return anthropicFields();
      if (p === 'azure')     return azureFields();
      if (p === 'openai')    return openaiFields();
      return '';
    }

    const providerOptions = App.Claude.PROVIDERS.map(p =>
      `<option value="${p.id}"${p.id === curProvider ? ' selected' : ''}>${p.label}</option>`
    ).join('');

    App.UI.openModal(`
      <div class="modal__header">
        <h2>Settings</h2>
      </div>
      <div class="modal__body settings-section">

        <!-- AI PROVIDER -->
        <div>
          <div class="settings-section__title">AI Provider</div>
          <div class="form-group" style="margin-top:0.75rem">
            <label for="set-provider">Provider</label>
            <select class="select" id="set-provider">${providerOptions}</select>
            <span class="hint">Choose which AI service generates your learning plans.</span>
          </div>
          <div id="provider-fields" style="display:flex;flex-direction:column;gap:1rem;margin-top:0.75rem">
            ${providerFieldsHtml(curProvider)}
          </div>
        </div>

        <!-- DATA MANAGEMENT -->
        <div>
          <div class="settings-section__title">Data Management</div>
          <div style="display:flex;gap:0.75rem;margin-top:0.75rem;flex-wrap:wrap">
            <button class="btn btn--secondary btn--sm" id="btn-export">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Export Data
            </button>
            <label class="btn btn--secondary btn--sm" style="cursor:pointer">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
              </svg>
              Import Data
              <input type="file" id="btn-import" accept=".json" style="display:none" />
            </label>
          </div>
        </div>

        <!-- DANGER ZONE -->
        <div class="danger-zone">
          <div class="settings-section__title" style="color:var(--color-danger);border-color:var(--color-danger-light)">Danger Zone</div>
          <p style="margin-top:0.75rem">This will permanently delete all your courses and plans.</p>
          <button class="btn btn--danger btn--sm" id="btn-clear-all">Clear All Data</button>
        </div>
      </div>
      <div class="modal__footer">
        <button class="btn btn--secondary" id="set-cancel">Cancel</button>
        <button class="btn btn--primary" id="set-save">Save Settings</button>
      </div>
    `, { wide: true });

    /* ── Dynamic provider field swap ── */
    document.getElementById('set-provider').onchange = function () {
      document.getElementById('provider-fields').innerHTML = providerFieldsHtml(this.value);
      wireKeyToggles();
    };

    function wireKeyToggles() {
      document.querySelectorAll('.key-vis-toggle').forEach(btn => {
        btn.onclick = function () {
          const inp = document.getElementById(this.dataset.target);
          if (inp) inp.type = inp.type === 'password' ? 'text' : 'password';
        };
      });
    }
    wireKeyToggles();

    /* ── Export ── */
    document.getElementById('btn-export').onclick = () => {
      const json = App.Storage.exportData();
      const blob = new Blob([json], { type: 'application/json' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = 'course_app_backup_' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      URL.revokeObjectURL(url);
      App.UI.showToast('Data exported!', 'success');
    };

    /* ── Import ── */
    document.getElementById('btn-import').onchange = async function () {
      const file = this.files[0];
      if (!file) return;
      const ok = await App.UI.showConfirm('Import this file? Your current data will be replaced.');
      if (!ok) return;
      const reader = new FileReader();
      reader.onload = e => {
        try {
          App.Storage.importData(e.target.result);
          App.UI.closeModal();
          App.UI.showToast('Data imported successfully!', 'success');
          navigate('dashboard');
        } catch (err) {
          App.UI.showToast(err.message, 'error');
        }
      };
      reader.readAsText(file);
    };

    /* ── Clear all ── */
    document.getElementById('btn-clear-all').onclick = async () => {
      const ok = await App.UI.showConfirm('Delete ALL courses and plans? This cannot be undone.', 'Delete Everything');
      if (!ok) return;
      localStorage.removeItem('course_app_data');
      App.UI.closeModal();
      App.UI.showToast('All data cleared.', 'info');
      navigate('dashboard');
    };

    document.getElementById('set-cancel').onclick = App.UI.closeModal;

    /* ── Save ── */
    document.getElementById('set-save').onclick = () => {
      const provider = document.getElementById('set-provider').value;
      const update   = { aiProvider: provider };

      if (provider === 'anthropic') {
        update.claudeApiKey = (document.getElementById('set-claude-key').value || '').trim();
        update.claudeModel  = document.getElementById('set-claude-model').value;
      }
      if (provider === 'azure') {
        update.azureEndpoint   = (document.getElementById('set-az-endpoint').value   || '').trim().replace(/\/$/, '');
        update.azureDeployment = (document.getElementById('set-az-deployment').value || '').trim();
        update.azureApiKey     = (document.getElementById('set-az-key').value        || '').trim();
        update.azureApiVersion = document.getElementById('set-az-version').value;
      }
      if (provider === 'openai') {
        update.openaiApiKey = (document.getElementById('set-oai-key').value   || '').trim();
        update.openaiModel  = document.getElementById('set-oai-model').value;
      }

      App.Storage.saveSettings(update);
      App.UI.closeModal();
      App.UI.showToast('Settings saved!', 'success');
    };
  }

  /* ── Boot ────────────────────────────── */
  document.addEventListener('DOMContentLoaded', function () {
    // Ensure data initialized
    App.Storage.load();

    // Sidebar overlay element (created dynamically)
    const overlay = document.createElement('div');
    overlay.id = 'sidebar-overlay';
    overlay.className = 'sidebar-overlay';
    document.body.appendChild(overlay);
    overlay.onclick = closeSidebar;

    // Nav links
    document.querySelectorAll('.nav-link').forEach(link => {
      link.onclick = function (e) {
        e.preventDefault();
        const page = this.dataset.page;
        window.location.hash = page;
        navigate(page);
      };
    });

    // Hamburger
    document.getElementById('btn-hamburger').onclick = openSidebar;

    // Modal close
    document.getElementById('modal-close').onclick = App.UI.closeModal;
    document.getElementById('modal-overlay').onclick = function (e) {
      if (e.target === this) App.UI.closeModal();
    };

    // Settings
    document.getElementById('btn-settings').onclick = openSettings;

    // Hash-based routing
    window.addEventListener('hashchange', () => {
      const hash = window.location.hash.replace('#', '') || 'dashboard';
      navigate(hash);
    });

    // Initial page from hash or default
    const initial = window.location.hash.replace('#', '') || 'dashboard';
    navigate(initial);
  });

  window.App.router = { navigate };
})();
