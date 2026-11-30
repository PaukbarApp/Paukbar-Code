import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown, escapeHtml } from '../../src/logic/markdown.js';

test('renderMarkdown escapes html', () => {
  const out = renderMarkdown('<img src=x onerror=alert(1)> & "q"');
  assert.ok(out.includes('&lt;img'));
  assert.ok(!out.includes('<img'));
  assert.ok(out.includes('&amp;'));
});
test('bold and code', () => {
  assert.ok(renderMarkdown('**Schritt 1:** los').includes('<strong>Schritt 1:</strong> los'));
  assert.ok(renderMarkdown('nutze `MsgBox`').includes('<code>MsgBox</code>'));
});
test('powers become superscripts and dollar signs vanish', () => {
  assert.ok(renderMarkdown('$f(x) = x^3 - 2x^2$').includes('f(x) = x³ - 2x²'));
  assert.ok(renderMarkdown('(x+1)^2').includes('(x+1)²'));
});
test('lists, paragraphs and headings', () => {
  const out = renderMarkdown('### Plan\nIntro\n\n- eins\n- zwei\n\n1. a\n2. b');
  assert.ok(out.includes('<h4>Plan</h4>'));
  assert.ok(out.includes('<ul><li>eins</li><li>zwei</li></ul>'));
  assert.ok(out.includes('<ol><li>a</li><li>b</li></ol>'));
  assert.ok(out.includes('<p>Intro</p>'));
});
test('line breaks inside a paragraph', () => {
  assert.equal(renderMarkdown('a\nb'), '<p>a<br>b</p>');
});
test('escapeHtml covers quotes', () => {
  assert.equal(escapeHtml(`<a href="x">'`), '&lt;a href=&quot;x&quot;&gt;&#39;');
});
test('numbers stay on one line with their unit', () => {
  assert.ok(renderMarkdown('von 4 % auf 5 € und 3 ME').includes('4 % auf 5 € und 3 ME'));
});
