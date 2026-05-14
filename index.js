// World Info Viewer Extension for SillyTavern
// Reads the active world info from ST's context and displays it in a popup panel.

import { getContext } from '../../../extensions.js';
import { world_info, getWorldInfoPromise } from '../../../../scripts/world-info.js';

const EXT_NAME = 'WorldInfoViewer';

const POS_LABELS = { 0: 'Before main prompt', 1: 'After main prompt', 2: 'Before AN', 3: 'At depth' };
const STRAT_LABELS = { 0: 'Normal', 1: 'Global', 2: 'Trigger %', 3: 'No wipe' };
const POS_COLOR = { 0: '#1a6bba', 1: '#a05c00', 2: '#3a7a1a', 3: '#8a2060' };
const STRAT_COLOR = { 0: '#555', 1: '#5a3eb8', 2: '#b84000', 3: '#0a7a60' };

// ─── HTML for the panel ─────────────────────────────────────────────────────

const PANEL_HTML = `
<div id="wi-viewer-overlay" class="wi-overlay" style="display:none;">
  <div class="wi-panel">
    <div class="wi-header">
      <span class="wi-title">📖 World Info Viewer</span>
      <div class="wi-header-actions">
        <button id="wi-refresh-btn" class="wi-icon-btn" title="Refresh">↻</button>
        <button id="wi-close-btn" class="wi-icon-btn" title="Close">✕</button>
      </div>
    </div>

    <div class="wi-tabs">
      <button class="wi-tab active" data-tab="entries">Entries</button>
      <button class="wi-tab" data-tab="reference">Reference</button>
    </div>

    <div id="wi-tab-entries" class="wi-tab-panel">
      <div class="wi-stats" id="wi-stats"></div>

      <div class="wi-toolbar">
        <input type="text" id="wi-search" placeholder="Search entries, keywords…" />
        <select id="wi-filter-pos">
          <option value="">All positions</option>
          <option value="0">Before main prompt</option>
          <option value="1">After main prompt</option>
          <option value="2">Before AN</option>
          <option value="3">At depth</option>
        </select>
        <select id="wi-filter-strat">
          <option value="">All strategies</option>
          <option value="0">Normal</option>
          <option value="1">Global</option>
          <option value="2">Trigger %</option>
          <option value="3">No wipe</option>
        </select>
        <select id="wi-filter-enabled">
          <option value="">All states</option>
          <option value="1">Enabled</option>
          <option value="0">Disabled</option>
        </select>
        <span id="wi-count" class="wi-count"></span>
      </div>

      <div id="wi-entry-list" class="wi-entry-list"></div>
    </div>

    <div id="wi-tab-reference" class="wi-tab-panel" style="display:none;">
      <div class="wi-ref-content">
        <div class="wi-ref-section">
          <h3>Insertion position</h3>
          <p>Controls <em>where</em> in the context window an entry is injected. Content closer to recent messages typically has more influence on the model.</p>
          <div class="wi-ref-grid">
            <div class="wi-ref-card" style="border-left:3px solid #1a6bba">
              <div class="wi-ref-title">Before main prompt</div>
              <p>Inserted before the system/persona prompt. Good for persistent world facts that always apply, but may be outweighed by later content.</p>
            </div>
            <div class="wi-ref-card" style="border-left:3px solid #a05c00">
              <div class="wi-ref-title">After main prompt</div>
              <p>Inserted after the system prompt but before chat history. A common choice — it frames the conversation without being too far from recent messages.</p>
            </div>
            <div class="wi-ref-card" style="border-left:3px solid #3a7a1a">
              <div class="wi-ref-title">Before author's note</div>
              <p>Placed just before the Author's Note block. Useful when you want the entry to sit in that narrative layer rather than the persona or system layer.</p>
            </div>
            <div class="wi-ref-card" style="border-left:3px solid #8a2060">
              <div class="wi-ref-title">At depth (chat)</div>
              <p>Injected into the chat history at a specific depth from the bottom. Depth 0 = very end of context. Very effective for recent, high-priority facts.</p>
            </div>
          </div>
        </div>

        <div class="wi-ref-section">
          <h3>Depth</h3>
          <p>When position is <em>at depth</em>, this value controls how many messages from the end the entry is inserted. Lower = closer to the latest message = more model attention.</p>
          <div class="wi-depth-scale">
            <span class="wi-depth-block wi-depth-old">Depth 4 (older)</span>
            <span class="wi-depth-arrow">→</span>
            <span class="wi-depth-block">Depth 3</span>
            <span class="wi-depth-arrow">→</span>
            <span class="wi-depth-block">Depth 2</span>
            <span class="wi-depth-arrow">→</span>
            <span class="wi-depth-block">Depth 1</span>
            <span class="wi-depth-arrow">→</span>
            <span class="wi-depth-block wi-depth-new">Depth 0 (latest)</span>
          </div>
        </div>

        <div class="wi-ref-section">
          <h3>Insertion strategy</h3>
          <p>Controls <em>how and when</em> an entry is triggered and whether it persists between turns.</p>
          <div class="wi-ref-grid">
            <div class="wi-ref-card" style="border-left:3px solid #555">
              <div class="wi-ref-title">Normal</div>
              <p>Triggers only when a keyword is matched in recent context. Removed once keywords are no longer present. Default and most common.</p>
            </div>
            <div class="wi-ref-card" style="border-left:3px solid #5a3eb8">
              <div class="wi-ref-title">Global / always on</div>
              <p>Always injected regardless of keywords. Use for core world facts or persona rules that must be present every turn.</p>
            </div>
            <div class="wi-ref-card" style="border-left:3px solid #b84000">
              <div class="wi-ref-title">Trigger %</div>
              <p>Triggers on keyword match with a configurable probability. Useful for rare world events or flavour text so it doesn't appear every time.</p>
            </div>
            <div class="wi-ref-card" style="border-left:3px solid #0a7a60">
              <div class="wi-ref-title">No wipe (sticky)</div>
              <p>Once triggered by a keyword, stays injected for all subsequent turns even if the keyword disappears. Great for plot reveals or mode changes.</p>
            </div>
          </div>
        </div>

        <div class="wi-ref-section">
          <h3>Keywords</h3>
          <p>Words or phrases that trigger an entry (for non-global strategies). ST scans recent messages for any match — case-insensitive by default. <strong>Secondary keywords</strong> (shown with ⊕) must also match (AND logic). <strong>Scan depth</strong> controls how many recent messages are checked.</p>
        </div>
      </div>
    </div>
  </div>
</div>
`;

// ─── Entry helpers ───────────────────────────────────────────────────────────

function getKeywords(e) {
    let kws = [];
    if (Array.isArray(e.key)) kws = [...e.key];
    else if (typeof e.key === 'string' && e.key) kws = e.key.split(',').map(k => k.trim()).filter(Boolean);
    if (Array.isArray(e.keysecondary)) kws = [...kws, ...e.keysecondary.map(k => '⊕' + k)];
    return kws.filter(Boolean);
}

function getPos(e) {
    return e.position ?? e.pos ?? 0;
}

function getStrat(e) {
    if (e.constant === true) return 1;
    return e.type ?? e.strategy ?? 0;
}

function getTitle(e) {
    return e.comment || e.title || e.name || e.uid || '(untitled)';
}

function isDisabled(e) {
    return e.disable === true || e.enabled === false || e.disabled === true;
}

function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ─── State ───────────────────────────────────────────────────────────────────

let allEntries = [];
let expandedUids = new Set();

// ─── Load world info entries from ST ─────────────────────────────────────────

async function loadEntries() {
    try {
        // world_info is ST's in-memory WI data. It's an object keyed by book name,
        // each value has an `entries` object keyed by uid.
        const entries = [];
        if (world_info && typeof world_info === 'object') {
            for (const book of Object.values(world_info)) {
                if (book && book.entries) {
                    for (const entry of Object.values(book.entries)) {
                        entries.push(entry);
                    }
                }
            }
        }
        allEntries = entries;
    } catch (err) {
        console.error('[WI Viewer] Failed to read world_info:', err);
        allEntries = [];
    }
}

// ─── Render ──────────────────────────────────────────────────────────────────

function renderStats() {
    const total = allEntries.length;
    const enabled = allEntries.filter(e => !isDisabled(e)).length;
    const always = allEntries.filter(e => getStrat(e) === 1).length;
    document.getElementById('wi-stats').innerHTML =
        `<span class="wi-stat">Total: <strong>${total}</strong></span>` +
        `<span class="wi-stat wi-stat-on">Enabled: <strong>${enabled}</strong></span>` +
        `<span class="wi-stat wi-stat-off">Disabled: <strong>${total - enabled}</strong></span>` +
        `<span class="wi-stat wi-stat-global">Always on: <strong>${always}</strong></span>`;
}

function renderEntries() {
    const q = (document.getElementById('wi-search')?.value || '').toLowerCase();
    const fp = document.getElementById('wi-filter-pos')?.value;
    const fs = document.getElementById('wi-filter-strat')?.value;
    const fe = document.getElementById('wi-filter-enabled')?.value;

    let filtered = allEntries.filter(e => {
        const kws = getKeywords(e);
        const title = getTitle(e).toLowerCase();
        const content = (e.content || '').toLowerCase();
        if (q && !title.includes(q) && !kws.some(k => k.toLowerCase().includes(q)) && !content.includes(q)) return false;
        if (fp !== '' && getPos(e) != fp) return false;
        if (fs !== '' && getStrat(e) != fs) return false;
        if (fe !== '') {
            const en = !isDisabled(e);
            if (fe === '1' && !en) return false;
            if (fe === '0' && en) return false;
        }
        return true;
    });

    const countEl = document.getElementById('wi-count');
    if (countEl) countEl.textContent = `${filtered.length} of ${allEntries.length}`;

    const list = document.getElementById('wi-entry-list');
    if (!list) return;

    if (!allEntries.length) {
        list.innerHTML = '<div class="wi-empty">No world info is loaded. Open a lorebook in ST first.</div>';
        return;
    }
    if (!filtered.length) {
        list.innerHTML = '<div class="wi-empty">No entries match your filters.</div>';
        return;
    }

    list.innerHTML = filtered.map(e => {
        const pos = getPos(e);
        const strat = getStrat(e);
        const kws = getKeywords(e);
        const title = getTitle(e);
        const content = e.content || '';
        const dis = isDisabled(e);
        const depth = e.depth ?? e.zIndex ?? null;
        const uid = e.uid ?? e._idx ?? Math.random();
        const exp = expandedUids.has(uid);

        const posColor = POS_COLOR[pos] || '#555';
        const stratColor = STRAT_COLOR[strat] || '#555';

        return `<div class="wi-card${exp ? ' wi-card-exp' : ''}" data-uid="${uid}">
  <div class="wi-card-head" onclick="wiToggle('${uid}')">
    <div class="wi-card-left">
      <div class="wi-card-title">${esc(title)}${dis ? ' <span class="wi-dis-label">(disabled)</span>' : ''}</div>
      <div class="wi-badges">
        <span class="wi-badge" style="background:${posColor}20;color:${posColor};border:1px solid ${posColor}40">${POS_LABELS[pos] || 'Position ' + pos}</span>
        <span class="wi-badge" style="background:${stratColor}20;color:${stratColor};border:1px solid ${stratColor}40">${STRAT_LABELS[strat] || 'Strategy ' + strat}</span>
        ${depth !== null && pos === 3 ? `<span class="wi-badge wi-badge-depth">Depth ${depth}</span>` : ''}
        ${!dis ? '<span class="wi-badge wi-badge-enabled">Enabled</span>' : ''}
      </div>
      ${kws.length
            ? `<div class="wi-kws">${kws.map(k => `<span class="wi-kw">${esc(k)}</span>`).join('')}</div>`
            : '<div class="wi-kws wi-no-kw">No keywords</div>'}
    </div>
    <span class="wi-chevron">${exp ? '▲' : '▼'}</span>
  </div>
  ${exp && content ? `<div class="wi-body">${esc(content)}</div>` : ''}
</div>`;
    }).join('');
}

// ─── Toggle expand ───────────────────────────────────────────────────────────

window.wiToggle = function (uid) {
    if (expandedUids.has(uid)) expandedUids.delete(uid);
    else expandedUids.add(uid);
    renderEntries();
};

// ─── Open / close panel ──────────────────────────────────────────────────────

async function openPanel() {
    document.getElementById('wi-viewer-overlay').style.display = 'flex';
    await loadEntries();
    renderStats();
    renderEntries();
}

function closePanel() {
    document.getElementById('wi-viewer-overlay').style.display = 'none';
}

// ─── Tab switching ───────────────────────────────────────────────────────────

function switchTab(name) {
    document.querySelectorAll('.wi-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === name));
    document.getElementById('wi-tab-entries').style.display = name === 'entries' ? 'flex' : 'none';
    document.getElementById('wi-tab-reference').style.display = name === 'reference' ? 'block' : 'none';
}

// ─── Init ────────────────────────────────────────────────────────────────────

jQuery(async () => {
    // Inject panel HTML into body
    $('body').append(PANEL_HTML);

    // Wire close / refresh
    document.getElementById('wi-close-btn').addEventListener('click', closePanel);
    document.getElementById('wi-refresh-btn').addEventListener('click', async () => {
        await loadEntries();
        renderStats();
        renderEntries();
    });

    // Close on overlay click
    document.getElementById('wi-viewer-overlay').addEventListener('click', e => {
        if (e.target === document.getElementById('wi-viewer-overlay')) closePanel();
    });

    // Tabs
    document.querySelectorAll('.wi-tab').forEach(btn => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    // Filters / search
    ['wi-search', 'wi-filter-pos', 'wi-filter-strat', 'wi-filter-enabled'].forEach(id => {
        document.getElementById(id)?.addEventListener('input', renderEntries);
        document.getElementById(id)?.addEventListener('change', renderEntries);
    });

    // Add button to ST Extensions panel (the #extensions_settings drawer)
    const btn = $(`<div id="wi-viewer-btn" class="wi-ext-btn">
        <i class="fa-solid fa-book-open"></i> World Info Viewer
    </div>`);
    btn.on('click', openPanel);

    // Try to append into the extensions settings area
    const target = $('#extensions_settings');
    if (target.length) {
        target.prepend(btn);
    } else {
        // Fallback: floating button
        $('body').append(`<button id="wi-float-btn" title="World Info Viewer" onclick="document.getElementById('wi-viewer-overlay').style.display='flex'">📖</button>`);
        await openPanel(); // also bind
    }

    console.log('[WI Viewer] Extension loaded.');
});
