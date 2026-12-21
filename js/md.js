// A small Markdown renderer for lesson text, with a Rust highlighter.
// Supports: #/##/### headings, paragraphs, **bold**, *italic*, `code`, [links](url),
// - and 1. lists, ```rust fenced code```, > callouts (💡 tip, ⚠️ warning, 🐍 Python, 🧠 science),
// and [[viz:name]] placeholders that the app swaps for interactive widgets.

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const KW = /\b(as|async|await|break|const|continue|crate|dyn|else|enum|extern|false|fn|for|if|impl|in|let|loop|match|mod|move|mut|pub|ref|return|self|Self|static|struct|super|trait|true|type|unsafe|use|where|while)\b/g;
const TY = /\b(i8|i16|i32|i64|i128|isize|u8|u16|u32|u64|u128|usize|f32|f64|bool|char|str|String|Vec|Option|Result|Some|None|Ok|Err|Box|Rc|Arc|RefCell|Mutex|HashMap|HashSet)\b/g;

export function highlightRust(code) {
  // Tokenise strings and comments first so keywords inside them stay plain.
  const out = [];
  const re = /(\/\/[^\n]*)|("(?:\\.|[^"\\])*")|('(?:\\.|[^'\\])'(?!\w))|('[a-z_]+\b)|([^"'/]+|\/(?!\/)|')/g;
  let m;
  while ((m = re.exec(code))) {
    if (m[1]) out.push(`<span class="tok-c">${esc(m[1])}</span>`);
    else if (m[2]) out.push(`<span class="tok-s">${esc(m[2])}</span>`);
    else if (m[3]) out.push(`<span class="tok-s">${esc(m[3])}</span>`);
    else if (m[4]) out.push(`<span class="tok-l">${esc(m[4])}</span>`);
    else {
      let t = esc(m[0]);
      t = t
        .replace(/\b(\d[\d_]*(?:\.\d+)?(?:[iuf](?:8|16|32|64|128|size))?)\b/g, '<span class="tok-n">$1</span>')
        .replace(KW, '<span class="tok-k">$1</span>')
        .replace(TY, '<span class="tok-t">$1</span>')
        .replace(/\b([a-z_][a-z0-9_]*!)/g, '<span class="tok-m">$1</span>');
      out.push(t);
    }
  }
  return out.join('');
}

function inline(s) {
  return esc(s)
    .replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

const CALLOUTS = { '💡': 'tip', '⚠️': 'warn', '🐍': 'py', '🧠': 'sci', '🦀': 'crab', '❓': 'ask' };

export function renderMarkdown(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const html = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const lang = (line.slice(3).trim() || 'rust').split(',')[0]; // "rust,check" blocks are compiled in CI
      const buf = [];
      i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      const code = buf.join('\n');
      const body = lang === 'rust' ? highlightRust(code) : esc(code);
      html.push(`<div class="codeblock" data-lang="${lang}"><button class="copy" data-copy>Copy</button><pre><code>${body}</code></pre></div>`);
      continue;
    }
    const viz = line.match(/^\[\[viz:([\w-]+)\]\]$/);
    if (viz) { html.push(`<div class="viz-slot" data-viz="${viz[1]}"></div>`); i++; continue; }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { const n = Math.min(4, h[1].length + 1); html.push(`<h${n}>${inline(h[2])}</h${n}>`); i++; continue; }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      const first = buf[0] || '';
      const icon = Object.keys(CALLOUTS).find((k) => first.startsWith(k));
      const kind = icon ? CALLOUTS[icon] : 'note';
      if (icon) buf[0] = first.slice(icon.length).trim();
      html.push(`<aside class="callout callout-${kind}">${icon ? `<span class="callout-icon">${icon}</span>` : ''}<div>${renderMarkdown(buf.join('\n'))}</div></aside>`);
      continue;
    }
    if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items = [];
      while (i < lines.length && (/^\s*[-*]\s+/.test(lines[i]) || /^\s*\d+\.\s+/.test(lines[i]))) {
        items.push(`<li>${inline(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ''))}</li>`);
        i++;
      }
      html.push(ordered ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
      continue;
    }
    if (/^\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) rows.push(lines[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(rows[0]);
      const body = rows.slice(2).map(cells);
      html.push(`<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#|>|\s*[-*]\s|\s*\d+\.\s|\[\[|\|)/.test(lines[i])) buf.push(lines[i++]);
    if (buf.length) html.push(`<p>${inline(buf.join(' '))}</p>`);
    else i++;
  }
  return html.join('\n');
}
