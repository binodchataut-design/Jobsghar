import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FormattedText, renderInlineRich } from '../src/lib/richText';

function renderInline(text: string): string {
  return renderToStaticMarkup(React.createElement(React.Fragment, null, ...renderInlineRich(text)));
}

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    console.error(`  FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('Running richText unit tests...');

test('bare https and http URLs render as external links', () => {
  const html = renderInline('Apply at https://jobsghar.com/apply or http://example.org/bid');
  assert.match(
    html,
    /<a href="https:\/\/jobsghar\.com\/apply" target="_blank" rel="noopener noreferrer nofollow ugc"[^>]*>https:\/\/jobsghar\.com\/apply<\/a>/
  );
  assert.match(
    html,
    /<a href="http:\/\/example\.org\/bid" target="_blank" rel="noopener noreferrer nofollow ugc"[^>]*>http:\/\/example\.org\/bid<\/a>/
  );
});

test('www URL prefixes https:// in href', () => {
  const html = renderInline('Visit www.jobsghar.com/jobs for details');
  assert.match(
    html,
    /<a href="https:\/\/www\.jobsghar\.com\/jobs" target="_blank" rel="noopener noreferrer nofollow ugc"[^>]*>www\.jobsghar\.com\/jobs<\/a>/
  );
});

test('long Google Forms URL keeps full href and shortens label', () => {
  const longUrl =
    'https://docs.google.com/forms/d/e/1FAIpQLScExampleVeryLongFormIdentifier12345/viewform';
  const html = renderInline(`Submit via ${longUrl}`);
  assert.ok(html.includes(`href="${longUrl}"`), 'full href should be preserved');
  const labelMatch = html.match(/<a [^>]*>([^<]+)<\/a>/);
  assert.ok(labelMatch, 'expected anchor element');
  assert.ok(labelMatch[1].length <= 50, `expected shortened label <= 50, got ${labelMatch[1].length}`);
  assert.ok(labelMatch[1].endsWith('...'));
});

test('markdown link renders custom label with safe external attrs', () => {
  const html = renderInline('Please [fill out the Google Form](https://forms.gle/xyz987) today.');
  assert.ok(html.includes('href="https://forms.gle/xyz987"'));
  assert.ok(html.includes('target="_blank"'));
  assert.ok(html.includes('rel="noopener noreferrer nofollow ugc"'));
  assert.ok(html.includes('>fill out the Google Form</a> today.'));
});

test('email renders as mailto link without target=_blank', () => {
  const html = renderInline('Send CV to hr@himalayanbank.com.np before Friday');
  assert.match(html, /<a href="mailto:hr@himalayanbank\.com\.np"[^>]*>hr@himalayanbank\.com\.np<\/a>/);
  assert.ok(!html.includes('target="_blank"'));
});

test('Nepal phone numbers render as tel links while dates and IDs stay plain text', () => {
  const html = renderInline(
    'Call 9841234567, +977-9801234567, or 01-4445556. Deadline 2026-12-31, BS 2083-05-07, Ref 1234567890, Short 98412345.'
  );
  assert.ok(html.includes('href="tel:9841234567"'));
  assert.ok(html.includes('href="tel:+9779801234567"'));
  assert.ok(html.includes('href="tel:014445556"'));
  assert.ok(!html.includes('tel:2026'));
  assert.ok(!html.includes('tel:2083'));
  assert.ok(!html.includes('tel:1234567890'));
  assert.ok(!html.includes('tel:98412345"'));
});

test('trailing punctuation after URL is kept outside anchor', () => {
  const html = renderInline('Apply at https://forms.gle/abc123. Or see (https://jobsghar.com/help).');
  assert.match(
    html,
    /<a href="https:\/\/forms\.gle\/abc123"[^>]*>https:\/\/forms\.gle\/abc123<\/a>\. Or see \(<a href="https:\/\/jobsghar\.com\/help"[^>]*>https:\/\/jobsghar\.com\/help<\/a>\)\./
  );
});

test('javascript: link renders as plain text without anchor tag', () => {
  const html = renderInline('Do not click [bad link](javascript:alert(1)) here');
  assert.ok(!html.includes('<a '), 'javascript: link must not render an anchor');
  assert.ok(html.includes('javascript:alert(1)'));
});

test('FormattedText renders bold, headings, and list items with rich links', () => {
  const html = renderToStaticMarkup(
    React.createElement(FormattedText, {
      text: '## Apply at www.jobsghar.com\n- **Email:** jobs@example.com\n- Call 9841000000',
      variant: 'article',
    })
  );
  assert.match(html, /<h3[^>]*>Apply at <a href="https:\/\/www\.jobsghar\.com"/);
  assert.match(html, /<strong[^>]*>Email:<\/strong> <a href="mailto:jobs@example\.com"/);
  assert.match(html, /<li[^>]*>Call <a href="tel:9841000000"/);
});

console.log(`\n${passed} tests passed.`);
