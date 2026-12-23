(() => {
  'use strict';

  const byId = id => document.getElementById(id);
  const grades = Array.from(byId('grades').children);
  const catalog = byId('catalog');
  const content = byId('content');
  const previous = byId('prev');
  const next = byId('next');
  let request = 0;
  let selected;
  let items = [];
  let current = -1;

  function message(text, retry) {
    const note = document.createElement('p');
    note.className = 'loading';
    note.setAttribute('role', retry ? 'alert' : 'status');
    note.textContent = text;
    content.replaceChildren(note);
    if (retry) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = '重新加载';
      button.addEventListener('click', retry);
      content.append(button);
    }
  }

  function show(index, navigate = false) {
    if (!items[index]) return;
    current = index;
    const item = items[index];
    Array.from(catalog.children).forEach((button, i) => {
      button.setAttribute('aria-current', String(i === index));
    });
    previous.disabled = index === 0;
    next.disabled = index === items.length - 1;
    byId('position').textContent = selected.textContent + ' · 第 ' + (index + 1) + ' / ' + items.length + ' 项';
    byId('topic').textContent = item.topic || '原题与解析';
    const number = item.number.replace(/^(\d+)/, '第 $1 题');
    byId('meta').textContent = [number, item.module, item.difficulty].filter(Boolean).join(' · ');
    content.replaceChildren();
    try {
      window.renderJinnuoLesson(content, item);
    } catch {
      message('这道题的解析暂时无法显示。', () => selectGrade(selected, index));
    }
    if (navigate) {
      byId('topic').focus({preventScroll:true});
      byId('lesson').scrollIntoView({block:'start'});
    }
  }

  async function selectGrade(button, index = 0) {
    const version = ++request;
    selected = button;
    grades.forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)));
    current = -1;
    items = [];
    previous.disabled = next.disabled = true;
    catalog.replaceChildren();
    byId('position').textContent = button.textContent;
    byId('topic').textContent = '原题与解析';
    byId('meta').textContent = '';
    message('正在加载试题…');
    try {
      const data = await window.loadJinnuoLessons(Number(button.dataset.grade));
      if (version !== request) return;
      if (!Array.isArray(data) || !data.length || !data.every(item =>
        item && typeof item.number === 'string' && item.number.trim())) {
        throw new Error('Invalid lesson catalog');
      }
      items = data;
      items.forEach(({number}, i) => {
        const entry = document.createElement('button');
        entry.type = 'button';
        entry.textContent = /^\d+$/.test(number) ? '第' + number + '题' : number;
        entry.setAttribute('aria-controls', 'lesson');
        entry.addEventListener('click', () => show(i, true));
        catalog.append(entry);
      });
      show(items[index] ? index : 0);
    } catch {
      if (version !== request) return;
      message('本年级试题暂时无法加载，请重试。', () => selectGrade(button, index));
    }
  }

  previous.addEventListener('click', () => show(current - 1, true));
  next.addEventListener('click', () => show(current + 1, true));
  grades.forEach(button => button.addEventListener('click', () => selectGrade(button)));
  selectGrade(grades[0]);
})();
