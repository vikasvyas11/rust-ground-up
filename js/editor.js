// Code editor: CodeMirror 5 when its CDN script loaded, otherwise a plain textarea.
export function createEditor(host, code, { onRun } = {}) {
  const dark = () => document.documentElement.dataset.theme === 'dark';
  if (window.CodeMirror) {
    const cm = window.CodeMirror(host, {
      value: code,
      mode: 'rust',
      lineNumbers: true,
      indentUnit: 4,
      tabSize: 4,
      indentWithTabs: false,
      matchBrackets: true,
      autoCloseBrackets: true,
      viewportMargin: Infinity,
      theme: dark() ? 'rgu-dark' : 'rgu-light',
      extraKeys: {
        'Ctrl-Enter': () => onRun?.(),
        'Cmd-Enter': () => onRun?.(),
        Tab: (c) => (c.somethingSelected() ? c.indentSelection('add') : c.replaceSelection('    ')),
      },
    });
    const obs = new MutationObserver(() => cm.setOption('theme', dark() ? 'rgu-dark' : 'rgu-light'));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    setTimeout(() => cm.refresh(), 0);
    return {
      get: () => cm.getValue(),
      set: (v) => cm.setValue(v),
      focus: () => cm.focus(),
      onChange: (fn) => cm.on('change', () => fn(cm.getValue())),
    };
  }
  const ta = document.createElement('textarea');
  ta.className = 'plain-editor';
  ta.spellcheck = false;
  ta.value = code;
  ta.rows = Math.max(8, code.split('\n').length + 2);
  ta.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const { selectionStart: s, selectionEnd: en } = ta;
      ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(en);
      ta.selectionStart = ta.selectionEnd = s + 4;
    }
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') onRun?.();
  });
  host.appendChild(ta);
  return {
    get: () => ta.value,
    set: (v) => (ta.value = v),
    focus: () => ta.focus(),
    onChange: (fn) => ta.addEventListener('input', () => fn(ta.value)),
  };
}
