const html = /* DASHBOARD_HTML */ '';
const profilePattern = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {'cache-control': 'no-store', 'x-content-type-options': 'nosniff'},
  });
}

function dateField(value) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string' || !datePattern.test(value)) throw new Error('Invalid date');
  return value;
}

function projectBadge(row) {
  const name = row.badge_template?.name;
  if (typeof row.id !== 'string' || typeof name !== 'string') throw new Error('Invalid badge');
  const issuer = row.issuer;
  const names = (issuer?.entities ?? []).filter(item => item.primary)
    .map(item => item.entity?.name).filter(item => typeof item === 'string' && item);
  return {
    id: row.id, name, issuer: names.join(', ') || String(issuer?.summary ?? ''),
    issued: dateField(row.issued_at_date), expires: dateField(row.expires_at_date),
  };
}

async function credly(request) {
  const input = await request.json().catch(() => null);
  const id = input?.profile;
  const page = input?.page;
  if (typeof id !== 'string' || !profilePattern.test(id) ||
      !Number.isSafeInteger(page) || page < 1 || page > 10000) {
    return json({error:'Credly ID 또는 페이지 번호를 확인해 주세요.'},400);
  }

  const upstreamUrl = new URL('/users/' + encodeURIComponent(id) + '/badges.json', 'https://www.credly.com');
  upstreamUrl.searchParams.set('page', String(page));
  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {accept:'application/json','user-agent':'CredlyCertificateDashboard/2.0'},
      redirect:'manual',
      cache:'no-store',
      signal: AbortSignal.timeout(15000),
    });
    if (upstream.status === 404 || upstream.status === 403) {
      return json({error:'Credly 공개 프로필을 열 수 없습니다. ID와 프로필 공개 설정을 확인해 주세요.'},404);
    }
    if (upstream.status === 429) {
      return json({error:'Credly 조회 요청이 많습니다. 잠시 뒤 다시 시도해 주세요.'},429);
    }
    if (!upstream.ok) throw new Error('Upstream request failed');
    const result = await upstream.json();
    if (!Array.isArray(result.data) || result.metadata?.current_page !== page ||
        !Number.isSafeInteger(result.metadata?.total_count) || result.metadata.total_count < 0 ||
        result.data.length !== result.metadata.count) throw new Error('Invalid page');
    return json({
      page, total: result.metadata.total_count,
      name: typeof result.data[0]?.issued_to === 'string' ? result.data[0].issued_to.trim() : '',
      badges: result.data.map(projectBadge),
    });
  } catch {
    return json({error:'Credly의 응답을 확인할 수 없습니다. 잠시 뒤 다시 조회해 주세요.'},502);
  }
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/api/credly') {
      if (request.method !== 'POST') return new Response('Method not allowed', {status:405, headers:{allow:'POST'}});
      if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) {
        return json({error:'JSON 요청이 필요합니다.'},415);
      }
      return credly(request);
    }
    if (request.method !== 'GET') return new Response('Method not allowed', {status:405, headers:{allow:'GET'}});
    if (url.pathname === '/' || url.pathname === '/index.html' || url.pathname === '/credly-register.html') {
      return new Response(html, {headers:{
        'content-type':'text/html; charset=utf-8',
        'cache-control':'no-store',
        'referrer-policy':'no-referrer',
        'x-content-type-options':'nosniff',
      }});
    }
    return new Response('Not found', {status:404});
  },
};
