import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

function loadCalculator(relativePath) {
  const path = fileURLToPath(new URL(relativePath, import.meta.url));
  const html = readFileSync(path, 'utf8');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0]?.[1];
  assert.ok(inline, 'Calculator inline script must exist');
  // Parse the entire script; execute definitions before UI event registration.
  new vm.Script(inline, { filename: path });
  const boundary = inline.indexOf("$('save').onclick=");
  assert.ok(boundary > 0, 'UI initialization boundary must exist');
  const context = vm.createContext({ structuredClone, document: { getElementById: () => ({ dataset: {} }) } });
  vm.runInContext(inline.slice(0, boundary) + '\nglobalThis.api = { calculate, daily, validateState, defaults, defaultRates, defaultDays };', context);
  return context.api;
}

for (const [label, path] of [['web', '../dist/index.html'], ['offline', '../dist/downloads/payroll-offline.html']]) {
  const api = loadCalculator(path);
  const input = (patch = {}) => ({ ...structuredClone(api.defaults), days: api.defaultDays(), ...patch });
  const calc = (d) => api.calculate(d, structuredClone(api.defaultRates));
  test(`${label}: full-time base is 209 hours and 2,156,880 won`, () => {
    const r = calc(input());
    assert.equal(r.errors.length, 0);
    assert.equal(r.baseHours, 209);
    assert.equal(r.gross, 2156880);
  });
  test(`${label}: six 8-hour shifts produce exactly 8 weekly overtime hours`, () => {
    const d = input(); d.days.forEach((day, i) => day.on = i < 6);
    const r = calc(d); assert.equal(r.weekly.normal, 40); assert.equal(r.weekly.ot, 8);
  });
  test(`${label}: daily and weekly overtime are not counted twice`, () => {
    const d = input(); d.days.forEach((day, i) => { day.on = i < 5; day.end = '20:00'; });
    const r = calc(d); assert.equal(r.weekly.total, 50); assert.equal(r.weekly.normal, 40); assert.equal(r.weekly.ot, 10);
  });
  test(`${label}: overnight work and night breaks use actual overlap`, () => {
    const r = api.daily({ on: true, start: '21:30', end: '07:30', next: true, break: 1, nightBreak: 1 });
    assert.equal(r.work, 9); assert.equal(r.night, 7);
  });
  test(`${label}: daytime and invalid break allocations`, () => {
    assert.equal(api.daily({ on: true, start: '09:00', end: '18:00', next: false, break: 1, nightBreak: 0 }).night, 0);
    assert.throws(() => api.daily({ on: true, start: '09:00', end: '18:00', next: false, break: 1, nightBreak: 1 }));
    assert.throws(() => api.daily({ on: true, start: '21:30', end: '07:30', next: false, break: 1, nightBreak: 0 }));
  });
  test(`${label}: N-KEEP source example and small-business premiums`, () => {
    const d = input({ mode: 'monthly', normal: 80, rest: 16, overtime: 10, night: 70 });
    assert.equal(calc(d).gross, 1506720);
    assert.equal(calc({ ...d, size: 'small' }).gross, 1093920);
  });
  test(`${label}: holiday 1.5x/2x plus overlapping night 0.5x`, () => {
    const d = input({ mode: 'monthly', normal: 174, rest: 35, holiday8: 8, holidayOver: 2, night: 2 });
    assert.equal(calc(d).gross, (209 + 12 + 4 + 1) * 10320);
  });
  test(`${label}: rest eligibility and part-time excess must be explicit`, () => {
    const d = input({ scheduled: 14 });
    d.days.forEach((day, i) => { day.on = i < 2; day.end = '16:30'; day.break = 0.5; });
    assert.equal(calc(d).weekly.rest, 0);
    const noRest = input({ eligible: 'no' }); assert.equal(calc(noRest).weekly.rest, 0);
    d.scheduled = 15; d.days[2].on = true;
    assert.ok(calc(d).errors.some(e => e.includes('단시간')));
  });
  test(`${label}: invalid hours, deductions, rate and unknown year`, () => {
    assert.ok(calc(input({ mode: 'monthly', night: 300 })).errors.length);
    assert.ok(calc(input({ deduction: 100000000 })).errors.length);
    assert.ok(calc(input({ rate: 0 })).errors.length);
    assert.ok(calc(input({ month: '2027-01' })).warnings.some(e => e.includes('미등록')));
    assert.ok(calc(input({ rate: 9000 })).warnings.some(e => e.includes('낮습니다')));
  });
  test(`${label}: saved salary keeps its contract rate after annual table changes`, () => {
    const draft = input({ employee: '테스트 직원' });
    const state = { version: 1, rates: structuredClone(api.defaultRates), records: [{ input: draft, result: { gross: 0, net: 0 } }], draft };
    state.rates['2026'].value = 11000;
    const restored = api.validateState(state);
    assert.equal(restored.records[0].input.rate, 10320);
    assert.equal(restored.records[0].result.gross, 2156880);
  });
  test(`${label}: incomplete drafts are restorable; invalid records are rejected`, () => {
    const state = { version: 1, rates: structuredClone(api.defaultRates), records: [], draft: input({ rate: null }) };
    assert.equal(api.validateState(state).draft.rate, null);
    assert.throws(() => api.validateState({ ...state, version: 99 }));
    assert.throws(() => api.validateState({ ...state, records: [{ input: input({ rate: 0, employee: '직원' }) }] }));
  });
}
