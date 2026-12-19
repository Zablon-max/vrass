const STORAGE_KEY = 'bandTunes.v1';

const DEFAULTS = {
  sections: [
    { id: 's1', name: 'Hymns' },
    { id: 's2', name: 'Marches' },
    { id: 's3', name: 'Choruses' },
    { id: 's4', name: 'Festival' }
  ],
  tunes: []
};

let data = load();
let currentSection = 'all';
let editingId = null;

const $ = (id) => document.getElementById(id);

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.sections) && Array.isArray(parsed.tunes)) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Could not read saved tunes', e);
  }
  return JSON.parse(JSON.stringify(DEFAULTS));
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    alert('Could not save. Storage may be full or blocked in this browser.');
  }
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function sectionName(id) {
  const s = data.sections.find((x) => x.id === id);
  return s ? s.name : 'No section';
}

function el(tag, props, children) {
  const node = document.createElement(tag);
  Object.entries(props || {}).forEach(([k, v]) => {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  });
  (children || []).forEach((c) => node.appendChild(c));
  return node;
}

function numericSort(a, b) {
  return String(a.number || '').localeCompare(String(b.number || ''), undefined, { numeric: true });
}

function visibleTunes() {
  const q = $('search').value.trim().toLowerCase();
  return data.tunes
    .filter((t) => {
      if (currentSection === 'fav') return t.fav;
      if (currentSection !== 'all') return t.sectionId === currentSection;
      return true;
    })
    .filter((t) => {
      if (!q) return true;
      return [t.title, t.number, t.key, t.book].some((v) => String(v || '').toLowerCase().includes(q));
    })
    .sort(numericSort);
}

function renderChips() {
  const chips = $('chips');
  chips.replaceChildren();
  const items = [{ id: 'all', name: 'All' }, { id: 'fav', name: 'Favourites' }].concat(data.sections);
  items.forEach((s) => {
    chips.appendChild(
      el('button', {
        class: 'chip' + (s.id === currentSection ? ' active' : ''),
        text: s.name,
        onclick: () => { currentSection = s.id; render(); }
      })
    );
  });
}

function renderList() {
  const list = $('list');
  list.replaceChildren();
  const tunes = visibleTunes();
  $('count').textContent = tunes.length + (tunes.length === 1 ? ' tune' : ' tunes');
  $('empty').hidden = tunes.length > 0;

  tunes.forEach((t) => {
    const meta = [sectionName(t.sectionId), t.key, t.time].filter(Boolean).join(', ');
    const main = el('button', { class: 'tune-main', onclick: () => openTune(t.id) }, [
      el('span', { class: 'num', text: t.number || '-' }),
      el('span', {}, [
        el('div', { class: 'title', text: t.title }),
        el('div', { class: 'meta', text: meta })
      ])
    ]);
    const star = el('button', {
      class: 'star' + (t.fav ? ' on' : ''),
      'aria-label': t.fav ? 'Remove from favourites' : 'Add to favourites',
      text: t.fav ? '\u2605' : '\u2606',
      onclick: () => { t.fav = !t.fav; save(); render(); }
    });
    list.appendChild(el('li', { class: 'tune' }, [main, star]));
  });
}

function render() {
  renderChips();
  renderList();
}

function fillSectionSelect(selected) {
  const sel = $('fSection');
  sel.replaceChildren(el('option', { value: '', text: 'No section' }));
  data.sections.forEach((s) => sel.appendChild(el('option', { value: s.id, text: s.name })));
  sel.value = selected || '';
}

function openTune(id) {
  editingId = id;
  const t = data.tunes.find((x) => x.id === id);
  $('tuneHeading').textContent = t ? 'Edit tune' : 'Add tune';
  $('fTitle').value = t ? t.title : '';
  $('fBook').value = t ? t.book || '' : '';
  $('fNumber').value = t ? t.number || '' : '';
  $('fKey').value = t ? t.key || '' : '';
  $('fTime').value = t ? t.time || '' : '';
  $('fNotes').value = t ? t.notes || '' : '';
  const defaultSection = ['all', 'fav'].includes(currentSection) ? '' : currentSection;
  fillSectionSelect(t ? t.sectionId : defaultSection);
  $('deleteTune').hidden = !t;
  $('tuneDialog').showModal();
}

$('addBtn').addEventListener('click', () => openTune(null));
$('cancelTune').addEventListener('click', () => $('tuneDialog').close());

$('tuneForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const title = $('fTitle').value.trim();
  if (!title) return;
  const fields = {
    title,
    sectionId: $('fSection').value,
    book: $('fBook').value.trim(),
    number: $('fNumber').value.trim(),
    key: $('fKey').value.trim(),
    time: $('fTime').value.trim(),
    notes: $('fNotes').value.trim()
  };
  if (editingId) {
    const t = data.tunes.find((x) => x.id === editingId);
    Object.assign(t, fields);
  } else {
    data.tunes.push(Object.assign({ id: uid(), fav: false }, fields));
  }
  save();
  $('tuneDialog').close();
  render();
});

$('deleteTune').addEventListener('click', () => {
  if (!editingId) return;
  if (!confirm('Delete this tune?')) return;
  data.tunes = data.tunes.filter((x) => x.id !== editingId);
  save();
  $('tuneDialog').close();
  render();
});

$('search').addEventListener('input', renderList);

function renderSectionList() {
  const ul = $('sectionList');
  ul.replaceChildren();
  data.sections.forEach((s) => {
    const used = data.tunes.filter((t) => t.sectionId === s.id).length;
    ul.appendChild(
      el('li', { class: 'section-item' }, [
        el('span', { class: 'name', text: s.name + ' (' + used + ')' }),
        el('button', {
          text: 'Rename',
          onclick: () => {
            const name = prompt('Section name', s.name);
            if (name && name.trim()) { s.name = name.trim(); save(); renderSectionList(); render(); }
          }
        }),
        el('button', {
          class: 'danger',
          text: 'Delete',
          onclick: () => {
            if (!confirm('Delete "' + s.name + '"? Its tunes will be kept with no section.')) return;
            data.tunes.forEach((t) => { if (t.sectionId === s.id) t.sectionId = ''; });
            data.sections = data.sections.filter((x) => x.id !== s.id);
            if (currentSection === s.id) currentSection = 'all';
            save();
            renderSectionList();
            render();
          }
        })
      ])
    );
  });
}

$('manageBtn').addEventListener('click', () => {
  renderSectionList();
  $('manageDialog').showModal();
});
$('closeManage').addEventListener('click', () => $('manageDialog').close());

$('sectionForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('newSection').value.trim();
  if (!name) return;
  data.sections.push({ id: uid(), name });
  $('newSection').value = '';
  save();
  renderSectionList();
  render();
});

$('exportBtn').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: 'band-tunes-backup.json' });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

$('importBtn').addEventListener('click', () => $('importFile').click());

$('importFile').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed || !Array.isArray(parsed.sections) || !Array.isArray(parsed.tunes)) {
        throw new Error('Wrong format');
      }
      if (!confirm('Replace everything in the app with this backup?')) return;
      data = parsed;
      currentSection = 'all';
      save();
      renderSectionList();
      render();
    } catch (err) {
      alert('That file is not a valid Band Tunes backup.');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

render();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch((err) => {
      console.error('Service worker failed', err);
    });
  });
}

let installPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  $('installBtn').hidden = false;
  $('installHint').textContent = 'Install Band Tunes on your phone to open it like a normal app, even without internet.';
});

$('installBtn').addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $('installBtn').hidden = true;
});

window.addEventListener('appinstalled', () => {
  $('installBtn').hidden = true;
  $('installHint').textContent = 'Band Tunes is installed on this phone.';
});
