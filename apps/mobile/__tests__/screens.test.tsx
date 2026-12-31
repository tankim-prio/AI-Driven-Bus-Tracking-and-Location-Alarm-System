import React from 'react';
import { act as ract, create, type ReactTestRenderer } from 'react-test-renderer';
import App, { isLive } from '../App';
import design from '../src/design/screens.json';
import { act, getState } from '../src/demo/engine';

const ids = Object.keys(design);
const text = (r: ReactTestRenderer) => { const out: string[] = []; const walk = (n: unknown): void => { if (typeof n === 'string') out.push(n); else if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') walk((n as { children: unknown }).children); }; walk(r.toJSON()); return out.join(' '); };
const press = (r: ReactTestRenderer, label: string) => {
  const hit = r.root.findAll(n => typeof n.props.onPress === 'function' && (n.props.accessibilityLabel === label || n.findAll(x => x.props.children === label && typeof x.type === 'string').length > 0));
  if (!hit.length) throw new Error(`no button "${label}" in: ${text(r)}`);
  ract(() => { hit[hit.length - 1]!.props.onPress(); });
};
const enter = (r: ReactTestRenderer, who: string) => { press(r, `${who} ডেমো`); press(r, 'লগইন'); };
const leave = (r: ReactTestRenderer, tab = 'প্রোফাইল') => { press(r, tab); press(r, 'লগ আউট'); };
beforeEach(() => { jest.useFakeTimers(); act.reset(); });
afterEach(() => jest.useRealTimers());

test('every designed screen exists', () => expect(ids).toHaveLength(209));
test.each(ids)('%s renders in both languages', id => {
  let r!: ReactTestRenderer; ract(() => { r = create(<App key={id} start={id} />); });
  expect(text(r).length).toBeGreaterThan(5);
  press(r, 'Switch to English');
  const t = text(r).replace(/বাং(লা)?/g, '');
  expect(t).not.toMatch(/[\u0985-\u09B9]/);
  ract(() => r.unmount());
});

test('one journey across three roles', () => {
  let r!: ReactTestRenderer; ract(() => { r = create(<App />); });
  enter(r, 'শিক্ষার্থী'); press(r, 'ডেমো নিয়ন্ত্রণ'); press(r, 'আমার বাস খুঁজুন'); press(r, 'বাস খুঁজুন'); press(r, 'বাস ০২ দেখুন'); press(r, 'এই বাসে যাব'); press(r, 'ঠিক আছে, বাস দেখি');
  press(r, 'পরের ঘটনায় যান'); expect(text(r)).toContain('প্রস্তুতি নিন'); press(r, 'ঠিক আছে');
  press(r, 'পরের ঘটনায় যান'); expect(text(r)).toContain('এখন বের হোন');
  press(r, 'পরের ঘটনায় যান'); expect(text(r)).toContain('বাস কাছেই');
  press(r, 'পরের ঘটনায় যান'); expect(text(r)).toContain('বাস এসে গেছে');
  press(r, 'ওঠা যাচাই করুন'); press(r, 'QR স্ক্যান করুন'); press(r, 'ভুল বাসের কোড দেখুন'); expect(text(r)).toContain('এটি অন্য বাস');
  press(r, 'আবার স্ক্যান'); press(r, 'ঠিক কোড স্ক্যান করুন'); expect(text(r)).toContain('স্বাগতম');
  for (let i = 0; i < 4; i++) press(r, 'পরের ঘটনায় যান');
  expect(text(r)).toContain('পৌঁছে গেছেন'); press(r, 'আমি নেমেছি'); expect(text(r)).toContain('৳২১.৫০'); press(r, 'নগদ দিয়েছি'); expect(text(r)).toContain('যাচাই অপেক্ষমাণ');
  leave(r); enter(r, 'চালক'); press(r, 'নগদ যাচাই'); press(r, 'নগদ পেয়েছি'); expect(text(r)).toContain('৳২১.৫০');
  leave(r); enter(r, 'অ্যাডমিন'); press(r, 'যাচাই করা ভাড়া'); expect(text(r)).toContain('যাচাইকৃত');
  leave(r, 'সেটিংস'); enter(r, 'শিক্ষার্থী'); press(r, 'যাত্রা'); press(r, 'বাস ০২ • সম্পন্ন'); expect(text(r)).toContain('ডিজিটাল রসিদ');
  expect(getState().journey!.pay).toBe('verified');
  ract(() => r.unmount());
});

test('SOS is not shown as received until the admin acknowledges', () => {
  let r!: ReactTestRenderer; ract(() => { r = create(<App />); });
  enter(r, 'শিক্ষার্থী'); press(r, 'জরুরি সহায়তা'); press(r, 'ডেমো SOS পাঠান'); expect(text(r)).toContain('এখনো কেউ দেখেনি');
  press(r, 'হোম'); leave(r); enter(r, 'অ্যাডমিন'); press(r, 'জরুরি'); press(r, 'SOS • বাস ০২'); press(r, 'প্রাপ্তি জানান');
  press(r, 'হোম'); leave(r, 'সেটিংস'); enter(r, 'শিক্ষার্থী'); press(r, 'জরুরি সহায়তা'); press(r, 'ডেমো SOS পাঠান'); expect(text(r)).toContain('অ্যাডমিন দেখেছেন');
  ract(() => r.unmount());
});

test('no button on a working screen leads to an unfinished one', () => {
  const { readFileSync } = require('node:fs') as { readFileSync: (p: string, e: string) => string };
  const code = ['student', 'driver', 'admin', 'settings', 'manage'].map(f => readFileSync(`${__dirname}/../src/screens/${f}.ts`, 'utf8')).join('');
  const targets = [...new Set([...code.matchAll(/'([CSDAX]\d\d)'/g)].map(m => m[1]!))];
  expect(targets.length).toBeGreaterThan(60); expect(targets.filter(x => !isLive(x))).toEqual([]);
});

test('the office can cancel a trip and the waiting student is told', () => {
  act.choose('TR-208'); expect(act.cancelTrip('TR-208')).toBe(true);
  expect(getState().journey!.state).toBe('cancelled'); expect(getState().notices[0]!.en).toContain('cancelled'); expect(act.cancelTrip('TR-208')).toBe(false);
});

test('live screens are counted, not assumed', () => { const n = ids.filter(isLive).length; console.log(`working demo screens: ${n}; design-only: ${ids.length - n}`); expect(n).toBeGreaterThan(90); });

test('each account opens only its own part, and there is no role switch inside', () => {
  let r!: ReactTestRenderer; ract(() => { r = create(<App />); });
  press(r, 'লগইন'); expect(text(r)).toContain('ইমেইল ও পাসওয়ার্ড দিন');
  const own = { 'শিক্ষার্থী': 'আমার বাস খুঁজুন', 'চালক': 'আজকের দায়িত্ব', 'অ্যাডমিন': 'ফ্লিট' };
  for (const who of Object.keys(own) as (keyof typeof own)[]) {
    enter(r, who); const seen = text(r); expect(seen).toContain(own[who]);
    for (const other of Object.keys(own) as (keyof typeof own)[]) if (other !== who) { expect(seen).not.toContain(own[other]); expect(() => press(r, other)).toThrow(); }
    leave(r, who === 'অ্যাডমিন' ? 'সেটিংস' : 'প্রোফাইল'); expect(text(r)).toContain('লগইন করুন');
  }
  ract(() => r.unmount());
});
