'use strict';

const el = id => document.getElementById(id);
const day = 86400000;
const pageSize = 20;
const idPattern = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/;
const dateFormat = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Seoul'});
const format = new Intl.NumberFormat('ko-KR');
const labels = {
  all: '전체 상태', near: '90일 이내', expired: '만료일 경과', today: '오늘 만료',
  soon: '1~90일 이내', year: '91일~12개월 이내', later: '12개월 초과', unknown: '만료일 미등록',
};
const metrics = [
  ['all', '전체 배지', 'award'], ['near', '90일 이내 만료', 'clock'],
  ['expired', '만료일 경과', 'alert'], ['unknown', '만료일 미등록', 'dots'],
];
const svgNS = 'http://www.w3.org/2000/svg';
const profiles = new Map();
let active;
let page = 1;
let lookup = null;

function clearLegacyStorage() {
  try {
    for (const key of ['credly-site.snapshot.v1', 'credly-site.profiles.v2', 'credly-site.active.v2']) {
      localStorage.removeItem(key);
    }
  } catch {
    // Storage can be unavailable in browser privacy modes.
  }
}

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}

function validBadge(badge) {
  return badge && ['id', 'name', 'issuer'].every(key => typeof badge[key] === 'string') &&
    ['issued', 'expires'].every(key => badge[key] === '' || validDate(badge[key]));
}

function icon(name) {
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svgNS, 'use');
  use.setAttribute('href', '#icon-' + name);
  svg.append(use);
  return svg;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function initials(profile) {
  return (profile.name || profile.profile).trim().split(/[^\p{L}\p{N}]+/u)
    .slice(0,2).map(part => Array.from(part)[0] || '').join('').toUpperCase();
}

function showProfiles() {
  const list = el('profiles');
  const current = document.activeElement?.dataset.profile;
  list.replaceChildren();
  el('profile-count').textContent = format.format(profiles.size);
  for (const [id, profile] of profiles) {
    const button = element('button', 'profile-button');
    button.type = 'button';
    button.dataset.profile = id;
    button.setAttribute('aria-current', String(id === active));
    const label = element('span', 'profile-text');
    label.append(element('strong', '', profile.name || profile.profile),
      element('small', '', '@' + profile.profile));
    button.append(element('span', 'avatar', initials(profile)), label,
      element('span', 'profile-total', format.format(profile.badges.length)));
    button.onclick = () => selectProfile(id);
    list.append(button);
    if (id === current) button.focus();
  }
}

function selectProfile(id) {
  const profile = profiles.get(id);
  if (!profile) return;
  active = id;
  page = 1;
  el('search').value = '';
  el('filter').value = 'all';
  for (const id of ['profile-id', 'refresh', 'credly-link', 'clear', 'stats', 'records', 'data-details']) {
    el(id).hidden = false;
  }
  el('profile-id').textContent = '@' + profile.profile;
  el('profile-name').textContent = profile.name || profile.profile;
  el('source').textContent = 'Credly 공개 배지 · 수집일 ' + profile.checked;
  el('credly-link').href = 'https://www.credly.com/users/' + encodeURIComponent(profile.profile) + '/badges';
  el('pages').textContent = profile.pages.map((count, i) => (i+1) + 'p ' + format.format(count) + '건').join(' · ');
  showProfiles();
  render();
}

function expiry(expires, reference) {
  if (!expires) return 'unknown';
  const days = (Date.parse(expires) - Date.parse(reference)) / day;
  if (days < 0) return 'expired';
  if (days === 0) return 'today';
  if (days <= 90) return 'soon';
  const [year, month, date] = reference.split('-');
  const anniversary = String(Number(year) + 1).padStart(4, '0') + '-' + month + '-' +
    (month === '02' && date === '29' ? '28' : date);
  return expires <= anniversary ? 'year' : 'later';
}

function insertBadge(body, badge, status) {
  const row = body.insertRow();
  const name = row.insertCell();
  if (/^[a-f0-9-]{36}$/i.test(badge.id)) {
    const link = element('a', '', badge.name);
    link.href = 'https://www.credly.com/badges/' + badge.id;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    name.append(link);
  } else {
    name.textContent = badge.name;
  }
  row.insertCell().textContent = badge.issuer || '—';
  row.insertCell().textContent = badge.issued || '—';
  row.insertCell().textContent = badge.expires || '미등록';
  row.insertCell().append(element('span', 'status ' + status, labels[status]));
}

function render() {
  const profile = profiles.get(active);
  if (!profile) return;
  const reference = el('reference').validity.valid ? el('reference').value : dateFormat.format(new Date());
  const query = el('search').value.trim().toLowerCase();
  const status = el('filter').value;
  const sort = el('sort').value;
  const counts = Object.fromEntries(Object.keys(labels).map(key => [key, 0]));
  counts.all = profile.badges.length;
  const entries = [];
  for (const badge of profile.badges) {
    const state = expiry(badge.expires, reference);
    const near = state === 'today' || state === 'soon';
    counts[state]++;
    if (near) counts.near++;
    const matchesStatus = status === 'all' || status === state || (status === 'near' && near);
    if (matchesStatus && [badge.name, badge.issuer].some(value => value.toLowerCase().includes(query))) {
      entries.push({badge, state});
    }
  }
  if (sort === 'issued') entries.sort((a,b) => b.badge.issued.localeCompare(a.badge.issued));
  if (sort === 'expires') entries.sort((a,b) =>
    (a.badge.expires || '9999-99-99').localeCompare(b.badge.expires || '9999-99-99'));
  for (const button of el('stats').children) {
    button.querySelector('strong').textContent = format.format(counts[button.dataset.state]);
    button.setAttribute('aria-pressed', String(button.dataset.state === status));
  }

  const totalPages = Math.max(1, Math.ceil(entries.length / pageSize));
  page = Math.min(totalPages,page);
  const start = (page-1)*pageSize;
  const end = Math.min(page*pageSize, entries.length);
  const body = el('rows');
  body.replaceChildren();
  for (const {badge, state} of entries.slice(start,end)) insertBadge(body, badge, state);
  if (!entries.length) {
    const cell = body.insertRow().insertCell();
    cell.colSpan = 5;
    cell.className = 'empty';
    cell.textContent = profile.badges.length ? '필터와 일치하는 배지가 없습니다.' : '이 프로필에 공개 배지가 없습니다.';
  }
  el('results').textContent = '검색 결과 ' + format.format(entries.length) + '건';
  el('range').textContent = entries.length ?
    format.format(start+1) + '–' + format.format(end) + ' / ' + format.format(entries.length) + '건' : '';
  el('position').textContent = page + ' / ' + totalPages;
  el('prev').disabled = page === 1;
  el('next').disabled = page === totalPages;
}

function notice(message) {
  el('notice').textContent = message;
  el('notice').hidden = !message;
}

function message(text, error = false) {
  const line = el('lookup-status');
  line.textContent = text;
  line.classList.toggle('error', error);
}

function openLookup(id = '') {
  el('lookup-id').value = id;
  message('');
  el('lookup').showModal();
  el('lookup-id').focus();
}

async function scan(profile, signal) {
  const snapshot = {profile, checked: dateFormat.format(new Date()), pages: [], badges: []};
  const seen = new Set();
  let total;
  for (let sourcePage = 1; sourcePage <= 10000; sourcePage++) {
    signal.throwIfAborted();
    message(sourcePage + '페이지 확인 중 · ' + format.format(snapshot.badges.length) + '건 수집');
    const response = await fetch('/api/credly', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({profile, page: sourcePage}),
      signal,
      cache: 'no-store',
    });
    const batch = await response.json().catch(() => null);
    if (!response.ok || !batch) throw new Error(batch?.error || 'Credly 조회 중 오류가 발생했습니다.');
    if (batch.page !== sourcePage || !Number.isSafeInteger(batch.total) || batch.total < 0 ||
        !Array.isArray(batch.badges) || !batch.badges.every(validBadge)) {
      throw new Error('Credly 응답 형식을 확인할 수 없습니다.');
    }
    total ??= batch.total;
    if (total !== batch.total) throw new Error('조회 중 공개 목록이 변경되었습니다. 다시 시도해 주세요.');
    snapshot.name ||= batch.name;
    snapshot.pages.push(batch.badges.length);
    if (!batch.badges.length) {
      if (snapshot.badges.length !== total) throw new Error('Credly 전체 집계와 수집 건수가 일치하지 않습니다. 다시 시도해 주세요.');
      return snapshot;
    }
    for (const badge of batch.badges) {
      if (seen.has(badge.id)) throw new Error('조회 중 같은 배지가 중복되었습니다. 다시 시도해 주세요.');
      seen.add(badge.id);
      snapshot.badges.push(badge);
    }
    if (snapshot.badges.length > total) throw new Error('Credly 전체 집계와 수집 건수가 일치하지 않습니다.');
  }
  throw new Error('빈 페이지에 도달하기 전에 조회 한도를 초과했습니다.');
}

el('lookup-form').onsubmit = async event => {
  event.preventDefault();
  if (lookup) return;
  const id = el('lookup-id').value.trim().toLowerCase();
  if (!idPattern.test(id)) {
    message('Credly ID에는 영문자, 숫자, 마침표, 하이픈, 밑줄을 사용할 수 있습니다.', true);
    return;
  }
  const controller = new AbortController();
  lookup = controller;
  el('lookup-id').disabled = true;
  el('start').disabled = true;
  el('cancel').textContent = '조회 취소';
  try {
    const result = await scan(id,controller.signal);
    if (controller.signal.aborted) return;
    const existing = profiles.get(id);
    if (!result.name) result.name = existing?.name || id;
    profiles.set(id, result);
    selectProfile(id);
    el('lookup').close();
    el('lookup-id').value = '';
    message('');
    notice(result.profile + ' · ' + format.format(result.badges.length) + '건을 확인했습니다. ' +
      result.pages.length + '페이지에서 조회를 마쳤습니다.');
  } catch (error) {
    if (!controller.signal.aborted) message(error instanceof Error ? error.message : '조회에 실패했습니다.', true);
  } finally {
    if (lookup === controller) finishLookup();
  }
};

function finishLookup() {
  lookup = null;
  el('lookup-id').disabled = false;
  el('start').disabled = false;
  el('cancel').textContent = '닫기';
}

function cancelLookup() {
  lookup?.abort();
  finishLookup();
}

el('lookup').addEventListener('cancel', cancelLookup);
el('cancel').onclick = () => {
  cancelLookup();
  el('lookup').close();
};
el('add').onclick = el('side-add').onclick = () => openLookup();
el('refresh').onclick = () => openLookup(profiles.get(active).profile);

function clearResults() {
  cancelLookup();
  if (el('lookup').open) el('lookup').close();
  profiles.clear();
  active = undefined;
  page = 1;
  el('lookup-id').value = '';
  el('search').value = '';
  el('filter').value = 'all';
  el('profile-name').textContent = 'Credly 자격증 조회';
  el('source').textContent = '프로필을 추가해 공개 배지와 만료일을 확인하세요.';
  for (const id of ['profile-id', 'pages', 'results', 'range', 'position']) el(id).textContent = '';
  el('credly-link').removeAttribute('href');
  el('rows').replaceChildren();
  for (const button of el('stats').children) button.querySelector('strong').textContent = '';
  for (const id of ['profile-id', 'refresh', 'credly-link', 'clear', 'stats', 'records', 'data-details']) {
    el(id).hidden = true;
  }
  showProfiles();
  message('');
  notice('');
}

el('clear').onclick = () => {
  clearResults();
  notice('이 페이지의 조회 내역을 지웠습니다.');
  el('add').focus();
};
window.addEventListener('pagehide', clearResults);

for (const [value, label] of Object.entries(labels)) el('filter').add(new Option(label,value));
for (const [state, label, symbol] of metrics) {
  const card = element('button', 'stat');
  card.type = 'button';
  card.dataset.state = state;
  const mark = element('span', 'stat-icon');
  mark.append(icon(symbol));
  card.append(mark, element('span', 'stat-label', label), element('strong'));
  card.onclick = () => {
    el('filter').value = state;
    page = 1;
    render();
  };
  el('stats').append(card);
}
for (const id of ['search','reference','filter','sort']) {
  el(id).addEventListener('input', () => { page = 1; render(); });
}
el('prev').onclick = () => { page--; render(); };
el('next').onclick = () => { page++; render(); };
el('reference').value = dateFormat.format(new Date());
clearLegacyStorage();
showProfiles();
