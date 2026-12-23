/* 页面交互。所有资源保存在本地，搜索不会向第三方发送内容。 */
(function () {
  const byId = id => document.getElementById(id);
  const menu = byId("menuBtn");
  const nav = byId("navigation");
  const links = Array.from(nav.querySelectorAll("a"));
  const sections = [...document.querySelectorAll("section[data-filter]")];
  const resources = byId("resources");
  const top = byId("backTop");
  const q = byId("q");
  const grade = byId("grade");
  const panel = byId("contactPanel");
  const header = document.querySelector(".topbar");
  const compact = window.matchMedia("(max-width:1023.99px)");

  // 本地文件和隐私模式可能无法使用存储，开关仍可在当前页内生效。
  const root = document.documentElement;
  const themeToggle = byId("themeToggle");
  const motionToggle = byId("motionToggle");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const pointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  function preference(key, value) {
    try {
      if (value === undefined) return localStorage.getItem("jinnuo." + key);
      localStorage.setItem("jinnuo." + key, value);
    } catch { /* 存储被禁用时使用页面当前状态 */ }
  }
  function announce(button, label) {
    button.title = label;
    button.setAttribute("aria-label", label);
  }
  function theme(light) {
    root.dataset.theme = light ? "light" : "dark";
    announce(themeToggle, light ? "切换到夜晚（深色模式）" : "切换到白天（浅色模式）");
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", light ? "#f3f7ff" : "#060e22");
  }
  function motion(paused) {
    root.dataset.motion = paused ? "off" : "on";
    announce(motionToggle, paused ? "播放页面动效" : "暂停页面动效");
  }
  theme(preference("theme") === "light");
  motion(preference("motion") === "off");
  themeToggle.addEventListener("click", () => {
    theme(root.dataset.theme !== "light");
    preference("theme", root.dataset.theme);
  });
  motionToggle.addEventListener("click", () => {
    motion(root.dataset.motion !== "off");
    preference("motion", root.dataset.motion);
  });

  // 只计算当前卡片的光斑位置，并合并同一帧内的指针事件。
  let glowFrame = 0;
  let hovered;
  resources.addEventListener("pointermove", e => {
    if (!pointer.matches || reduce.matches || root.dataset.motion === "off" || e.pointerType === "touch") return;
    const card = e.target.closest(".card,.lab-item");
    if (!card) return;
    hovered = {card, x:e.clientX, y:e.clientY};
    if (glowFrame) return;
    glowFrame = requestAnimationFrame(() => {
      glowFrame = 0;
      const {card, x, y} = hovered;
      const bounds = card.getBoundingClientRect();
      const dx = x - bounds.left, dy = y - bounds.top;
      card.style.setProperty("--px", dx + "px");
      card.style.setProperty("--py", dy + "px");
        if (bounds.width && bounds.height) {
          const factor = card.closest("#race") ? 1 : .55;
          card.style.setProperty("--tilt-x", (0.5 - dy / bounds.height) * 8 * factor + "deg");
          card.style.setProperty("--tilt-y", (dx / bounds.width - 0.5) * 10 * factor + "deg");
      }
    });
  });

  function toggleMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "关闭导航" : "打开导航");
  }
  function isOpen() {
    return menu.getAttribute("aria-expanded") === "true";
  }
  menu.addEventListener("click", () => toggleMenu(!isOpen()));
  for (const type of ["click", "focusin"]) {
    document.addEventListener(type, e => {
      if (isOpen() && !nav.contains(e.target) && !menu.contains(e.target)) toggleMenu(false);
    });
  }
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && isOpen()) {
      toggleMenu(false);
      menu.focus();
    }
  });
  window.addEventListener("resize", () => {
    if (!compact.matches) toggleMenu(false);
    updateCurrent();
  });

  document.querySelectorAll("[data-contact]").forEach(button => {
    button.addEventListener("click", () => {
      toggleMenu(false);
      if (panel.showModal) panel.showModal();
      else panel.setAttribute("open", "");
    });
  });
  byId("closePanel").addEventListener("click", () => {
    if (panel.close) panel.close();
    else panel.removeAttribute("open");
  });
  panel.addEventListener("click", e => {
    if (e.target !== panel) return;
    const box = panel.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) panel.close();
  });

  // 标题、别名和条目共同参与匹配。兼容全角字母、数字与中英文空格。
  const aliases = {
    lab: "互动教学动画 可视化 互动实验",
    race: "五大学科竞赛 学科竞赛",
    cup: "赛事报名 国际比赛",
    path: "升学招生",
    paper: "丘班测试",
    test: "历年试卷 真题下载 百度网盘",
    game: "思维游戏",
    tool: "学习工具",
    ai: "人工智能 大模型"
  };
  const numbers = ["零","一","二","三","四","五","六","七","八","九","十","十一","十二"];
  function normalize(text) {
    return text.normalize("NFKC").toLowerCase().replace(/[\s·]+/g, "")
      .replace(/(十一|十二|[一二三四五六七八九十])年级/g, (_, n) => numbers.indexOf(n) + "年级");
  }
  const groups = sections.map(section => {
    const category = normalize(section.querySelector("h2").textContent + (aliases[section.id] || ""));
    const blocks = [...section.querySelectorAll("[data-module],[data-experiments]")].map(host => {
      const items = [...host.querySelectorAll("a,button[data-lab]")].filter(link =>
        !link.classList.contains("cup-feedback")).map(link => {
        const el = link.closest(".cup-with-feedback") || link;
        const tag = el.dataset.grades ? el.dataset.grades + " 年级" : el.querySelector(".tag")?.textContent || "";
        const grades = tag.match(/(\d+)\s*[–—-]\s*(\d+)\s*年级/);
        const lower = tag.match(/(\d+)\s*年级及以下/);
        const higher = tag.match(/(\d+)\s*年级\s*\+/);
        const exact = tag.match(/^(\d+)\s*年级$/);
        const min = Number(grades?.[1] || higher?.[1] || exact?.[1] || (lower ? 1 : 0));
        const max = Number(grades?.[2] || lower?.[1] || exact?.[1] || (higher ? 12 : 0));
        return {el, min, max, text: normalize(el.textContent + (el.dataset.keys || ""))};
      });
      return {host, items};
    });
    return {section, category, blocks};
  });
  function search() {
    const value = q.value.trim();
    const normalized = normalize(value);
    const gradeWord = normalized.match(/(\d{1,2})年级/);
    const term = normalized.replace(/\d{1,2}年级/, "");
    const words = value.toLowerCase().split(/\s+/).map(normalize).filter(Boolean);
    const filtered = !!(value || grade.value);
    let count = 0;
    for (const {section, category, blocks} of groups) {
      const start = count;
      const matchAll = !term || category.includes(term);
      for (const {host, items} of blocks) {
        const before = count;
        for (const {el, text, min, max} of items) {
          const fits = n => min > 0 && min <= n && n <= max;
          const hit = (!grade.value || fits(+grade.value)) && (!gradeWord || fits(+gradeWord[1])) &&
            (matchAll || text.includes(term) ||
            (words.length > 1 && words.every(w => category.includes(w) || text.includes(w))));
          el.hidden = !hit;
          if (hit) count++;
        }
        host.hidden = before === count;
        host.classList.toggle("filtered", count - before !== items.length);
        host.classList.toggle("single", filtered && count - before === 1);
      }
      section.hidden = start === count;
    }
    byId("clearSearch").hidden = !q.value;
    byId("results").hidden = !filtered;
    byId("summary").textContent = (grade.value ? grade.value+" 年级 · " : "") + (count ? "找到 " + count + " 个相关资源" : "未找到匹配项，请调整年级或关键词。");
    updateCurrent();
  }
  function reset() {
    if (!q.value && !grade.value) return;
    grade.value = "";
    q.value = "";
    search();
  }
  function showResults() {
    search();
    q.blur();
    resources.focus({preventScroll:true});
    resources.scrollIntoView({block:"start"});
  }
  q.addEventListener("input", e => { if (!e.isComposing) search(); });
  q.addEventListener("compositionend", search);
  byId("searchForm").addEventListener("submit", e => {e.preventDefault();showResults();});
  grade.addEventListener("change", showResults);
  byId("clearSearch").addEventListener("click", () => {q.value = "";search();q.focus();});
  byId("showAll").addEventListener("click", () => {reset();showResults();});
  document.querySelectorAll(".popular button").forEach(button => {
    button.addEventListener("click", () => {q.value = button.textContent;showResults();});
  });

  // 导航跳转必须先恢复被搜索隐藏的目标板块。
  let selected = "";
  let pending = false;
  function updateCurrent() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      const visible = sections.filter(s => !s.hidden);
      const headerHeight = header.offsetHeight;
      let current = visible[0]?.id || "";
      for (const s of visible) {
        if (s.getBoundingClientRect().top <= headerHeight + 26) current = s.id;
      }
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 3) {
        current = visible[visible.length - 1]?.id || "";
      }
      if (selected !== current) {
        selected = current;
        for (const a of links) {
          if (a.hash === "#" + current) a.setAttribute("aria-current", "location");
          else a.removeAttribute("aria-current");
        }
      }
      top.hidden = window.scrollY < window.innerHeight;
    });
  }
  for (const a of [...links, document.querySelector(".brand"),document.querySelector(".lab-link")]) {
    a.addEventListener("click", () => {toggleMenu(false);reset();});
  }
  window.addEventListener("hashchange", () => {
    const target = sections.find(s => "#" + s.id === location.hash);
    if (target?.hidden) {reset();target.scrollIntoView();}
    updateCurrent();
  });
  window.addEventListener("pageshow", search);
  window.addEventListener("scroll", updateCurrent, {passive:true});
  // 单文件预览和公开静态站点都不接收家长的信息。
  for (const button of document.querySelectorAll("#cup .cup-feedback")) {
    if (button.tagName === "A") continue;
    button.addEventListener("click", () => {
      const preview = location.protocol === "file:" && document.getElementById("offlineCup");
      if (preview) {
        preview.showModal();
        return;
      }
      if (location.protocol === "file:" && document.body.dataset.localCup) {
        location.assign(document.body.dataset.localCup);
        return;
      }
      if (location.protocol === "http:" && location.hostname === "127.0.0.1" && location.port) {
        location.assign("./feedback.html");
        return;
      }
      button.parentElement.querySelector(".cup-feedback-note").textContent =
          "试卷分析目前只提供本机虚构数据演示，公开网页不开放个人查询。";
    });
  }
  // 只对给出完整起止时间和时区的场次计时，不猜测通知中的年份。
  const clocks = [...document.querySelectorAll(".cup-clock")].map(el => ({
    el,start:Date.parse(el.dataset.start),end:Date.parse(el.dataset.end)
  })).filter(({start,end}) => Number.isFinite(start) && end>start);
  let timer;
  function countdown() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = Date.now();
    let pending = false;
    for (const {el,start,end} of clocks) {
      const sec = Math.ceil((start-now)/1000);
      const pad = n => String(n).padStart(2,"0");
      el.hidden = false;
      el.classList.toggle("finished", now>=end);
      if (now>=end) el.textContent = "本场已结束";
      else if (now>=start) el.textContent = "比赛进行中";
      else el.textContent = "距开赛 " + (sec>=86400 ? Math.floor(sec/86400)+" 天 " : "") +
        [Math.floor(sec/3600)%24,Math.floor(sec/60)%60,sec%60].map(pad).join(":");
      if (now<end) pending = true;
    }
    if (pending) timer = setTimeout(countdown,1005-now%1000);
  }
  document.addEventListener("visibilitychange",countdown);
  countdown();
  search();
})();
/* 正交相机的视线与球面相交。球轴、纬度、光照仅在尺寸改变时计算。
   地表和云层源自 three.js 的行星示例贴图，文件来源见部署说明。 */
(function () {
  const canvas = document.getElementById("globe");
  const surface = document.getElementById("earthSurface");
  const clouds = document.getElementById("earthVapor");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const W = 1440, H = 720, turn = 2*Math.PI;
  let size, normals, image, surfaceRGB, vapor, ready = false;
  let savedTime = 0, savedDay = false, last = -1;
  function texture(img) {
    const plain = document.createElement("canvas");
    plain.width = W; plain.height = H;
    const paint = plain.getContext("2d",{willReadFrequently:true});
    paint.drawImage(img,0,0,W,H);
    return paint.getImageData(0,0,W,H).data;
  }
  function resize() {
    const width = canvas.clientWidth;
    if (!width) return;
    const n = Math.min(width <= 170 ? 244 : 384, Math.ceil(width * Math.min(2,Math.max(1.15,devicePixelRatio))));
    if (n === size) return;
    size = canvas.width = canvas.height = n;
    image = ctx.createImageData(n,n);
    normals = new Float32Array(n*n*6);
    const tilt = .31, latitude = .37;
    const c = Math.cos(tilt),s = Math.sin(tilt),h = Math.sin(latitude),k = Math.cos(latitude);
    for (let j=0, i=0; j<n; j++) {
      const y = 1-(j+.5)*2/n;
      for (let a=0; a<n; a++,i+=6) {
        const x = (a+.5)*2/n-1, zz = 1-x*x-y*y;
        if (zz<=0) { normals[i]=-1; continue; }
        const z = Math.sqrt(zz);
        const east = c*x-s*y, north = s*x+c*y;
        const lat = Math.asin(Math.min(1,Math.max(-1,k*north+h*z)));
        const lon = Math.atan2(east,k*z-h*north);
        normals[i] = (lon/turn+.5)*W;
        normals[i+1] = Math.max(0,Math.min(H-1,Math.floor((.5-lat/Math.PI)*H)))*W;
        const diffuse = Math.max(0,-.68*x+.49*y+.55*z);
        normals[i+2] = .15 + .98*Math.pow(diffuse,.68);
        normals[i+3] = (1-z)**2 * (.62+diffuse*.66);
        normals[i+4] = Math.pow(Math.max(0,-.38*x+.28*y+.88*z),44);
        normals[i+5] = 255*Math.min(1,zz*n*.26);
      }
    }
    last = -1;
    render(savedTime,savedDay);
  }

  // 单独双击未打包的 index.html 时，部分浏览器禁止读取本地像素。
  // 该环境改为按经纬线分片投影，仍然让地表转动，无需网络权限。
  let fallbackMap;
  function projectBands(map,offset,r,count) {
    const w = map.naturalWidth || map.width, h = map.naturalHeight || map.height, step = Math.PI/count, sw = w/(2*count);
    for (let row=0;row<count;row++) {
      const b = row*step-Math.PI/2, a = b+step;
      const y = Math.sin(b)*r, dh = (Math.sin(a)-Math.sin(b))*r+1;
      const span = r*Math.cos((a+b)/2);
      for (let col=0;col<count;col++) {
        const l = col*step-Math.PI/2, x = span*Math.sin(l);
        const dw = span*Math.sin(l+step)-x+1;
        const sx = w*((.75+col/(2*count)+offset)%1);
        const first = Math.min(sw,w-sx);
        ctx.drawImage(map,sx,h*row/count,first,h/count,x,y,dw*first/sw,dh);
        if (first<sw) ctx.drawImage(map,0,h*row/count,sw-first,h/count,x+dw*first/sw,y,dw*(1-first/sw),dh);
      }
    }
  }
  function drawBands(offset,air,day) {
    const r = size/2;
    ctx.save();
    ctx.translate(r,r);
    ctx.beginPath();ctx.arc(0,0,r,0,turn);ctx.clip();
    ctx.rotate(.31);
    ctx.fillStyle = "#125caa";ctx.fillRect(-r,-r,size,size);
    const count = size < 245 ? 20 : 32;
    // 先把云层和地表合成，再投影一次，避免相邻分片边缘重复叠亮。
    if (clouds.naturalWidth) {
      if (!fallbackMap) {
        const buffer = document.createElement("canvas");
        buffer.width = 1024;buffer.height = 512;
        fallbackMap = buffer.getContext("2d");
      }
      const map = fallbackMap, x = (offset-air)*1024;
      map.drawImage(surface,0,0,1024,512);
      map.save();
      map.globalCompositeOperation = "screen";
      map.globalAlpha = .76;
      map.drawImage(clouds,x,0,1024,512);
      map.drawImage(clouds,x+(x<0 ? 1024 : -1024),0,1024,512);
      map.restore();
    }
    projectBands(fallbackMap?.canvas || surface,offset,r,count);
    const light = ctx.createRadialGradient(-.48*r,-.5*r,0,0,0,r);
    light.addColorStop(0,day ? "#c2fbff70" : "#c2fbff52");
    light.addColorStop(.51,day ? "#109bff54" : "#0079ff3b");
    light.addColorStop(.92,day ? "#001b5445" : "#00092895");light.addColorStop(1,"#52dfffcc");
    ctx.fillStyle = light;ctx.fillRect(-r,-r,size,size);
    ctx.restore();
  }

  function render(time,day) {
    savedTime=time;
    const changed = day!==savedDay;
    savedDay=day;
    if (!size || !ready || (!changed && time-last<(size<245 ? .064 : .045))) return;
    last=time;
    const offset = (.5+108/360-(time/78)%1+1)%1;
    const air = (offset+1-(time/1400)%1)%1;
    if (!surfaceRGB) {drawBands(offset,air,day);return;}
    // 经度缓存已从本初子午线平移了半幅贴图，抵消它以便初始镜头对准东亚。
    const u = ((offset+.5)%1)*W, v = ((air+.5)%1)*W;
    const dst = image.data, a = normals, pixels = surfaceRGB;
    for(let p=0,i=0; p<dst.length; p+=4,i+=6) {
      if (a[i]<0) continue;
      let lon = a[i]+u, airLon = a[i]+v;
      if (lon>=W) lon-=W;
      if (airLon>=W) airLon-=W;
      const x = lon|0, fraction = lon-x;
      const src = 4*(a[i+1]+x), next = src+(x===W-1 ? 4-4*W : 4);
      const red = pixels[src]+fraction*(pixels[next]-pixels[src]);
      const green = pixels[src+1]+fraction*(pixels[next+1]-pixels[src+1]);
      const blue = pixels[src+2]+fraction*(pixels[next+2]-pixels[src+2]);
      const cloud = vapor ? vapor[(a[i+1]+(airLon|0))*4]/285 : 0;
      const ocean = Math.max(0,Math.min(1,(blue-red-3)/20))*(1-cloud);
      const direct = a[i+2] + (day ? .19 : 0);
      const rim = a[i+3], glint = a[i+4]*ocean;
      const base = direct*(1-cloud);
      const haze = direct*cloud*240;
      dst[p]   = (red*1.08-14*ocean)*base + haze + 62*rim + 95*glint + 3;
      dst[p+1] = (green*1.19+23*ocean)*base + haze + 191*rim + 128*glint + 12;
      dst[p+2] = (blue*1.32+85*ocean)*base + haze + 226*rim + 150*glint + 34;
      dst[p+3] = a[i+5];
    }
    ctx.putImageData(image,0,0);
  }
  window.JNGlobe = { render };
  function init() {
    if (!surface.naturalWidth) return;
    try {
      surfaceRGB = texture(surface);
      if (clouds.naturalWidth) vapor = texture(clouds);
    } catch { /* file: 下使用独立的分片路径 */ }
    ready = true;
    last = -1;
    resize();
    render(savedTime,document.documentElement.dataset.theme==="light");
    canvas.classList.add("painted");
  }
  const loaded = img => new Promise(resolve => {
    if (img.complete) resolve();
    else { img.addEventListener("load",resolve,{once:true}); img.addEventListener("error",resolve,{once:true}); }
  });
  Promise.all([loaded(surface),loaded(clouds)]).then(init);
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener("resize",resize);
})();

/*! Planet textures adapted from three.js examples/textures/planets/
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
/* 星图和地球使用同一时钟，离屏时一起停绘。 */
(function () {
  const hero = document.querySelector(".hero");
  const sky = hero.querySelector(".world");
  const horizon = hero.querySelector(".horizon");
  const canvas = document.getElementById("starfield");
  const ctx = canvas.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  let visible = true, playing = false, frame = 0, last = 0, time = 0;

  function sync() {
    hero.classList.toggle("offstage", document.hidden || !visible);
    playing = !!ctx && !document.hidden && visible && !reduce.matches &&
      document.documentElement.dataset.motion === "on";
    if (!playing) {
      cancelAnimationFrame(frame);
      frame = last = 0;
      cursor = burst = null;
    } else if (!frame) {
      frame = requestAnimationFrame(tick);
    }
  }
  let cursor = null, burst = null;
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(hero);
  }
  document.addEventListener("visibilitychange", sync);
  if (!ctx) return;

  const tau = Math.PI * 2;
  const {sin, cos} = Math;
  const ice = "#83e4ff", gold = "#ffd389";
  const colors = {math:"#81bfff", physics:"#d4a5ff", chemistry:"#5af5d7", biology:"#ff94c3", computing:"#ffc071"};
  let width, height, small, scale, ox, oy, stars;
  let over = "", focused = "", subject = "", changed = -1;
  let shiftX = 0, shiftY = 0;

  // 复用一张柔光贴图，避免给每颗星反复创建模糊滤镜和渐变。
  const glow = document.createElement("canvas");
  glow.width = glow.height = 64;
  const g = glow.getContext("2d");
  const fade = g.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0, "#efffff");
  fade.addColorStop(.21, "#6adcff8c");
  fade.addColorStop(1, "#348aff00");
  g.fillStyle = fade;
  g.fillRect(0,0,64,64);

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    if (!width || !height) return;
    small = width <= 768;
    if (small) {
      horizon.style.removeProperty("transform");
      sky.style.removeProperty("translate");
    }
    const image = sky.getBoundingClientRect();
    const res = Math.min(devicePixelRatio || 1, small ? 1.25 : 1.6, Math.sqrt(1500000 / (width * height)));
    canvas.width = Math.round(width * res);
    canvas.height = Math.round(height * res);
    ctx.setTransform(res,0,0,res,0,0);
    ctx.lineCap = ctx.lineJoin = "round";
    scale = image.width / 330;
    // 使用布局中心，避免窗口缩放时把上一帧视差再算一遍。
    ox = image.left - rect.left + image.width / 2 - (small ? 0 : shiftX*.42);
    oy = image.top - rect.top + image.height / 2 - (small ? 0 : shiftY*.55);
    // 固定星位，窗口变化时保留同一片天空。
    let seed = 42;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    const count = Math.min(small ? 38 : 165, Math.round(width * height / 3000));
    stars = Array.from({length:count}, () => ({
      x:random() * width, y:random() * height, depth:random(), phase:random() * tau
    }));
    draw();
  }

  function star(x, y, size, color, alpha) {
    ctx.globalAlpha = alpha;
    if (size > 1.2) {
      ctx.globalAlpha = alpha * Math.min(.76,(size-1.2)*2);
      ctx.drawImage(glow,x-size*4,y-size*4,size*8,size*8);
      ctx.globalAlpha = alpha;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x,y,size,0,tau);
    ctx.fill();
  }
  function line(x, y, u, v, color, alpha, weight = 1) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = weight;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(u,v);
    ctx.stroke();
  }

  // 用正二十面体的顶点和棱绘制缓慢旋转的几何星座。
  const phi = (1 + Math.sqrt(5)) / 2;
  const vertices = [], edges = [];
  for (const a of [-1,1]) for (const b of [-phi,phi]) {
    vertices.push([0,a,b], [a,b,0], [b,0,a]);
  }
  vertices.forEach(([x,y,z],i) => vertices.forEach(([u,v,w],j) => {
    if (i < j && Math.hypot(x-u,y-v,z-w) < 2.01) edges.push([i,j]);
  }));
  function crystal(x, y, radius, color) {
    const a = time * .21 + .48 + shiftX * .025, b = .42 + shiftY * .02;
    const points = vertices.map(([u,v,w]) => {
      const z = u*sin(a) + w*cos(a);
      const depth = v*sin(b) + z*cos(b);
      const k = radius / (2 - depth * .15);
      return [x + (u*cos(a)-w*sin(a))*k, y + (v*cos(b)-z*sin(b))*k, depth];
    });
    for (const [i,j] of edges) {
      const [u,v,d] = points[i], [s,t,e] = points[j];
      line(u,v,s,t,color,.36+(d+e)*.085,.88);
    }
    for (const [u,v,d] of points) star(u,v,1.54+d*.44,d>1 ? "#fff" : color,.7+d*.15);
  }

  // 各学科共用线段与星点。坐标以图形半径为单位。
  const paths = {
    math: [
      [[-.91,-.32],[-.69,-.57],[-.35,-.6],[.39,-.6],[.86,-.6]],
      [[-.35,-.6],[-.39,.15],[-.47,.56],[-.62,.68]],
      [[.39,-.6],[.28,.38],[.37,.64],[.6,.62],[.74,.46]]
    ],
    chemistry: [
      [[-.32,-.8],[-.2,-.8],[-.2,-.2],[-.77,.65],[-.69,.78],[.69,.78],[.77,.65],[.2,-.2],[.2,-.8],[.32,-.8]],
      [[-.48,.24],[-.22,.14],[.17,.27],[.48,.24]]
    ],
    computing: [
      [[-.47,-.43],[-.94,0],[-.47,.43]],[[.23,-.78],[-.23,.78]],[[.47,-.43],[.94,0],[.47,.43]]
    ]
  };
  function symbol(x, y, r) {
    const ink = colors[subject] || ice;
    const progress = Math.min(1,(time-changed)*2.7);
    const brightness = subject ? .97 : .78;
    r *= 1 + .16 * (1-progress);
    if (paths[subject]) {
      for (const path of paths[subject]) {
        path.forEach(([u,v],i) => {
          const [s,t] = path[i-1] || path[i];
          if (i) line(x+s*r,y+t*r,x+u*r,y+v*r,ink,.89,1.55);
          star(x+u*r,y+v*r,2.2,ink,1);
        });
      }
    } else if (subject === "biology") {
      for (let i = 0; i <= 12; i++) {
        const theta = time * .8 + i * .46;
        const u = r * .44 * cos(theta), v = y + (i/6-1)*r;
        line(x-u,v,x+u,v,ink,.5);
        for (const side of [-1,1]) {
          const z = side*sin(theta);
          if (i) line(x+side*u,v,x+side*r*.44*cos(theta-.46),v-r/6,ink,.7+.24*z,1.5);
          star(x+side*u,v,1.7+.5*z,ink,.9);
        }
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const a = i*Math.PI/3 + time*.065 - .3;
        ctx.strokeStyle = ink;
        ctx.lineWidth = subject ? 1.4 : 1;
        ctx.globalAlpha = brightness * .78;
        ctx.beginPath();
        ctx.ellipse(x,y,r,r*.37,a,0,tau);
        ctx.stroke();
        const t = time * 1.2 + i*2.4, u = r*cos(t), v = r*.37*sin(t);
        star(x+u*cos(a)-v*sin(a),y+u*sin(a)+v*cos(a),2.35,i===1 ? gold : "#fff",brightness);
      }
      star(x,y,4,ink,brightness);
      star(x,y,1.6,"#fff",1);
    }
    if (progress < 1) {
      ctx.globalAlpha = (1-progress)*.5;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x,y,r*(.7+.84*progress),0,tau);
      ctx.stroke();
    }
  }

  function draw() {
    ctx.clearRect(0,0,width,height);
    const day = document.documentElement.dataset.theme === "light";
    window.JNGlobe?.render(time,day);
    shiftX += ((cursor ? (cursor.x / width - .5)*20 : 0) - shiftX)*.1;
    shiftY += ((cursor ? (cursor.y / height - .5)*12 : 0) - shiftY)*.1;
    if (!small) {
      horizon.style.transform = "translate3d("+(-shiftX*.62).toFixed(2)+"px,"+(-shiftY*.7).toFixed(2)+"px,0)";
      sky.style.translate = (shiftX*.42).toFixed(2)+"px "+(shiftY*.55).toFixed(2)+"px";
    }
    for (const {x,y,depth,phase} of stars) {
      const u = x + (shiftX*2 + 5*sin(time*.28+phase))*depth;
      const v = y + (shiftY*2 + 7*cos(time*.21+phase))*depth;
      if (Math.hypot(u-ox,v-oy)<171*scale || (u>ox+242*scale && u<ox+465*scale && Math.abs(v-oy)<160*scale)) continue;
      const pulse = .5 + .5*sin(time*(.7+depth)+phase);
      const alpha = (u < width*.5 ? .4 : .95)*(.24 + pulse*.74);
      const near = cursor ? Math.max(0, 1 - Math.hypot(u-cursor.x,v-cursor.y)/116) : 0;
      if (near) line(cursor.x,cursor.y,u,v,day ? "#1670dc" : ice,near*.58,.9);
      if (!day || near || depth>.7) star(u,v,.42+depth*depth*1.21+near*1.3,day ? "#fff" : phase<1 ? gold : "#ddfaff",Math.min(1,alpha+near));
    }
    if (cursor) star(cursor.x,cursor.y,2.2,ice,.92);
    if (!small) {
      const x = ox+211*scale;
      if (subject) symbol(x+shiftX,oy-123*scale+shiftY+3*sin(time),scale*43);
      else crystal(x+shiftX,oy-128*scale+shiftY,28*scale,day ? "#ffffff" : ice);
    }
    if (burst) {
      const p = Math.min(1,(time-burst.start) / .92);
      const distance = (small ? 65 : 120) * (1-(1-p)**3);
      for (let i = 0; i < (small ? 14 : 26); i++) {
        const a = i * 2.4, r = distance * (.56+.44*sin(i*38)**2);
        const x = burst.x + cos(a)*r, y = burst.y + sin(a)*r + p*p*15;
        const color = i % 3 ? ice : gold;
        line(x,y,x-cos(a)*14*(1-p),y-sin(a)*14*(1-p),color,(1-p)*.64);
        star(x,y,1.6,color,1-p);
      }
      if (p >= 1) burst = null;
    }
  }
  function tick(now) {
    const elapsed = now-last;
    if (elapsed >= (small ? 1000/20 : 1000/30)-1) {
      if (last) time += Math.min(elapsed,80) / 1000;
      last = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function select() {
    const key = over || focused;
    if (key === subject) return;
    subject = key;
    changed = time;
  }
  for (const icon of document.querySelectorAll("#race .specimen")) {
    const card = icon.closest(".card");
    const key = Object.keys(colors).find(k => icon.classList.contains(k)) || "";
    card.addEventListener("pointerenter", e => {
      if (fine.matches && e.pointerType !== "touch") { over = key; select(); }
    });
    card.addEventListener("pointerleave", () => { over = ""; select(); });
    card.addEventListener("focus", () => { focused = key; select(); });
    card.addEventListener("blur", () => { focused = ""; select(); });
  }
  function point(e) {
    const rect = hero.getBoundingClientRect();
    return {x:e.clientX-rect.left, y:e.clientY-rect.top};
  }
  hero.addEventListener("pointermove", e => {
    if (!playing || !fine.matches || e.pointerType === "touch") return;
    cursor = e.target.closest(".search,button,a,.grade-picker") ? null : point(e);
  });
  hero.addEventListener("pointerleave", () => { cursor = null; });
  hero.addEventListener("click", e => {
    if (playing && !e.target.closest(".search,button,a,.grade-picker")) burst = {...point(e), start:time};
  });
  resize();
  sync();
  document.getElementById("motionToggle").addEventListener("click", sync);
  document.getElementById("themeToggle").addEventListener("click",draw);
  reduce.addEventListener("change", sync);
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(resize);
    observer.observe(hero);
    observer.observe(sky);
  } else window.addEventListener("resize", resize);
})();
/* 无论脚本或观察器是否可用，正文和链接始终直接可见。 */
(function () {
  const host = document.getElementById("resources");
  if (!host) return;
  const cards = ".card,.lab-item";
  for (const card of host.querySelectorAll(cards)) {
    const rim = document.createElement("span");
    rim.className = "glass-rim";
    rim.setAttribute("aria-hidden","true");
    card.append(rim);
  }
  if (!("IntersectionObserver" in window)) return;
  const reduced = matchMedia("(prefers-reduced-motion:reduce)");
  const results = document.getElementById("results");
  const tracked = new WeakSet();
  const observer = new IntersectionObserver(entries => {
    let order = 0;
    for (const entry of entries) {
      const node = entry.target;
      if (!entry.isIntersecting) {
        tracked.add(node);
        continue;
      }
      observer.unobserve(node);
      if (document.hidden || reduced.matches || document.documentElement.dataset.motion !== "on" ||
          (results && !results.hidden) || node.closest(":target") || node.matches(":focus-within")) continue;
      // 只让从下沿进入的内容浮起，首屏、直接跳转和快速滑过的卡片无须等待。
      const screen = entry.rootBounds;
      const reveal = screen && tracked.has(node) &&
        entry.boundingClientRect.top >= screen.bottom - Math.min(185,screen.height * .35);
      const shine = node.matches(cards) && (reveal || !tracked.has(node));
      if (!reveal && !shine) continue;
      node.style.setProperty("--stagger", Math.min(4,order++)*42 + "ms");
      if (reveal) node.classList.add("glass-enter");
      if (shine) node.classList.add("glass-glint");
    }
  });
  for (const node of host.querySelectorAll(cards + ",.sec-head,.chips")) observer.observe(node);
  function finished(e) {
    if (e.animationName === "glass-entry") e.target.classList.remove("glass-enter");
    if (e.animationName === "glass-sweep") e.target.parentElement?.classList.remove("glass-glint");
  }
  host.addEventListener("animationend",finished);
  host.addEventListener("animationcancel",finished);
})();
/* 以未受悬停、入场变换影响的网格布局为准，连接当前可见学科。 */
(function () {
  const grid = document.querySelector('#race [data-module="race"]');
  if (!grid) return;
  const cards = Array.from(grid.querySelectorAll(".card"));
  if (cards.length < 2) return;
  const subjects = ["math","physics","chemistry","biology","computing"];
  const tones = cards.map((card,i) => "var(--sc-" +
    (subjects.find(key => card.querySelector(".specimen." + key)) || subjects[i % subjects.length]) + ")");
  const sky = document.createElement("div");
  sky.className = "subject-sky";
  sky.setAttribute("aria-hidden","true");
  grid.before(sky);

  let hovered = -1, focused = -1, frame = 0, layout = "";
  function highlight() {
    const active = hovered >= 0 ? hovered : focused;
    sky.querySelectorAll("[data-stars]").forEach(el => {
      el.classList.toggle("lit", el.dataset.stars.split(" ").includes(String(active)));
    });
  }
  cards.forEach((card,i) => {
    card.addEventListener("pointerenter", e => {
      if (e.pointerType !== "touch") {hovered = i; highlight();}
    });
    card.addEventListener("pointerleave", () => {hovered = -1; highlight();});
    card.addEventListener("focus", () => {focused = i; highlight();});
    card.addEventListener("blur", () => {focused = -1; highlight();});
  });

  function draw() {
    frame = 0;
    if (!grid.offsetWidth) return;
    const visible = cards.filter(card => card.offsetWidth);
    sky.hidden = visible.length < 2;
    if (sky.hidden) {layout = ""; return;}
    const items = visible.map(card => ({
      id:cards.indexOf(card), x:card.offsetLeft+card.offsetWidth/2, top:card.offsetTop,
      bottom:card.offsetTop+card.offsetHeight
    }));
    const width = grid.offsetWidth, band = sky.offsetHeight, compact = band < 40;
    const key = JSON.stringify([width,band,items]);
    if (key === layout) return;
    layout = key;
    const rows = [];
    for (const item of items) {
      if (!rows.length || rows[rows.length-1][0].top !== item.top) rows.push([]);
      const row = rows[rows.length-1];
      item.edge = item.top+band;
      item.y = item.top ? item.edge-11 : (compact ? [15,20,13] : [26,14,27,15,24])[row.length % (compact ? 3 : 5)];
      row.push(item);
    }
    let defs = "", tracks = "", stars = "", track = 0;
    function connect(a,b,path,echo) {
      const n = track++, id = "jnTrack"+n;
      const lap = echo ? 4.2 : 5.5, lag = -(n*.79+.4)%lap;
      defs += `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}">
        <stop stop-color="${tones[a.id]}"/><stop offset="1" stop-color="${tones[b.id]}"/></linearGradient>`;
      tracks += `<g class="sc-link" data-stars="${a.id} ${b.id}" style="color:${tones[b.id]};--lap:${lap}s;--lag:${lag}s" stroke="url(#${id})">
        <path class="sc-haze" d="${path}"/><path class="sc-arc" d="${path}"/>
        ${echo ? '<path class="sc-echo" d="'+echo+'"/>' : ""}
        <path class="sc-trail" pathLength="100" d="${path}"/>
        <path class="sc-spark" pathLength="100" d="${path}" style="--lag:${lag-lap*.043}s"/>
      </g>`;
    }
    function node({x,y,edge,id,top}) {
      const tone = tones[id], scale = top ? .58 : compact ? .76 : 1;
      defs += `<radialGradient id="jnStar${id}"><stop stop-color="${tone}" stop-opacity=".98"/>
        <stop offset=".31" stop-color="${tone}" stop-opacity=".48"/><stop offset="1" stop-color="${tone}" stop-opacity="0"/></radialGradient>`;
      stars += `<g class="sc-node" data-stars="${id}" style="color:${tone};--lag:${-id*.89}s" transform="translate(${x} ${y})">
        <path d="M0 0V${edge-y}" stroke="currentColor" stroke-width="1.25" opacity=".86"/>
        <ellipse cy="${edge-y}" rx="13" ry="1.25" fill="currentColor" opacity=".56"/>
        <g transform="scale(${scale})">
          <circle class="sc-aura" r="28" fill="url(#jnStar${id})"/>
          <g class="sc-body" fill="currentColor">
            <circle r="8.5" fill="none" stroke="currentColor" stroke-width=".9" opacity=".72"/>
            <path class="sc-flare" d="M0-14Q.7-2 4-1L20 0 4 1Q.7 2 0 14Q-.7 2-4 1L-20 0-4-1Q-.7-2 0-14"/>
            <circle r="4.9"/><circle r="2.85" fill="var(--sc-core)"/>
          </g>
        </g>
      </g>`;
    }
    rows.forEach((row,r) => {
      row.forEach((b,i) => {
        node(b);
        if (!i) return;
        const a = row[i-1], dx = (b.x-a.x)/3, bend = (r ? 3 : compact ? 6 : 14) * (i%2 ? 1 : -1);
        const curve = k => `M${a.x} ${a.y}C${a.x+dx} ${a.y+k} ${b.x-dx} ${b.y-k} ${b.x} ${b.y}`;
        connect(a,b,curve(bend),curve(-bend*.9));
        if (!compact) {
          const x = (a.x+b.x)/2, y = (a.y+b.y)/2;
          stars += `<g transform="translate(${x} ${y})" fill="${tones[a.id]}">
            <circle r="1.95"/><circle cx="-11" cy="1" r="1" opacity=".72"/><circle cx="13" cy="-1" r="1" fill="${tones[b.id]}"/>
          </g>`;
        }
      });
      if (!r) return;
      // 多排时沿上一行卡片之间的空隙走线，最窄单列只在上下两张卡间连线。
      const prev = rows[r-1], left = prev[Math.floor((prev.length-1)/2)];
      const right = prev[Math.floor((prev.length-1)/2)+1] || left;
      const x = (left.x+right.x)/2;
      const y = prev.length > 1 ? (left.y+right.y)/2 : left.bottom+band;
      const b = row.reduce((a,b) => Math.abs(x-a.x)<Math.abs(x-b.x) ? a : b);
      const end = Math.max(row[0].x,Math.min(x,row[row.length-1].x));
      connect({id:left.id,x,y},{...b,x:end},`M${x} ${y}V${b.y}H${end}`);
    });
    sky.innerHTML = `<svg focusable="false" viewBox="0 0 ${width} ${band}" preserveAspectRatio="none">
      <defs>${defs}</defs>${tracks}${stars}</svg>`;
    highlight();
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(schedule);
    [grid,...cards].forEach(el => observer.observe(el));
  }
  window.addEventListener("resize",schedule);
  if ("MutationObserver" in window) {
    new MutationObserver(schedule).observe(grid,{attributes:true,subtree:true,attributeFilter:["hidden"]});
  }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => sky.classList.toggle("asleep",!entry.isIntersecting)).observe(grid);
  }
  draw();
})();
/* 实验代码仅在打开对应入口时加载，关闭即停止演示并释放事件。 */
(function () {
  const panel = document.getElementById("labPanel");
  const content = document.getElementById("labContent");
  const title = document.getElementById("labTitle");
  const daily = document.getElementById("dailyStart");
  const modules = new Map(), loading = new Map();
  let session, frame = 0;
  window.JNLab = {
    register(key, create) {
      modules.set(key, create);
    }
  };

  const tabBar = panel.querySelector(".lab-tabs");
  const explain = document.getElementById("labExplain"), expand = document.getElementById("labExpand");
  const index = document.querySelector(".lesson-index"), directory = document.getElementById("lessonList");
  const catalog = {
    solid: [
      ["punch","正方体穿孔","打孔 挖孔 挖块 去块"], ["paint","表面涂色","染色"],
      ["slice","切割增面","切开 拼接"], ["views","三视图","搭积木 俯视 正视 侧视 堆叠 数方块"],
      ["net","长方体展开","展开图 长宽高"]
    ],
    travel: [
      ["meet","相遇","相向"],["chase","追及","同向"],["delay","错时出发","提前出发"],
      ["ring","环形跑道","操场"],["fold","折返相遇","多次相遇"],["train","火车过桥","隧道 地铁"],["boat","流水行船","顺流 逆流 往返"]
    ]
  };
  const entry = id => document.querySelector('#lab [data-lab="'+id+'"]');
  let nextTopic = "", topicSession;
  function chooseTopic(lab) {
    const query = (document.getElementById("q")?.value || "").replace(/\s|\d+年级/g,"");
    if (!query || !catalog[lab]) return "";
    const ranked = catalog[lab].map(([id,label,keys]) => {
      const score = [label,...keys.split(" ")].reduce((best,k) => Math.max(best,
        query.includes(k) ? k.length+1 : k.includes(query) ? query.length : 0),0);
      return {id,score};
    }).sort((a,b)=>b.score-a.score);
    return ranked[0].score ? ranked[0].id : "";
  }
  for (const [lab,items] of Object.entries(catalog)) {
    const group = document.createElement("div");
    group.className = "lesson-group";
    group.dataset.for = lab;
    const name = document.createElement("strong");
    name.textContent = entry(lab).querySelector("h3").textContent;
    group.append(name);
    for (const [id,label] of items) {
      const link = document.createElement("button");
      link.type = "button";
      link.textContent = label;
      link.setAttribute("aria-haspopup","dialog");
      link.onclick = () => { nextTopic = id; entry(lab).click(); };
      group.append(link);
    }
    directory.append(group);
  }
  index.onclick = () => {
    directory.hidden = !directory.hidden;
    index.setAttribute("aria-expanded",String(!directory.hidden));
  };
  if (document.body.classList.contains("classroom-only")) index.click();
  function showExplanation(show) {
    panel.classList.toggle("lab-conceal",!show);
    explain.setAttribute("aria-pressed",String(show));
    explain.textContent = show ? "隐藏解析" : "显示解析";
  }
  explain.onclick = () => showExplanation(panel.classList.contains("lab-conceal"));
  expand.onclick = () => {
    const wide = panel.classList.toggle("lab-wide");
    expand.setAttribute("aria-pressed",String(wide));
    expand.title = wide ? "退出大屏演示" : "大屏演示";
  };
  function tabs(items, initial, select) {
    tabBar.replaceChildren();
    tabBar.hidden = false;
    panel.dataset.mode = initial;
    for (const {id,label} of items) {
      const button = document.createElement("button");
      button.type = "button"; button.dataset.mode = id;
      button.textContent = label;
      button.setAttribute("aria-pressed",String(initial===id));
      button.onclick = () => {
        if (panel.dataset.mode===id) return;
        stop();
        panel.dataset.mode = id;
        for (const b of tabBar.children) b.setAttribute("aria-pressed",String(b===button));
        panel.scrollTop = 0;
        select(id);
      };
      tabBar.append(button);
    }
  }
  function mount(create,signal) {
    content.innerHTML = '<div class="lab-stage"></div><div class="lab-controls"></div><div class="lab-report"></div>';
    const [stage,controls,report] = content.children;
    create({stage,controls,report,signal,stop,animate,tabs});
  }
  function solidCourse(mode) {
    const choices = catalog.solid.map(([id,label])=>({id,label}));
    function switchLesson(id) {
      topicSession?.abort();
      topicSession = new AbortController();
      mount(modules.get(id==="net" ? "solid" : id),topicSession.signal);
    }
    const first = mode || choices[0].id;
    tabs(choices,first,switchLesson);
    switchLesson(first);
  }
  function load(button) {
    const {lab,src,parts} = button.dataset;
    const urls = [src,...(parts ? parts.split(" ").map(n=>"labs/"+n+".js") : [])];
    // 直接打开源码时按文件加载。打包版的同组模型已合并。
    if (!loading.has(lab)) {
      const task = Promise.all(urls.map(url => new Promise((resolve,reject) => {
        const script = document.createElement("script");
        script.src = url;
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      }))).then(()=>{
        if (!modules.has(lab) || (lab==="solid" && !catalog.solid.every(([id]) => id==="net"||modules.has(id)))) {
          throw new Error("实验文件不完整");
        }
        return modules.get(lab);
      });
      loading.set(lab,task.catch(err=>{loading.delete(lab);throw err;}));
    }
    return loading.get(lab);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function animate(ms, step, done) {
    stop();
    let last, elapsed = 0;
    function tick(now) {
      if (last !== undefined) elapsed += Math.min(now-last,80);
      last = now;
      const p = ms > 0 ? Math.min(1,elapsed/ms) : 1;
      step(p);
      if (p < 1) frame = requestAnimationFrame(tick);
      else { frame = 0; done?.(); }
    }
    frame = requestAnimationFrame(tick);
  }

  let nextDay;
  function dailyLabel() {
    clearTimeout(nextDay);
    const now = Date.now()+8*3600000;
    const day = new Date(now).toISOString().slice(0,10);
    let completed = false;
    try { completed = localStorage.getItem("jinnuo.daily") === day; } catch {}
    daily.querySelector("span").textContent = completed ? "今日已答" : "每日一题";
    nextDay = setTimeout(dailyLabel,86400000-now%86400000+50);
  }
  function clear() {
    stop();
    topicSession?.abort();
    session?.abort();
    tabBar.replaceChildren();
    tabBar.hidden = true;
    delete panel.dataset.mode;
    content.replaceChildren();
    dailyLabel();
  }
  async function open(button) {
    clear();
    session = new AbortController();
    const {signal} = session;
    panel.dataset.experiment = button.dataset.lab;
    const lab = button.dataset.lab;
    const requested = nextTopic || chooseTopic(lab);
    nextTopic = "";
    explain.hidden = lab==="daily";
    showExplanation(true);
    const heading = panel.querySelector(".lab-top");
    heading.querySelector(".gem")?.remove();
    heading.prepend(button.querySelector(".gem").cloneNode(true));
    title.textContent = button.querySelector("h3").textContent;
    content.innerHTML = '<p class="lab-message" role="status">正在载入…</p>';
    if (!panel.open) {
      if (panel.showModal) panel.showModal();
      else panel.setAttribute("open","");
    }
    panel.scrollTop = 0;
    try {
      const create = await load(button);
      if (signal.aborted || !panel.hasAttribute("open")) return;
      if (lab==="solid") solidCourse(requested);
      else {
        mount(create,signal);
        if (lab==="travel" && requested) tabBar.querySelector('[data-mode="'+requested+'"]')?.click();
      }
    } catch (err) {
      if (signal.aborted) return;
      stop();
      content.innerHTML = '<div class="lab-message" role="alert">实验加载失败，请检查网络或重新打开完整发布包。<button type="button">重试</button></div>';
      content.querySelector("button").onclick = () => open(button);
      console.error("实验加载失败",button.dataset.lab,err);
    }
  }
  function close() {
    if (panel.close) panel.close();
    else { panel.removeAttribute("open"); clear(); }
  }
  panel.addEventListener("close", () => { if (!panel.open) clear(); });
  panel.addEventListener("click", e => {
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) close();
  });
  document.getElementById("closeLab").addEventListener("click",close);
  document.querySelectorAll("#lab [data-lab]").forEach(button => {
    button.addEventListener("click", () => open(button));
  });
  daily.addEventListener("click", () => document.querySelector('[data-lab="daily"]').click());
  document.addEventListener("visibilitychange",dailyLabel);
  window.addEventListener("storage",dailyLabel);
  dailyLabel();
})();
/* 只在当前浏览器保存资源标识，标题和链接始终从页面读取。 */
(function () {
  const toggle = document.getElementById("shelfToggle");
  if (!toggle) return;
  const entries = new Map();
  const key = "jinnuo.shelf.v1";
  const limit = 24;
  const normalize = value => value.normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  let saved = [], recent = [], cleared = [], temporary = false;
  let panel, list, query, message, tabs, clear, tab;

  function remember(id) {
    recent = [id, ...recent.filter(x => x !== id)].slice(0, limit);
    cleared = [];
    store();
  }
  for (const source of document.querySelectorAll("#resources [data-module] a, #lab button[data-lab]")) {
    const section = source.closest("section");
    const category = section?.querySelector("h2")?.textContent.trim() || "数学实验室";
    const title = (source.querySelector("h3") || source).textContent.trim();
    const id = source.dataset.lab ? "lab:" + source.dataset.lab : (section?.id || category) + ":" + title;
    const words = normalize(category + title + source.textContent);
    entries.set(id, {source, title, category, words});
    source.addEventListener("click", () => remember(id));
    if (source.tagName === "A") {
      source.addEventListener("auxclick", e => { if (e.button === 1) remember(id); });
    }
  }

  function updateToggle() {
    toggle.classList.toggle("has-saved", saved.length > 0);
  }
  function load() {
    const known = items => Array.isArray(items) ? [...new Set(items)].filter(id => entries.has(id)) : [];
    let raw;
    try { raw = localStorage.getItem(key); }
    catch { temporary = true; return; }
    let data;
    try { data = JSON.parse(raw); } catch { /* 丢弃损坏的记录 */ }
    saved = known(data?.saved);
    recent = known(data?.recent).slice(0, limit);
    updateToggle();
  }
  function store() {
    updateToggle();
    try { localStorage.setItem(key, JSON.stringify({saved, recent})); }
    catch { temporary = true; }
  }

  const star = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.4 7 1-5 5 .99 7.1L12 18.2l-6.1 3.3 1.1-7.1-5-5 7-1z"/></svg>';
  const cross = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  function button(label, icon, action) {
    const el = document.createElement("button");
    el.type = "button";
    el.title = label;
    el.setAttribute("aria-label", label);
    el.className = "icon-button";
    el.innerHTML = icon;
    el.addEventListener("click", action);
    return el;
  }
  function close() {
    if (panel.close) panel.close();
    else { panel.removeAttribute("open"); toggle.focus(); }
  }
  function row(id, index) {
    const {source, title, category} = entries.get(id);
    const item = document.createElement("li");
    const open = document.createElement(source.tagName === "A" ? "a" : "button");
    open.className = "shelf-open";
    if (source.tagName === "A") {
      open.href = source.href;
      open.target = "_blank";
      open.rel = "noopener noreferrer nofollow";
      function visit() {
        remember(id);
        // 等原生链接打开后再更新列表，不在点击途中移除链接。
        requestAnimationFrame(() => {
          if (!panel.hasAttribute("open")) return;
          if (tab === "recent") render(0, ".shelf-open");
          else panel.querySelector('[data-shelf="recent"] span').textContent = recent.length;
        });
      }
      open.addEventListener("click", visit);
      open.addEventListener("auxclick", e => { if (e.button === 1) visit(); });
    } else {
      open.type = "button";
      open.addEventListener("click", () => { close(); source.click(); });
    }
    const mark = document.createElement("span");
    mark.className = "shelf-mark";
    mark.setAttribute("aria-hidden", "true");
    const art = source.querySelector(".gem, .specimen, .ico, svg:not(.out)");
    if (art) mark.append(art.cloneNode(true));
    else mark.innerHTML = '<svg viewBox="0 0 24 24"><path d="m8 16 8-8m-4-2 2-2a4.25 4.25 0 0 1 6 6l-3 3M7 11l-3 3a4.25 4.25 0 0 0 6 6l2-2"/></svg>';
    const caption = document.createElement("span");
    const name = document.createElement("strong");
    const type = document.createElement("small");
    name.textContent = title;
    type.textContent = category;
    caption.append(name, type);
    open.append(mark, caption);
    const active = saved.includes(id);
    const save = button((active ? "取消收藏 " : "收藏 ") + title, star, () => {
      saved = active ? saved.filter(x => x !== id) : [id, ...saved];
      store();
      render(index, ".shelf-star");
    });
    save.classList.add("shelf-star");
    save.setAttribute("aria-pressed", String(active));
    item.append(open, save);
    if (tab === "recent") {
      const remove = button("移除访问记录 " + title, cross, () => {
        recent = recent.filter(x => x !== id);
        store();
        render(index, ".shelf-remove");
      });
      remove.classList.add("shelf-remove");
      item.append(remove);
    }
    return item;
  }

  function render(focusIndex, selector) {
    const groups = {saved, recent, all:[...entries.keys()]};
    for (const el of tabs) {
      el.setAttribute("aria-pressed", String(el.dataset.shelf === tab));
      el.querySelector("span").textContent = groups[el.dataset.shelf].length;
    }
    clear.hidden = tab !== "recent" || (!recent.length && !cleared.length);
    clear.textContent = cleared.length ? "撤销清空" : "清空最近访问";
    const term = normalize(query.value);
    const ids = groups[tab].filter(id => entries.get(id).words.includes(term));
    const scrollTop = list.scrollTop;
    list.replaceChildren(...ids.map(row));
    message.textContent = temporary ? "浏览器未能保存更改，仅在本页有效。" : "记录仅保存在此浏览器中";
    if (!ids.length) {
      const empty = document.createElement("li");
      empty.className = "shelf-empty";
      empty.textContent = term ? "没有找到相关资源，换个关键词试试。" :
        tab === "saved" ? "在全部资源中点亮星标，即可收藏。" : "打开过的资源会显示在这里。";
      list.append(empty);
    }
    if (focusIndex !== undefined) {
      list.scrollTop = scrollTop;
      const next = list.children[Math.min(focusIndex, ids.length-1)];
      (next?.querySelector(selector) || query).focus({preventScroll:true});
    } else list.scrollTop = 0;
  }
  function show(group) {
    tab = group;
    query.value = "";
    render();
  }
  function create() {
    panel = document.createElement("dialog");
    panel.id = "shelfPanel";
    panel.setAttribute("aria-labelledby", "shelfTitle");
    panel.innerHTML =
      '<div class="panel-head"><h2 id="shelfTitle">' + star + '我的收藏与足迹</h2></div>' +
      '<div class="shelf-tabs"><button type="button" data-shelf="saved">收藏 <span></span></button>' +
      '<button type="button" data-shelf="recent">最近访问 <span></span></button>' +
      '<button type="button" data-shelf="all">全部资源 <span></span></button></div>' +
      '<label class="shelf-query"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>' +
      '<input id="shelfSearch" type="search" maxlength="80" aria-label="搜索当前列表" placeholder="搜索当前列表" autocomplete="off"></label>' +
      '<ul class="shelf-list"></ul><div class="shelf-note"><span role="status"></span><button type="button"></button></div>';
    panel.querySelector(".panel-head").append(button("关闭收藏与足迹", cross, close));
    tabs = panel.querySelectorAll("[data-shelf]");
    query = panel.querySelector("input");
    list = panel.querySelector("ul");
    message = panel.querySelector(".shelf-note span");
    clear = panel.querySelector(".shelf-note button");
    for (const el of tabs) el.addEventListener("click", () => show(el.dataset.shelf));
    query.addEventListener("input", () => render());
    clear.addEventListener("click", () => {
      [cleared, recent] = [recent, cleared];
      store();
      show("recent");
    });
    panel.addEventListener("click", e => {
      if (e.target !== panel) return;
      const r = panel.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    });
    document.body.append(panel);
  }
  load();
  window.addEventListener("storage", e => {
    if (temporary || (e.key && e.key !== key)) return;
    load();
    cleared = [];
    if (panel?.hasAttribute("open")) render();
  });
  toggle.addEventListener("click", () => {
    if (!panel) create();
    cleared = [];
    show(saved.length ? "saved" : recent.length ? "recent" : "all");
    if (panel.showModal) panel.showModal();
    else panel.setAttribute("open", "");
  });
})();
