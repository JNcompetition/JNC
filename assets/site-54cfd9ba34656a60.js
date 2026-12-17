window.JNLab.register("area", ({stage, controls, report, animate, stop}) => {
  controls.innerHTML = `
    <div class="lab-row">
      <button type="button" data-mode="parallel" aria-pressed="true">平行四边形</button>
      <button type="button" data-mode="triangle" aria-pressed="false">直角三角形</button>
    </div>
    <label>底<output></output><input type="range" name="base" aria-label="底边长（厘米）" min="4" max="12" value="8"></label>
    <label>高<output></output><input type="range" name="height" aria-label="高（厘米）" min="2" max="7" value="5"></label>
    <label>顶边右移<output></output><input type="range" name="shift" aria-label="顶边右移距离（厘米）" min="1" max="3" value="2"></label>
    <label>拼合进度<output></output><input type="range" name="progress" aria-label="拼合进度（百分比）" min="0" max="100" value="0"></label>
    <div class="lab-row">
      <button type="button" class="primary" data-play>剪开拼合</button>
      <button type="button" data-reset>重置</button>
    </div>`;
  const [base, height, shift, progress] = controls.querySelectorAll("input");
  const [baseOut, heightOut, shiftOut, progressOut] = controls.querySelectorAll("output");
  const play = controls.querySelector("[data-play]");
  const modes = controls.querySelectorAll("[data-mode]");
  let triangle = false, playing = false, part = 0;
  let unit, w, h, s;

  stage.innerHTML = `<svg viewBox="0 0 600 360" role="img" aria-label="图形拼合过程，每格边长为一厘米">
    <defs>
      <linearGradient id="ar-cool" x2=".28" y2="1">
        <stop stop-color="#1781c7"/><stop offset="1" stop-color="#113a86"/>
      </linearGradient>
      <linearGradient id="ar-warm" x2=".24" y2="1">
        <stop stop-color="#ffce71"/><stop offset="1" stop-color="#d77024"/>
      </linearGradient>
      <pattern id="ar-unit" patternUnits="userSpaceOnUse">
        <path fill="none" stroke="#e5f6ff" stroke-opacity=".42" stroke-width="1.6"/>
      </pattern>
    </defs>
    <g font-size="22" font-weight="600">
      <text id="ar-step" x="22" y="34" fill="#ffcb77"></text>
      <text x="578" y="34" fill="#afc9eb" text-anchor="end">每格 1 cm²</text>
    </g>
    <g id="ar-figure">
      <path id="ar-goal" fill="#25bbf6" fill-opacity=".06" stroke="#97dbff" stroke-dasharray="6 6" stroke-width="2"/>
      <path id="ar-main" fill="url(#ar-cool)" stroke="#79e3ff" stroke-width="2.5"/>
      <path id="ar-main-grid" fill="url(#ar-unit)"/>
      <g id="ar-piece">
        <path id="ar-moving" fill="url(#ar-warm)" stroke="#ffda8d" stroke-width="2.5"/>
        <path id="ar-moving-grid" fill="url(#ar-unit)"/>
      </g>
      <path id="ar-seam" stroke="#fff" stroke-dasharray="6 5" stroke-width="2.5" fill="none"/>
      <path id="ar-angle" stroke="#eeffff" stroke-width="2" fill="none"/>
      <g id="ar-sizes" fill="#def3ff" font-size="22" font-weight="600">
        <path id="ar-dims" stroke="#99cde4" stroke-width="1.8" fill="none"/>
        <text id="ar-base" text-anchor="middle"></text>
        <text id="ar-height" text-anchor="end"></text>
      </g>
    </g>
  </svg>`;
  const get = key => stage.querySelector("#ar-"+key);
  const set = (key, attr, value) => get(key).setAttribute(attr,value);
  const path = (key,d) => set(key,"d",d);
  const label = (key,x,y,text) => {
    set(key,"x",x);
    set(key,"y",y);
    get(key).textContent = text;
  };
  function ease(t) {
    t = Math.min(1, Math.max(0,t));
    return t*t*(3-2*t);
  }
  function draw(p) {
    part = p;
    progress.value = Math.round(100*p);
    progressOut.textContent = progress.value + "%";
    play.textContent = playing ? "暂停" : p === 1 ? "再看一次" : p > 0 ? "继续" : triangle ? "复制拼合" : "剪开拼合";
    const caption = get("step");
    if (triangle) {
      // 复制同样的直角三角形，绕斜边中点旋转半周。
      caption.textContent = p === 0 ? "复制一个相同的三角形" : p === 1 ? "两个三角形拼成长方形" : "绕斜边中点旋转 180°";
      set("figure","transform",`translate(${300-w/2} ${195-h/2})`);
      set("piece","transform",`rotate(${180*ease((p-.1)/.9)} ${w/2} ${h/2})`);
      set("piece","opacity",Math.min(1,p*10));
      set("sizes","opacity",p > .1 && p < 1 ? 0 : 1);
    } else {
      // 先移出原图，再横移一个底边长，最后沿右边界上移，全程没有重叠。
      const dx = w*ease((p-.27)/.46);
      const dy = (h+15)*(ease(p/.27)-ease((p-.73)/.27));
      caption.textContent = p === 0 ? "沿虚线剪开" : p < .27 ? "移出左边的三角形" :
        p < .73 ? "向右平移 "+base.value+" cm" : p < 1 ? "向上拼合" : "拼成等面积的长方形";
      set("figure","transform",`translate(${300-(w+s)/2} ${195-(h+dy)/2})`);
      set("piece","transform",`translate(${dx} ${dy})`);
      set("piece","opacity",1);
      set("sizes","opacity",1);
    }
  }
  function pause(p) {
    stop();
    playing = false;
    draw(p);
  }
  function setup() {
    const b = +base.value, a = +height.value, k = triangle ? 0 : +shift.value;
    baseOut.textContent = b+" cm";
    heightOut.textContent = a+" cm";
    shiftOut.textContent = shift.value+" cm";
    shift.parentElement.hidden = triangle;
    modes.forEach(btn => btn.setAttribute("aria-pressed", String((btn.dataset.mode === "triangle") === triangle)));
    // 所有方向沿用相同单位长度；为旋转外接圆或平移通道预留空间。
    unit = triangle ? 260/Math.hypot(b,a) : Math.min(390/(b+k),111/a);
    w = unit*b;
    h = unit*a;
    s = unit*k;
    set("unit","width",unit);
    set("unit","height",unit);
    get("unit").querySelector("path").setAttribute("d",`M${unit} 0H0V${unit}`);
    const right = s+w;
    const main = triangle ? `M0 0V${h}H${w}Z` : `M${s} 0H${right}L${w} ${h}H${s}Z`;
    const piece = triangle ? main : `M${s} 0V${h}H0Z`;
    path("main",main);
    path("main-grid",main);
    path("moving",piece);
    path("moving-grid",piece);
    path("goal",`M${s} 0h${w}v${h}h${-w}Z`);
    path("seam", triangle ? `M0 0L${w} ${h}` : `M${s} 0V${h}`);
    path("angle",`M${s} ${h-12}h12v12`);
    const y = triangle ? h+10 : -11;
    path("dims",`M${s} ${y-5}v10m0-5H${right}m0-5v10M-22 0h10m-5 0V${h}m-5 0h10`);
    label("base",s+w/2,triangle ? h+35 : -20,"底 "+baseOut.textContent);
    label("height",-28,h/2+7,"高 "+heightOut.textContent);
    report.innerHTML = triangle ?
      `<strong>三角形面积 = ${b} × ${a} ÷ 2 = ${a*b/2} cm²</strong><p>两块完全相同的直角三角形拼成一个长方形。每一块占长方形面积的一半。</p>` :
      `<strong>平行四边形面积 = ${b} × ${a} = ${a*b} cm²</strong><p>长方形的长和宽分别等于原图的底和高。试试只改变顶边右移的距离，面积会变吗？</p>`;
    pause(0);
  }
  modes.forEach(btn => btn.addEventListener("click", () => {
    triangle = btn.dataset.mode === "triangle";
    setup();
  }));
  [base,height,shift].forEach(input => input.addEventListener("input",setup));
  progress.addEventListener("input", () => pause(progress.value/100));
  play.addEventListener("click", () => {
    if (playing) return pause(part);
    const start = part === 1 ? 0 : part;
    playing = true;
    draw(start);
    animate((1-start)*(triangle ? 3400 : 4600), p => draw(start+p*(1-start)), () => {
      playing = false;
      draw(1);
    });
  });
  controls.querySelector("[data-reset]").addEventListener("click", () => {
    for (const input of [base,height,shift]) input.value = input.defaultValue;
    setup();
  });
  setup();
});
