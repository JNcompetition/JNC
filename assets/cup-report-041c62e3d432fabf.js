'use strict';
(() => {
  const panel = null;
  const $ = id => document.getElementById(id);
  // Only assessed rows belong to a feedback group.
  const groups = [
    {label:'掌握', style:'good', category:'已掌握的表现', title:'做对表现'},
    {label:'未完全掌握', style:'review', category:'可能存在的问题', title:'错误可能问题'}
  ];
  const states = new Map(groups.map((group, i) => [group.label, i]));
  const modules = ['计算','几何','数论','行程','计数','组合','应用题'];
  const local = false, previewPin = null;
  const trial = $('workbookLookup');
  const standalone = !!trial, workbookMode = true, demo = true;
  const adapter = 'lookupJinnuoGradebook';
  function standaloneAllowed() {
    return standalone && !panel && !previewPin && window.top === window.self &&
      (location.protocol === 'file:' || (workbookMode && location.protocol === 'https:')) &&
      !location.search && !location.hash && !location.username && !location.password &&
      typeof window[adapter] === 'function';
  }
  const offlineSite = standalone && !workbookMode;
  function clearPhone() {
    $('phone').value = '';
    $('phoneMask').textContent = '';
  }
  const filters = Array.from($('filters').children);
  const lessons = new Map();
  const childButtons = [$('childOne'),$('childTwo')];
  const fields = $('identify').querySelector('fieldset');
  let screen = '', generation = 0, request, expires = 0, timer;
  let family = null;
  let displayed = null, viewId = 0, downloadUrl = '', breakdown = [];

  function revokeDownload() {
    if (downloadUrl) window.URL.revokeObjectURL(downloadUrl);
    downloadUrl = '';
  }

  async function exportPdf() {
    checkTime();
    const button = $('exportPdf');
    if (button.disabled || screen !== 'report' || !displayed || document.hidden) return;
    const id = viewId;
    const active = () => id === viewId && screen === 'report' && (!panel || panel.open) &&
      (offlineSite || (!document.hidden && Date.now() < expires)) && (!trial || standaloneAllowed());
    const childLabel = family ? (displayed === family[0] ? '孩子一' : '孩子二') : '';
    button.disabled = true;
    $('pdfLabel').textContent = '正在生成…';
    $('pdfStatus').textContent = '正在本机生成板块统计和逐题反馈，请保持页面打开。';
    try {
      // Never hand solution text, answer keys or illustrations to the PDF writer.
      const {award,recommendedClass,shared} = displayed;
      const items = displayed.items.map(({number,module,difficulty,topic,mastery,text}) =>
        ({number,module,difficulty,topic,mastery,text}));
      const blob = await window.createFeedbackPdf({award,recommendedClass,shared,breakdown,items},
        {childLabel, demo, active});
      if (!active()) return;
      if (!blob?.size || blob.type !== 'application/pdf') throw new Error('Empty PDF');
      revokeDownload();
      const link = document.createElement('a');
      link.download = ['金诺杯', demo && '虚构演示', childLabel, '试卷分析'].filter(Boolean).join('-') + '.pdf';
      const url = window.URL.createObjectURL(blob);
      link.href = downloadUrl = url;
      link.rel = 'noopener noreferrer';
      link.hidden = true;
      document.body.append(link);
      try { link.click(); } finally { link.remove(); }
      setTimeout(() => { if (downloadUrl === url) revokeDownload(); }, 20000);
      if (active()) $('pdfStatus').textContent = '已请求下载，请在浏览器下载列表中查看。';
    } catch {
      if (active()) {
        revokeDownload();
        $('pdfStatus').textContent = '未能生成 PDF，请在新版 Edge 或 Chrome 中重新打开并尝试导出。';
      }
    } finally {
      checkTime();
      if (active()) {
        button.disabled = false;
        $('pdfLabel').textContent = '导出 PDF';
      }
    }
  }

  function change(next) {
    screen = next;
    $('loading').hidden = next !== 'loading';
    $('unavailable').hidden = next !== 'offline';
    $('lookup').hidden = fields.disabled = next !== 'identify';
    if (trial) trial.hidden = next !== 'identify';
    $('exit').hidden = $('report').hidden = next !== 'report';
  }

  function clearReport() {
    viewId++;
    displayed = null;
    lessons.clear();
    $('lessonTools').hidden = true;
    $('lessonHint').textContent = '';
    breakdown = [];
    revokeDownload();
    $('exportPdf').disabled = true;
    $('pdfLabel').textContent = '导出 PDF';
    $('pdfStatus').replaceChildren();
    $('moduleStats').hidden = true;
    $('moduleStats').open = false;
    $('summaryTitle').textContent = '本次结果';
    for (const id of ['award','recommendedClass','overview','moduleRows','notes','questions']) {
      $(id).replaceChildren();
    }
  }

  function clearPage() {
    generation++;
    family = null;
    $('family').hidden = true;
    childButtons.forEach(button => button.setAttribute('aria-pressed','false'));
    request?.abort();
    request = null;
    clearTimeout(timer);
    expires = 0;
    $('identify').reset();
    if (previewPin) clearPin();
    if (trial) clearPhone();
    $('message').replaceChildren();
    clearReport();
    change('');
  }

  function offline() {
    clearPage();
    change('offline');
  }

  async function start(message = '') {
    clearPage();
    if (standalone) {
      if (!standaloneAllowed()) return offline();
      change('identify');
      $('message').textContent = message;
      return;
    }
    offline();
  }

  function checkTime() {
    if (trial && (screen==='report' || screen==='identify') && !standaloneAllowed()) return offline();
    if (expires && Date.now() >= expires) {
      if (previewPin) return offline();
      start(screen === 'report' ? '本次查阅已结束，报告已清空。' : '填写超时，输入已清空。');
    }
  }

  function expireSoon() {
    clearTimeout(timer);
    if (offlineSite) return;
    expires = Date.now() + 300000;
    timer = setTimeout(previewPin ? offline : checkTime, 300000);
  }

  function add(parent, tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
  }

  function filter(index) {
    filters.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    let visible = 0;
    for (const card of $('questions').children) {
      card.hidden = index !== 0 && card.dataset.group !== String(index);
      if (!card.hidden) visible++;
    }
    $('empty').hidden = visible > 0;
    $('analysisTable').hidden = visible === 0;
    lessonControls();
  }

  function visibleLessons() {
    return Array.from(lessons, ([row, details]) => row.hidden ? null : details).filter(Boolean);
  }

  function lessonControls() {
    const visible = visibleLessons();
    $('lessonTools').hidden = !visible.length;
    $('lessonHint').textContent = visible.length ? '点击题目下方的按钮查看原题与解析，图片可点开放大。' : '';
    $('toggleLessons').textContent = visible.every(d => d.open) ? '全部收起' : '全部展开';
  }
  $('toggleLessons').onclick = () => {
    const visible = visibleLessons();
    const expand = visible.some(d => !d.open);
    for (const detail of visible) detail.open = expand;
    lessonControls();
  };

  // Teacher material is a node list without attributes or URLs. Build it off-screen,
  // then attach only if the entire solution passed validation.
  const textTags = new Set(['p','b','table','tr','td']);
  const mathTags = new Set(['math','mrow','mn','mi','mo','mtext','mfrac','msup','msub',
    'msubsup','msqrt','mroot','mover','munder','mtable','mtr','mtd']);
  const tokens = new Set(['mn','mi','mo','mtext']);
  const mathNS = 'http://www.w3.org/1998/Math/MathML';
  const rows = new Map([['table','tr'],['tr','td'],['mtable','mtr'],['mtr','mtd']]);
  const args = new Map([['mfrac',2],['msup',2],['msub',2],['msubsup',3],['mroot',2],
    ['mover',2],['munder',2]]);
  function solution(card, source, row, number) {
    if (source === null) return true;
    // A null card validates the entire tree before any report is displayed.
    const details = card && document.createElement('details');
    if (details) {
      const summary = add(details, 'summary', '查看题目与解析');
      summary.setAttribute('aria-label', number + ' · 查看题目与解析');
      details.open = !lessons.size;
      details.ontoggle = lessonControls;
    }
    const body = details && add(details, 'div', '', 'solution');
    let content = false, count = 0;
    function render(target, list, parent, depth) {
      if (depth > 48 || !Array.isArray(list)) return false;
      if (args.has(parent) && list.length !== args.get(parent)) return false;
      if (rows.has(parent) && list.length === 0) return false;
      for (const node of list) {
        if (++count > 20000) return false;
        if (typeof node === 'string') {
          if (rows.has(parent) && node.trim()) return false;
          if (node.trim()) content = true;
          if (!target) continue;
          if (mathTags.has(parent) && !tokens.has(parent) && node.trim()) {
            const token = document.createElementNS(mathNS, /^[0-9]+$/.test(node) ? 'mn' : 'mtext');
            token.textContent = node;
            target.append(token);
          } else target.append(document.createTextNode(node));
          continue;
        }
        if (!Array.isArray(node) || node.length !== 2 || tokens.has(parent)) return false;
        const [tag, children] = node;
        if (rows.has(parent) && tag !== rows.get(parent)) return false;
        if (tag === 'png') {
          if (mathTags.has(parent) || typeof children !== 'string' || children.length < 60 ||
              children.length % 4 || !/^iVBORw0KGgoAAAANSUhEUg[A-Za-z0-9+/]*={0,2}$/.test(children)) return false;
          content = true;
          if (!target) continue;
          const frame = add(target, 'span', '', 'paperFrame');
          const zoom = add(frame, 'button', '', 'zoomPaper');
          zoom.type = 'button';
          zoom.setAttribute('aria-label','放大或还原图片');
          zoom.setAttribute('aria-pressed','false');
          zoom.onclick = () => {
            const large = zoom.dataset.large !== 'true';
            zoom.dataset.large = String(large);
            zoom.setAttribute('aria-pressed',String(large));
            if (!large) frame.scrollLeft = 0;
          };
          const image = document.createElement('img');
          image.alt = number + ' · 原题或解析配图';
          image.loading = 'lazy';
          image.onerror = () => {
            frame.replaceChildren();
            add(frame,'span','该图片暂时无法显示，其他内容仍可查看。','imageWarning');
          };
          image.src = 'data:image/png;base64,' + children;
          zoom.append(image);
          continue;
        }
        const math = mathTags.has(tag);
        if (!math && !textTags.has(tag)) return false;
        if (mathTags.has(parent) ? !math || tag === 'math' : math && tag !== 'math') return false;
        if ((tag === 'td' && parent !== 'tr') || (tag === 'tr' && parent !== 'table') ||
            (tag === 'mtd' && parent !== 'mtr') || (tag === 'mtr' && parent !== 'mtable')) return false;
        const child = target && (math ? document.createElementNS(mathNS, tag) : document.createElement(tag));
        if (!render(child, children, tag, depth + 1)) return false;
        if (!target) continue;
        if (tag === 'table' && child.rows.length > 1 && child.rows[0].cells.length === 1 &&
            Array.from(child.rows).slice(1).every(row => row.cells.length === 2)) {
          child.rows[0].cells[0].colSpan = 2;
        }
        target.append(child);
      }
      return true;
    }
    if (!render(body, typeof source === 'string' ? [source] : source, '', 0) || !content) return false;
    if (card) {
      lessons.set(row,details);
      card.append(details);
    }
    return true;
  }

  function validItem(item) {
    if (!item || !['number','topic','difficulty','module'].every(id => typeof item[id] === 'string') ||
        !solution(null,item.solution)) return false;
    if (item.mastery === null) return item.category === null && item.text === null;
    const group = groups[states.get(item.mastery)];
    return group && item.category === group.category && typeof item.text === 'string' && !!item.text.trim();
  }

  function summary(items, shared) {
    function countsFor(list) {
      const counts = [0,0];
      for (const item of list) counts[states.get(item.mastery)]++;
      return counts;
    }
    const assessed = items.filter(item => states.has(item.mastery));
    $('overview').hidden = assessed.length === 0;
    if (assessed.length) countsFor(assessed).forEach((count, i) => {
      const group = groups[i];
      add($('overview'), 'span', group.label + ' ' + count + ' 条', group.style);
    });
    for (const name of modules) {
      const list = assessed.filter(item => item.module === name);
      if (!list.length) continue;
      const row = add($('moduleRows'), 'tr', '');
      add(row, 'th', name).scope = 'row';
      const [good,review] = countsFor(list);
      breakdown.push({name,good,review});
      for (const value of [good,review]) add(row, 'td', value + ' 条');
    }
    $('moduleStats').hidden = !assessed.length;
    $('moduleBreakdown').hidden = $('moduleRows').children.length === 0;
    const notes = ['尚未录入的题目暂不判断，录入后更新。',
      '掌握情况仅依据本题作答判断，结果仅供参考。错误原因有多种可能性，不能据此作出确定诊断。'];
    if (shared) notes.push('同一大题下的各小题共用该大题的作答结果。');
    if (!$('moduleStats').hidden && assessed.some(item => !modules.includes(item.module))) {
      notes.push('未标注板块的反馈仅计入总数。');
    }
    $('notes').textContent = notes.join('');
  }

  function questionRow(item) {
    const i = states.get(item.mastery);
    const group = groups[i];
    const row = add($('questions'), 'tr', '', 'question');
    if (group) row.dataset.group = String(i + 1);
    add(row, 'th', item.number, 'number').scope = 'row';
    add(row, 'td', item.module || '—', 'module');
    add(row, 'td', item.difficulty, 'difficulty');
    add(row, 'td', item.topic || '—', 'topic');
    const status = add(row, 'td', '', 'mastery');
    const feedback = add(row, 'td', '', 'feedback');
    if (group) {
      add(status, 'span', item.mastery, group.style);
      add(feedback, 'strong', group.title, group.style);
      add(feedback, 'p', item.text);
    }
    solution(feedback, item.solution, row, item.number);
  }

  function projectReport(p) {
    if (!p || !Array.isArray(p.items) || !p.items.length ||
        typeof p.shared !== 'boolean' ||
        ![p.award,p.recommendedClass].every(value => value === null || typeof value === 'string')) return null;
    // Keep already generated local reports readable during the wording update.
    const current = p.items.map(item => item?.mastery === '未掌握'
      ? {...item,mastery:groups[1].label} : item);
    if (!current.every(validItem)) return null;
    // Keep only the fields needed for the two views. No query, identity or source metadata.
    const items = current.map(({number,module,difficulty,topic,mastery,text,solution}) =>
      ({number,module,difficulty,topic,mastery,text,solution}));
    return {items,shared:p.shared,award:p.award,recommendedClass:p.recommendedClass};
  }

  function showChild(p, index) {
    clearReport();
    if (family) {
      childButtons.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index)));
      $('summaryTitle').textContent = index === 0 ? '孩子一的结果' : '孩子二的结果';
    }
    for (const id of ['award','recommendedClass']) {
      const value = p[id];
      $(id).textContent = value?.trim() || '暂未公布';
      $(id).className = value?.trim() ? '' : 'unpublished';
    }
    summary(p.items, p.shared);
    p.items.forEach(questionRow);
    filter(0);
    displayed = p;
    $('exportPdf').disabled = false;
  }

  function report(data) {
    if ((document.hidden && !offlineSite) || !data || Object.keys(data).length !== 1) return offline();
    let first;
    if (Object.hasOwn(data,'report')) {
      first = projectReport(data.report);
      if (!first) return offline();
    } else {
      if (!Object.hasOwn(data,'reports') || !Array.isArray(data.reports) || data.reports.length !== 2) return offline();
      const pair = Array.from(data.reports,projectReport);
      if (!pair.every(Boolean)) return offline();
      family = pair;
      first = pair[0];
    }
    $('family').hidden = !family;
    showChild(first,0);
    change('report');
    expireSoon();
    $('summaryTitle').focus({preventScroll:true});
    (panel || window).scrollTo(0, 0);
  }

  function localLookup() {
    // Clear even if the local adapter throws synchronously. Nothing enters the network path.
    const phone = $('phone').value;
    clearPhone();
    return window[adapter](phone);
  }

  async function submit(event) {
    event.preventDefault();
    checkTime();
    if (screen !== 'identify' || request || fields.disabled || (!local && !panel && !standalone)) return;
    if (trial && (!standaloneAllowed() || document.hidden)) return offline();
    const pattern = /^1[0-9]{10}$/;
    if (!pattern.test($('phone').value)) {
      if (trial) clearPhone();
      $('message').textContent = '请输入完整的 11 位报名手机号。';
      return;
    }
    const epoch = generation;
    fields.disabled = true;
    $('message').textContent = '';
    try {
      const pending = localLookup();
      $('identify').reset();
      if (trial) clearPhone();
      const result = await pending;
      checkTime();
      if (epoch !== generation) return;
      if (standalone && result === null) return start(workbookMode ? '成绩表里没有这个号码，请核对后再查。' : '暂未查到反馈，请核实报名手机号。如仍无法查询，请联系老师。');
      report(result);
    } catch (err) {
      if (epoch !== generation) return;
      if (standalone) return start('暂时无法读取反馈，请稍后重试。');
      if (!err.cause || err.cause >= 500) return offline();
      fields.disabled = false;
      $('message').textContent = err.cause === 429 ? '尝试次数过多，请稍后再试。' :
        '暂未查到反馈，请核实报名手机号。如仍无法查询，请联系老师。';
      $('phone').focus();
    }
  }

  childButtons.forEach((button,index) => button.onclick = () => {
    checkTime();
    if (!family || screen !== 'report') return;
    if (document.hidden) return offline();
    // Switching never starts a new request or extends the original viewing window.
    showChild(family[index],index);
  });
  $('exportPdf').onclick = exportPdf;
  filters.forEach((button, index) => button.onclick = () => filter(index));
  $('identify').addEventListener('submit', submit);
  $('identify').addEventListener('input', () => {
    if (screen === 'identify' && (!trial || standaloneAllowed())) expireSoon();
  });
  $('exit').onclick = () => start('报告已清空。');
  if (trial) {
    const input = $('phone');
    input.addEventListener('input', () => {
      if (screen !== 'identify' || !standaloneAllowed() || document.hidden) return clearPhone();
      $('phoneMask').textContent = '●'.repeat(Math.min(11,input.value.length));
    });
    for (const type of ['copy','cut','dragstart']) {
      input.addEventListener(type, event => event.preventDefault());
    }
    function leaveTrial() {
      if (offlineSite) return;
      clearPhone();
      checkTime();
      if (screen === 'report' || (screen === 'identify' && fields.disabled)) {
        start('已离开页面，本次查询内容已清空。');
      }
    }
    window.addEventListener('blur', leaveTrial);
    window.addEventListener('focus', checkTime);
    document.addEventListener('visibilitychange', () => document.hidden ? leaveTrial() : checkTime());
    window.addEventListener('hashchange', offline);
    window.addEventListener('popstate', offline);
    window.addEventListener('pagehide', offline);
    window.addEventListener('pageshow', event => { if (event.persisted) offline(); });
    start();
    return;
  }
  offline();
})();
