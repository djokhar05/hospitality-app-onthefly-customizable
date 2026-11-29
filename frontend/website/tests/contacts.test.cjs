const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../js/app.js'), 'utf8');

function setup(initialBranding) {
  class Element {
    constructor(tag = 'div', attributes = {}) {
      this.tagName = tag;
      this.attributes = attributes;
      this.childNodes = [];
      this.hidden = false;
      this._text = '';
    }
    set textContent(value) { this._text = value; this.childNodes = []; }
    get textContent() { return this._text; }
    getAttribute(name) { return this.attributes[name] ?? null; }
    removeAttribute(name) { delete this[name]; }
    appendChild(child) { this.childNodes.push(child); }
  }
  const lists = ['phone', 'email', 'whatsapp'].map((type) =>
    new Element('p', { 'data-contact-list': type }));
  const footer = new Element();
  const float = new Element('a');
  const primary = new Element('a');
  const structured = new Element('script');
  structured.textContent = '{"mainEntity":{}}';
  const document = {
    documentElement: { style: { setProperty() {} } },
    createElement: (tag) => new Element(tag),
    querySelector: () => null,
    querySelectorAll: (selector) => ({
      '[data-contact-list]': lists,
      '[data-footer-contacts]': [footer],
      '[data-primary-phone]': [primary],
      '.whatsapp-float': [float],
      'script[data-branding-address]': [structured],
    })[selector] || [],
  };
  let branding = initialBranding;
  const $ = () => {};
  $.getJSON = () => {
    const request = {
      done(callback) { callback({ success: true, data: { branding } }); return request; },
      fail() { return request; },
    };
    return request;
  };
  const window = { location: { hostname: 'localhost', pathname: '/contact.html' } };
  vm.runInNewContext(script, { window, document, jQuery: $, $, console });
  return {
    lists, footer, float, primary, structured,
    load(value) { branding = value; window.App.loadBranding(); },
  };
}

test('renders all contacts safely and uses the first WhatsApp for the floating button', () => {
  const page = setup({});
  page.load({
    contact_phones: ['+234 800 111 1111', '+234 800 222 2222'],
    contact_emails: ['one@example.test', 'two@example.test'],
    contact_whatsapps: ['+234 800 333 3333', '+234 800 444 4444'],
  });
  assert.deepEqual(page.lists.map((list) => list.childNodes.filter((node) => node.tagName === 'a').length), [2, 2, 2]);
  assert.equal(page.footer.childNodes.length, 6);
  assert.equal(page.primary.href, 'tel:+2348001111111');
  assert.equal(page.float.href, 'https://wa.me/2348003333333');
  assert.equal(page.float.hidden, false);
  assert.deepEqual(JSON.parse(page.structured.textContent).mainEntity.email, ['one@example.test', 'two@example.test']);
});

test('empty lists remove contacts and legacy single values still render', () => {
  const page = setup({});
  page.load({ contact_phone: '+234 800 111 1111', contact_email: 'one@example.test', contact_whatsapp: '+234 800 333 3333' });
  assert.equal(page.footer.childNodes.length, 3);
  assert.equal(page.float.href, 'https://wa.me/2348003333333');

  page.load({ contact_phones: [], contact_emails: [], contact_whatsapps: [], contact_phone: '+234 800 111 1111' });
  assert.equal(page.footer.childNodes.length, 0);
  assert.equal(page.footer.textContent, 'Contact information unavailable');
  assert.equal(page.primary.href, undefined);
  assert.equal(page.float.hidden, true);
  assert.equal(JSON.parse(page.structured.textContent).mainEntity.telephone, undefined);
});

test('every page uses dynamic footer contacts instead of hard-coded numbers', () => {
  const root = path.join(__dirname, '..');
  const pages = fs.readdirSync(root).filter((name) => name.endsWith('.html')).concat('partials/_footer.html');
  for (const name of pages) {
    const html = fs.readFileSync(path.join(root, name), 'utf8');
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/);
    assert.ok(footer, `${name} has a footer`);
    assert.equal((footer[0].match(/data-footer-contacts/g) || []).length, 1, name);
    assert.doesNotMatch(footer[0], /href="(?:tel:|mailto:|https:\/\/wa\.me\/)/, name);
    const float = html.match(/<a\b[^>]*class="whatsapp-float"[^>]*>/);
    if (float) assert.match(float[0], /\bhidden\b/, name);
  }
});
