import { describe, expect, it } from 'vitest';
import {
  generateOtpCode,
  generateSalt,
  hashOtpCode,
  verifyOtpCode,
} from '../src/lib/crypto';
import { isAtLeastMinimumAge, parseIsoDateOnly } from '../src/lib/age';
import { filterProfileForViewer } from '../src/lib/profile-visibility';
import { filterAnonymousText } from '../src/lib/anon-filter';
import { preferencesFit } from '../src/lib/anon-match';

describe('crypto OTP helpers', () => {
  it('generates 6-digit codes and verifies via HMAC timing-safe compare', () => {
    const code = generateOtpCode();
    const salt = generateSalt();
    const hash = hashOtpCode(code, salt, 'test-secret');

    expect(code).toMatch(/^\d{6}$/);
    expect(verifyOtpCode(code, salt, hash, 'test-secret')).toBe(true);
    expect(verifyOtpCode('000000' === code ? '111111' : '000000', salt, hash, 'test-secret')).toBe(false);
    expect(verifyOtpCode(code, salt, hash, 'wrong-secret')).toBe(false);
  });
});

describe('age verification helper (AUTH-4)', () => {
  const ref = new Date('2026-12-28T00:00:00.000Z');

  it('allows users turning 18 today and rejects one day younger', () => {
    expect(isAtLeastMinimumAge(parseIsoDateOnly('2008-12-28')!, 18, ref)).toBe(true);
    expect(isAtLeastMinimumAge(parseIsoDateOnly('2008-12-29')!, 18, ref)).toBe(false);
    expect(isAtLeastMinimumAge(parseIsoDateOnly('2000-02-29')!, 18, ref)).toBe(true);
    expect(parseIsoDateOnly('2000-02-30')).toBeNull();
  });
});

describe('profile visibility filtering (PRO-2, NFR-3)', () => {
  const record = {
    userId: 'u1',
    name: 'Aarav',
    photoUrl: 'https://example.com/p.jpg',
    branch: 'CSE',
    year: 3,
    interests: ['Music'],
    bio: 'Hello',
    phone: '+919999999999',
    socialLinks: { github: 'https://github.com/aarav' },
    gender: 'MAN' as const,
    visibleFields: [],
    campus: { name: 'NIT Patna', city: 'Patna' },
  };

  it('hides all optional fields by default', () => {
    const view = filterProfileForViewer(record);
    expect(view).toEqual({
      userId: 'u1',
      name: 'Aarav',
      campusName: 'NIT Patna',
      campusCity: 'Patna',
    });
  });

  it('reveals only explicitly allowed fields', () => {
    const view = filterProfileForViewer({ ...record, visibleFields: ['branch', 'bio'] });
    expect(view.branch).toBe('CSE');
    expect(view.bio).toBe('Hello');
    expect(view.phone).toBeUndefined();
    expect(view.socialLinks).toBeUndefined();
  });
});

describe('anonymous chat filters & matching (ANO-2, ANO-5)', () => {
  it('masks phone numbers and abusive words while keeping normal text', () => {
    const res = filterAnonymousText('Hey call me at +91 98765-43210 you idiot!');
    expect(res.filtered).toBe(true);
    expect(res.text).toContain('[phone removed]');
    expect(res.text).not.toContain('98765');
    expect(res.text.toLowerCase()).not.toContain('idiot');

    const clean = filterAnonymousText('See you at the library around 5 pm');
    expect(clean.filtered).toBe(false);
    expect(clean.text).toBe('See you at the library around 5 pm');
  });

  it('matches only when both users preferences fit', () => {
    expect(preferencesFit('WOMAN', 'MAN', 'MAN', 'WOMAN')).toBe(true);
    expect(preferencesFit('WOMAN', 'MAN', 'MAN', 'MAN')).toBe(false);
    expect(preferencesFit(null, 'ANYONE', 'WOMAN', 'ANYONE')).toBe(true);
    expect(preferencesFit(null, 'ANYONE', 'WOMAN', 'MAN')).toBe(false);
  });
});
