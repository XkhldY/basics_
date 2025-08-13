const apiBase = '';

function qs(selector, scope = document) { return scope.querySelector(selector); }
function qsa(selector, scope = document) { return Array.from(scope.querySelectorAll(selector)); }

function switchTab(tab) {
  qsa('.tab').forEach((el) => el.classList.remove('active'));
  qsa('nav button').forEach((el) => el.classList.remove('active'));
  qs(`#${tab}`).classList.add('active');
  qs(`nav button[data-tab="${tab}"]`).classList.add('active');
}

async function fetchJSON(path, options = {}) {
  const res = await fetch(`${apiBase}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    let errText = await res.text();
    try { const j = JSON.parse(errText); errText = j.error || errText; } catch {}
    throw new Error(errText || `Request failed: ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

function card(actions = []) {
  const div = document.createElement('div');
  div.className = 'card';
  const actionsDiv = document.createElement('div');
  actionsDiv.className = 'actions';
  actions.forEach(({ label, onclick, variant }) => {
    const b = document.createElement('button');
    b.textContent = label;
    if (variant === 'danger') b.style.background = '#fecaca';
    b.onclick = onclick;
    actionsDiv.appendChild(b);
  });
  return { div, actionsDiv };
}

async function loadJobs() {
  const list = qs('#jobs-list');
  list.innerHTML = 'Loading...';
  try {
    const jobs = await fetchJSON('/api/jobs');
    list.innerHTML = '';
    jobs.forEach((j) => {
      const { div, actionsDiv } = card([
        { label: 'Delete', variant: 'danger', onclick: async () => { await fetchJSON(`/api/jobs/${j.id}`, { method: 'DELETE' }); loadJobs(); } },
      ]);
      const h = document.createElement('h3');
      h.textContent = `${j.title} — ${j.company || 'N/A'}`;
      const p1 = document.createElement('p');
      p1.textContent = j.description || '';
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = `#${j.id} • ${j.location || 'Remote'} • ${j.status}`;
      div.append(h, p1, meta, actionsDiv);
      list.appendChild(div);
    });
  } catch (e) {
    list.innerHTML = `Error: ${e.message}`;
  }
}

async function loadCandidates() {
  const list = qs('#candidates-list');
  list.innerHTML = 'Loading...';
  try {
    const candidates = await fetchJSON('/api/candidates');
    list.innerHTML = '';
    candidates.forEach((c) => {
      const { div, actionsDiv } = card([
        { label: 'Delete', variant: 'danger', onclick: async () => { await fetchJSON(`/api/candidates/${c.id}`, { method: 'DELETE' }); loadCandidates(); } },
      ]);
      const h = document.createElement('h3');
      h.textContent = `${c.firstName} ${c.lastName}`;
      const p1 = document.createElement('p');
      p1.textContent = c.email || '';
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = `#${c.id} • ${c.phone || ''} • Skills: ${(c.skills || []).join(', ')}`;
      div.append(h, p1, meta, actionsDiv);
      list.appendChild(div);
    });
  } catch (e) {
    list.innerHTML = `Error: ${e.message}`;
  }
}

async function loadApplications() {
  const list = qs('#applications-list');
  list.innerHTML = 'Loading...';
  try {
    const applications = await fetchJSON('/api/applications');
    list.innerHTML = '';
    applications.forEach((a) => {
      const { div, actionsDiv } = card([
        { label: 'Advance', onclick: async () => { const next = nextStage(a.stage); await fetchJSON(`/api/applications/${a.id}`, { method: 'PUT', body: JSON.stringify({ stage: next }) }); loadApplications(); } },
        { label: 'Delete', variant: 'danger', onclick: async () => { await fetchJSON(`/api/applications/${a.id}`, { method: 'DELETE' }); loadApplications(); } },
      ]);
      const h = document.createElement('h3');
      h.textContent = `Application #${a.id}`;
      const p1 = document.createElement('p');
      p1.textContent = `Candidate ${a.candidateId} → Job ${a.jobId}`;
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = `${a.stage} • ${a.source || ''}`;
      div.append(h, p1, meta, actionsDiv);
      list.appendChild(div);
    });
  } catch (e) {
    list.innerHTML = `Error: ${e.message}`;
  }
}

const stages = ['applied', 'screen', 'interview', 'offer', 'hired'];
function nextStage(current) {
  const idx = stages.indexOf(current);
  return stages[Math.min(idx + 1, stages.length - 1)] || 'applied';
}

async function loadNotes() {
  const list = qs('#notes-list');
  list.innerHTML = 'Loading...';
  try {
    const notes = await fetchJSON('/api/notes');
    list.innerHTML = '';
    notes.forEach((n) => {
      const { div, actionsDiv } = card([
        { label: 'Delete', variant: 'danger', onclick: async () => { await fetchJSON(`/api/notes/${n.id}`, { method: 'DELETE' }); loadNotes(); } },
      ]);
      const h = document.createElement('h3');
      h.textContent = `${n.subjectType} #${n.subjectId}`;
      const p1 = document.createElement('p');
      p1.textContent = n.content;
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = `By ${n.author || 'Unknown'} • ${new Date(n.createdAt).toLocaleString()}`;
      div.append(h, p1, meta, actionsDiv);
      list.appendChild(div);
    });
  } catch (e) {
    list.innerHTML = `Error: ${e.message}`;
  }
}

function formToJson(form) {
  const data = new FormData(form);
  const obj = {};
  data.forEach((v, k) => { obj[k] = v; });
  return obj;
}

function mountForms() {
  qs('#job-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = formToJson(e.target);
    await fetchJSON('/api/jobs', { method: 'POST', body: JSON.stringify(payload) });
    e.target.reset();
    loadJobs();
  });

  qs('#candidate-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = formToJson(e.target);
    await fetchJSON('/api/candidates', { method: 'POST', body: JSON.stringify(payload) });
    e.target.reset();
    loadCandidates();
  });

  qs('#application-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = formToJson(e.target);
    await fetchJSON('/api/applications', { method: 'POST', body: JSON.stringify(payload) });
    e.target.reset();
    loadApplications();
  });

  qs('#note-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = formToJson(e.target);
    await fetchJSON('/api/notes', { method: 'POST', body: JSON.stringify(payload) });
    e.target.reset();
    loadNotes();
  });
}

function mountTabs() {
  qsa('nav button').forEach((b) => {
    b.addEventListener('click', () => {
      switchTab(b.dataset.tab);
    });
  });
}

async function init() {
  mountTabs();
  mountForms();
  await Promise.all([loadJobs(), loadCandidates(), loadApplications(), loadNotes()]);
}

init();