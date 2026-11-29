const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const website = path.resolve(__dirname, '..');
const expected = [
  'index.html',
  'about.html',
  'flats.html',
  'facilities.html',
  'services.html',
  'gallery.html',
  'testimonials.html',
  'faqs.html',
  'my-tracking.html',
  'booking.html',
  'contact.html',
];
const pages = fs.readdirSync(website)
  .filter((name) => name.endsWith('.html'))
  .concat('partials/_footer.html');

test('every footer links to all main pages exactly once in the same order', () => {
  for (const page of pages) {
    const html = fs.readFileSync(path.join(website, page), 'utf8');
    const footer = html.match(/<footer\b[\s\S]*?<\/footer>/);
    assert.ok(footer, `${page} has a footer`);
    const nav = footer[0].match(/<ul class="nav flex-column fw-500">[\s\S]*?<\/ul>/);
    assert.ok(nav, `${page} has footer navigation`);
    const links = [...nav[0].matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(links, expected, page);
  }
  for (const link of expected) {
    assert.ok(fs.existsSync(path.join(website, link)), `${link} exists`);
  }
});
