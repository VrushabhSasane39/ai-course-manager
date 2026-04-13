window.App = window.App || {};

/**
 * AI Provider Module
 * Supports: Anthropic Claude, Azure OpenAI, OpenAI
 * Provider is selected in Settings and stored in localStorage.
 */
(function () {

  /* ── Helpers ─────────────────────────── */
  function getSettings() {
    return App.Storage.getSettings();
  }

  function getProvider() {
    return getSettings().aiProvider || 'anthropic';
  }

  function isConfigured() {
    const s = getSettings();
    const p = getProvider();
    if (p === 'anthropic') return !!(s.claudeApiKey && s.claudeApiKey.trim());
    if (p === 'openai')    return !!(s.openaiApiKey && s.openaiApiKey.trim());
    if (p === 'azure')     return !!(s.azureEndpoint && s.azureDeployment && s.azureApiKey);
    return false;
  }

  /* ── Prompt Builder (shared by all providers) ── */
  function buildPrompt(goal, weeklyHours, courses) {
    const courseList = courses.map((c, i) =>
      `${i + 1}. [ID:${c.id}] "${c.title}" | Category: ${(c.category || []).join(', ') || 'General'} | Difficulty: ${c.difficulty || 'Beginner'} | ~${c.durationHours || 0}h | Status: ${c.status || 'not_started'}`
    ).join('\n');

    return `My learning goal: ${goal}

Weekly hours I can study: ${weeklyHours}

My course library (${courses.length} courses):
${courseList}

Create a weekly learning plan using ONLY the courses from my library above.
- Order courses logically (prerequisites first, foundational before advanced).
- Skip courses already marked "completed" unless a brief review is valuable.
- Group courses into weekly blocks based on my available hours.
- Each week should have a clear milestone and 1-2 practical study tips.

Return ONLY valid JSON matching this exact schema (no markdown, no explanation):
{
  "title": "string",
  "rationale": "string (2-3 sentences explaining your approach)",
  "weeks": [
    {
      "weekNumber": 1,
      "label": "Week 1: <theme>",
      "courseIds": ["exact-id-from-library"],
      "milestone": "string",
      "studyTips": "string"
    }
  ]
}

Use the exact IDs shown in brackets [ID:...] — do NOT use position numbers.`;
  }

  const SYSTEM_MSG = 'You are a learning plan generator. Respond ONLY with valid JSON. No markdown fences, no extra text.';

  /* ── Parse JSON from AI response text ── */
  function parseJsonResponse(text) {
    text = (text || '').trim();
    // Strip markdown code fences if present
    if (text.startsWith('```')) {
      text = text.replace(/^```(?:json)?\n?/, '').replace(/```\s*$/, '').trim();
    }
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error('AI returned an unexpected format. Try regenerating.');
    }
    if (!parsed.weeks || !Array.isArray(parsed.weeks)) {
      throw new Error('AI response is missing the weeks list. Try regenerating.');
    }
    return parsed;
  }

  /* ── Handle HTTP errors uniformly ──────── */
  async function handleHttpError(response) {
    let msg;
    try {
      const err = await response.json();
      msg = (err.error && (err.error.message || err.error.code)) || ('API error ' + response.status);
    } catch {
      msg = 'API error ' + response.status;
    }
    if (response.status === 401 || response.status === 403) msg = 'Invalid or unauthorized API key. Check your key in Settings.';
    if (response.status === 404) msg = 'Endpoint not found (404). Check your Azure endpoint / deployment name.';
    if (response.status === 429) msg = 'Rate limited. Wait a moment and try again.';
    throw new Error(msg);
  }

  /* ══════════════════════════════════════
     PROVIDER: ANTHROPIC CLAUDE
     ══════════════════════════════════════ */
  async function callAnthropic(userPrompt) {
    const s = getSettings();
    const key = (s.claudeApiKey || '').trim();
    if (!key) throw new Error('Anthropic API key not set. Open Settings → AI Provider → Anthropic.');

    const model = s.claudeModel || 'claude-3-5-haiku-20241022';

    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model,
        max_tokens: 3000,
        system: SYSTEM_MSG,
        messages: [{ role: 'user', content: userPrompt }]
      })
    });

    if (!res.ok) await handleHttpError(res);
    const data = await res.json();
    return parseJsonResponse(data.content && data.content[0] && data.content[0].text);
  }

  /* ══════════════════════════════════════
     PROVIDER: AZURE OPENAI
     ══════════════════════════════════════ */
  async function callAzure(userPrompt) {
    const s = getSettings();
    const endpoint   = (s.azureEndpoint   || '').trim().replace(/\/$/, '');
    const deployment = (s.azureDeployment || '').trim();
    const key        = (s.azureApiKey     || '').trim();
    const apiVersion = (s.azureApiVersion || '2025-01-01-preview').trim();

    if (!endpoint) throw new Error('Azure endpoint URL not set. Open Settings.');
    if (!key)      throw new Error('Azure API key not set. Open Settings.');

    /*
     * Smart URL construction:
     * Users may paste EITHER:
     *   (A) Base endpoint only:
     *       https://my-resource.cognitiveservices.azure.com
     *   (B) Full Azure Target URI (from Azure Portal → Endpoint):
     *       https://my-resource.cognitiveservices.azure.com/openai/deployments/my-deploy
     *
     * In case (B) the deployment name is already embedded in the URL,
     * so we must NOT append it again — we just add /chat/completions.
     */
    let url;
    if (endpoint.includes('/openai/deployments/')) {
      // Case B — full Target URI pasted — strip any trailing path after deployment name
      const base = endpoint.replace(/\/(chat\/completions|completions).*$/, '').replace(/\/$/, '');
      url = `${base}/chat/completions?api-version=${apiVersion}`;
    } else {
      // Case A — base endpoint only — deployment name is required separately
      if (!deployment) throw new Error('Azure deployment name not set. Open Settings.');
      url = `${endpoint}/openai/deployments/${deployment}/chat/completions?api-version=${apiVersion}`;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'api-key': key,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: SYSTEM_MSG },
          { role: 'user',   content: userPrompt }
        ],
        max_tokens: 3000,
        temperature: 0.3
      })
    });

    if (!res.ok) await handleHttpError(res);
    const data = await res.json();
    const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    return parseJsonResponse(text);
  }

  /* ══════════════════════════════════════
     PROVIDER: OPENAI
     ══════════════════════════════════════ */
  async function callOpenAI(userPrompt) {
    const s = getSettings();
    const key   = (s.openaiApiKey || '').trim();
    const model = (s.openaiModel  || 'gpt-4o').trim();

    if (!key) throw new Error('OpenAI API key not set. Open Settings → AI Provider → OpenAI.');

    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + key,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_MSG },
          { role: 'user',   content: userPrompt }
        ],
        max_tokens: 3000,
        temperature: 0.3
      })
    });

    if (!res.ok) await handleHttpError(res);
    const data = await res.json();
    const text = data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    return parseJsonResponse(text);
  }

  /* ── Main Entry Point ────────────────── */
  async function generatePlan({ goal, weeklyHours, courses }) {
    if (!courses || courses.length === 0) throw new Error('No courses in your library. Add courses first.');

    const provider = getProvider();
    const prompt   = buildPrompt(goal, weeklyHours, courses);

    if (provider === 'anthropic') return callAnthropic(prompt);
    if (provider === 'azure')     return callAzure(prompt);
    if (provider === 'openai')    return callOpenAI(prompt);

    throw new Error('Unknown AI provider. Open Settings and select a provider.');
  }

  /* ── Provider metadata (used by Settings UI) ── */
  const PROVIDERS = [
    {
      id:    'anthropic',
      label: 'Anthropic Claude',
      models: ['claude-3-5-haiku-20241022', 'claude-3-5-sonnet-20241022', 'claude-3-opus-20240229']
    },
    {
      id:    'azure',
      label: 'Azure OpenAI'
    },
    {
      id:    'openai',
      label: 'OpenAI',
      models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo']
    }
  ];

  window.App.Claude = {
    getProvider, isConfigured, generatePlan, PROVIDERS
  };
})();
