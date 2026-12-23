'use strict';
(() => {
  function add(parent, tag, text, cls) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (cls) el.className = cls;
    parent.append(el);
    return el;
  }

  const textTags = new Set(['p','b','table','tr','td']);
  const mathTags = new Set(['math','mrow','mn','mi','mo','mtext','mfrac','msup','msub',
    'msubsup','msqrt','mroot','mover','munder','mtable','mtr','mtd']);
  const tokens = new Set(['mn','mi','mo','mtext']);
  const mathNS = 'http://www.w3.org/1998/Math/MathML';
  const rows = new Map([['table','tr'],['tr','td'],['mtable','mtr'],['mtr','mtd']]);
  const args = new Map([['mfrac',2],['msup',2],['msub',2],['msubsup',3],['mroot',2],
    ['mover',2],['munder',2]]);
  window.renderJinnuoLesson = (parent, item) => {
    const {number,solution:source} = item;
    const body = document.createElement('div');
    body.className = 'solution';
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
    if (!render(body,source,'',0) || !content) throw Error('Invalid lesson');
    parent.replaceChildren(body);
  };
  const gradeAssets = {"4": ["assets/cup-g4-1-773a5bcadf63aa7d.txt", "assets/cup-g4-2-e4067e408bcd1913.txt"], "5": ["assets/cup-g5-1-bdc7179deca6630f.txt", "assets/cup-g5-2-cd9dbbc29daa1bfe.txt", "assets/cup-g5-3-44c4e4e963dc481c.txt", "assets/cup-g5-4-0129db2905ffa14f.txt", "assets/cup-g5-5-31a187e60be26fbb.txt", "assets/cup-g5-6-14b33699ab46e903.txt", "assets/cup-g5-7-4d8c6e6146f042a8.txt"], "6": ["assets/cup-g6-1-2f2e6928a5dfc415.txt"], "7": ["assets/cup-g7-1-72ac6e92bf715ea5.txt", "assets/cup-g7-2-3cb4c47f4f8c15df.txt", "assets/cup-g7-3-5067d18946d6edcc.txt", "assets/cup-g7-4-9812cea1b3b72d43.txt", "assets/cup-g7-5-d7b6c1b40bd081da.txt"]};
  const loaded = new Map();
  async function fetchGrade(grade) {
    if (![4,5,6,7].includes(grade)) throw Error('Invalid grade');
    const chunks = await Promise.all(gradeAssets[grade].map(async file => {
      const response = await fetch('./'+file,{credentials:'omit',referrerPolicy:'no-referrer'});
      if (!response.ok) throw Error('Unavailable');
      return response.text();
    }));
    const {items,images} = JSON.parse(chunks.join(''));
    const restore = nodes => nodes.map(node => {
      if (typeof node === 'string') return node;
      const [tag,value] = node;
      return [tag,tag==='png' ? images[value] : restore(value)];
    });
    if (items.length !== [15,18,19,15][grade-4]) throw Error('Incomplete exam');
    return items.map(item => ({...item,solution:restore(item.solution)}));
  }
  window.loadJinnuoLessons = grade => {
    if (!loaded.has(grade)) loaded.set(grade,fetchGrade(grade).catch(error => {
      loaded.delete(grade);
      throw error;
    }));
    return loaded.get(grade);
  };

})();
