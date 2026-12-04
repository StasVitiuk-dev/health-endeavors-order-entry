// A tiny stand-in for the dashboard's h() builder, so page modules can be rendered and clicked in plain Node tests (no browser).
// Elements are plain objects; buttons keep their click listeners so a test can press every one of them.
class FakeNode {
  constructor(tag) { this.tag = tag; this.attrs = {}; this.children = []; this.listeners = {}; this.checked = false; this._value = undefined; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; }
  addEventListener(t, f) { (this.listeners[t] = this.listeners[t] || []).push(f); }
  get value() {
    if (this._value !== undefined) return this._value;
    if (this.tag === 'select') { const sel = this.children.find(c => c.tag === 'option' && c.attrs.selected !== undefined) || this.children.find(c => c.tag === 'option'); return sel ? sel.attrs.value : ''; }
    return this.attrs.value !== undefined ? this.attrs.value : '';
  }
  set value(v) { this._value = String(v); }
}
function h(tag, attrs, ...children) {
  const el = new FakeNode(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (/^on/i.test(k) || /^srcdoc$/i.test(k)) throw new Error('h(): refused attribute ' + k);
    el.attrs[k] = v === true ? '' : String(v);
  }
  for (const c of children.flat())  /* one level, exactly like the dashboard's h() */ { if (c === false || c === null || c === undefined) continue; el.children.push(c instanceof FakeNode ? c : { text: String(c) }); }
  return el;
}
function walk(n, fn) { if (!n) return; if (n instanceof FakeNode) { fn(n); n.children.forEach(c => walk(c, fn)); } }
function textOf(n) { if (!n) return ''; if (!(n instanceof FakeNode)) return n.text || ''; return n.children.map(textOf).join(' ').replace(/\s+/g, ' ').trim(); }
function all(n, pred) { const out = []; walk(n, x => { if (!pred || pred(x)) out.push(x); }); return out; }
module.exports = { FakeNode, h, walk, textOf, all };
