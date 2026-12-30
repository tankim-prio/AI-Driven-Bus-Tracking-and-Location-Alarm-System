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
  press(r, 'শুরু করুন'); press(r, 'শিক্ষার্থী হিসেবে শুরু'); press(r, 'আমার বাস খুঁজুন'); press(r, 'বাস খুঁজুন'); press(r, 'বাস ০২ দেখুন'); press(r, 'এই বাসে যাব'); press(r, 'ঠিক আছে, বাস দেখি');
  press(r, 'পরের ঘটনায় যান'); expect(text(r)).toContain('প্রস্তুতি নিন'); press(r, 'ঠিক আছে');
  press(r, 'পরের ঘটনায় যান'); expect(text(r)).toContain('এখন বের হোন');
  press(r, 'পরের ঘটনায় যান'); expect(text(r)).toContain('বাস কাছেই');
  press(r, 'পরের ঘটনায় যান'); expect(text(r)).toContain('বাস এসে গেছে');
  press(r, 'ওঠা যাচাই করুন'); press(r, 'QR স্ক্যান করুন'); press(r, 'ভুল বাসের কোড দেখুন'); expect(text(r)).toContain('এটি অন্য বাস');
  press(r, 'আবার স্ক্যান'); press(r, 'ঠিক কোড স্ক্যান করুন'); expect(text(r)).toContain('স্বাগতম');
  for (let i = 0; i < 4; i++) press(r, 'পরের ঘটনায় যান');
  expect(text(r)).toContain('পৌঁছে গেছেন'); press(r, 'আমি নেমেছি'); expect(text(r)).toContain('৳২৫'); press(r, 'নগদ দিয়েছি'); expect(text(r)).toContain('যাচাই অপেক্ষমাণ');
  press(r, 'চালক'); press(r, 'নগদ যাচাই'); press(r, 'নগদ পেয়েছি'); expect(text(r)).toContain('৳২৫');
  press(r, 'অ্যাডমিন'); press(r, 'যাচাই করা ভাড়া'); expect(text(r)).toContain('যাচাইকৃত');
  press(r, 'শিক্ষার্থী'); press(r, 'যাত্রা'); press(r, 'বাস ০২ • সম্পন্ন'); expect(text(r)).toContain('ডিজিটাল রসিদ');
  expect(getState().journey!.pay).toBe('verified');
  ract(() => r.unmount());
});

test('SOS is not shown as received until the admin acknowledges', () => {
  let r!: ReactTestRenderer; ract(() => { r = create(<App />); });
  press(r, 'শুরু করুন'); press(r, 'শিক্ষার্থী'); press(r, 'জরুরি সহায়তা'); press(r, 'ডেমো SOS পাঠান'); expect(text(r)).toContain('এখনো কেউ দেখেনি');
  press(r, 'অ্যাডমিন'); press(r, 'জরুরি'); press(r, 'SOS • বাস ০২'); press(r, 'প্রাপ্তি জানান');
  press(r, 'শিক্ষার্থী'); press(r, 'জরুরি সহায়তা'); press(r, 'ডেমো SOS পাঠান'); expect(text(r)).toContain('অ্যাডমিন দেখেছেন');
  ract(() => r.unmount());
});

test('live screens are counted, not assumed', () => { const n = ids.filter(isLive).length; console.log(`working demo screens: ${n}; design-only: ${ids.length - n}`); expect(n).toBeGreaterThan(90); });
