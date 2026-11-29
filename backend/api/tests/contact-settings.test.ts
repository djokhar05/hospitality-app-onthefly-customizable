import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeContactSettings } from '../lib/validators';

test('contact lists are trimmed and keep legacy primary contacts in sync', () => {
  const result = normalizeContactSettings({
    contact_phones: [' +234 800 123 4567 ', '+234 800 987 6543'],
    contact_emails: [' first@example.test ', 'second@example.test'],
    contact_whatsapps: ['+234 800 123 4567', '+234 800 987 6543'],
    contact_phone: 'old number',
    site_name: 'Hotel',
  });
  assert.equal(result.success, true);
  if (!result.success) return;
  assert.deepEqual(result.data.contact_phones, ['+234 800 123 4567', '+234 800 987 6543']);
  assert.equal(result.data.contact_phone, '+234 800 123 4567');
  assert.equal(result.data.contact_email, 'first@example.test');
  assert.equal(result.data.contact_whatsapp, '+234 800 123 4567');
  assert.equal(result.data.site_name, 'Hotel');
});

test('removing all contacts clears legacy values without changing unrelated legacy settings', () => {
  const result = normalizeContactSettings({
    contact_phones: [],
    contact_emails: [],
    contact_whatsapps: [],
    contact_phone: 'old',
    contact_email: 'old',
    contact_whatsapp: 'old',
  });
  assert.equal(result.success, true);
  if (!result.success) return;
  assert.equal(result.data.contact_phone, '');
  assert.equal(result.data.contact_email, '');
  assert.equal(result.data.contact_whatsapp, '');
  const legacy = normalizeContactSettings({ contact_phone: '+234 800 123 4567' });
  assert.equal(legacy.success, true);
  if (legacy.success) assert.equal(legacy.data.contact_phone, '+234 800 123 4567');
});

test('invalid or empty contact entries are rejected before saving', () => {
  for (const settings of [
    { contact_phones: [''] },
    { contact_whatsapps: ['not a number'] },
    { contact_emails: ['not-an-email'] },
    { contact_phones: 'not an array' },
  ]) {
    assert.equal(normalizeContactSettings(settings).success, false);
  }
});
