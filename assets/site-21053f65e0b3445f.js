window.JNLab.register("travel", ({stage, controls, report, animate, stop}) => {
  controls.innerHTML = `
    <div class="lab-row">
      <button type="button" data-mode="meet" aria-pressed="true">相向相遇</button>
      <button type="button" data-mode="chase" aria-pressed="false">同向追及</button>
    </div>
    <label>起始间距<output></output><input type="range" name="distance" aria-label="起始间距（千米）" min="20" max="240" step="10" value="120"></label>
    <label>甲车速度<output></output><input type="range" name="speedA" aria-label="甲车时速（千米每小时）" min="20" max="100" step="5" value="60"></label>
    <label>乙车速度<output></output><input type="range" name="speedB" aria-label="乙车时速（千米每小时）" min="20" max="100" step="5" value="40"></label>
    <label>行驶时间<output></output><input type="range" name="progress" aria-label="行驶时间" min="0" max="1000" value="0"></label>
    <div class="lab-row">
      <button type="button" class="primary" data-play>出发</button>
      <button type="button" data-reset>重置</button>
    </div>`;
  const [distance, speedA, speedB, progress] = controls.querySelectorAll("input");
  const [gapOut, aOut, bOut, timeOut] = controls.querySelectorAll("output");
  const play = controls.querySelector("[data-play]");
  const modes = controls.querySelectorAll("[data-mode]");
  const cyan = "#62e4ff", orange = "#ffbe68";
  function car(id, paint) {
    return `<g id="${id}">
      <ellipse cy="15" rx="40" ry="5" fill="#030d20" opacity=".8"/>
      <path d="M-36 6L-34-8L-23-10L-13-21Q1-24 8-20L22-9L34-6Q39-4 39 5L35 10H-32Z" fill="${paint}" stroke="#eefbff" stroke-width="1.5"/>
      <path d="M-18-10L-10-18H-5V-10ZM-2-18H7L17-10H-2Z" fill="#0a2844"/>
      <path d="M-32 2H36V8H-32Z" fill="#152744" opacity=".42"/>
      <path d="M30-4H37V0H32Z" fill="white"/>
      <rect x="-35" y="-6" width="5" height="6" rx="1" fill="#ff505d"/>
      ${[-22,23].map(x => `<circle cx="${x}" cy="9" r="8.5" fill="#061426" stroke="#a6b4cf" stroke-width="1.5"/><circle cx="${x}" cy="9" r="3.6" fill="#e7f5ff"/>`).join("")}
    </g>`;
  }
  stage.innerHTML = `<svg viewBox="0 0 600 360" role="img" aria-label="两车同时出发。两条车道使用相同的位置刻度，竖线对齐时两车相遇。">
    <defs>
      <linearGradient id="tr-road" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#293f64"/><stop offset=".5" stop-color="#152846"/><stop offset="1" stop-color="#293f64"/>
      </linearGradient>
    </defs>
    <g fill="#e8f1ff" font-size="22" font-weight="600">
      <text x="24" y="39" fill="${cyan}" id="tr-a"></text>
      <text x="300" y="39" text-anchor="middle" id="tr-title"></text>
      <text x="576" y="39" text-anchor="end" fill="${orange}" id="tr-b"></text>
      <text x="300" y="88" text-anchor="middle" id="tr-gap" font-size="25" fill="#fff"></text>
    </g>
    <rect x="8" y="135" width="584" height="148" rx="20" fill="url(#tr-road)" stroke="#617898" stroke-width="1.5"/>
    <path d="M15 209H585" stroke="#c7d4e6" stroke-dasharray="16 12" stroke-width="3" opacity=".52"/>
    <g fill="none" stroke-width="2">
      <path id="tr-span" stroke="#d4e6ff"/>
      <path id="tr-guideA" stroke="${cyan}" stroke-dasharray="5 5"/>
      <path id="tr-guideB" stroke="${orange}" stroke-dasharray="5 5"/>
      <path id="tr-trailA" stroke="${cyan}" stroke-width="5"/>
      <path id="tr-trailB" stroke="${orange}" stroke-width="5"/>
    </g>
    ${car("tr-carA", cyan)}${car("tr-carB", orange)}
    <g font-size="22" font-weight="600">
      <text id="tr-runA" x="24" y="330" fill="${cyan}"></text>
      <text id="tr-runB" x="576" y="330" text-anchor="end" fill="${orange}"></text>
    </g>
  </svg>`;
  const item = key => stage.querySelector("#tr-" + key);
  const put = (key, text) => { item(key).textContent = text; };
  const path = (key, d) => item(key).setAttribute("d", d);
  let chase = false, playing = false, part = 0;
  let gap, a, b, rate, duration, pixels;
  function value(x) {
    const number = +x.toFixed(2);
    return (Math.abs(x-number) > 1e-8 ? "≈ " : "") + number;
  }
  // 终点始终采用原分数值，只有动画标签四舍五入。
  function exact(n, d) {
    let x = n, y = d;
    while (y) [x,y] = [y,x%y];
    return (100*n)%d ? n/x + "/" + d/x : String(n/d);
  }
  function draw(p) {
    part = p;
    const t = p*duration, travelA = a*t, travelB = b*t;
    const xA = 52 + travelA*pixels, xB = 52 + (gap + (chase ? travelB : -travelB))*pixels;
    progress.value = Math.round(p*1000);
    timeOut.textContent = value(t) + " 小时";
    progress.setAttribute("aria-valuetext",timeOut.textContent);
    put("gap", p === 1 && rate > 0 ? (chase ? "甲追上乙" : "两车相遇") : "相距 " + value(gap-rate*t) + " km");
    put("runA","甲已行 " + value(travelA) + " km");
    put("runB","乙已行 " + value(travelB) + " km");
    path("span",`M${xA} 103v12m0-6H${xB}m0-6v12`);
    path("guideA",`M${xA} 115V196`);
    path("guideB",`M${xB} 115V270`);
    path("trailA",`M52 172H${xA}`);
    path("trailB",`M${52+gap*pixels} 246H${xB}`);
    item("carA").setAttribute("transform",`translate(${xA} 172)`);
    item("carB").setAttribute("transform",`translate(${xB} 246) scale(${chase ? 1 : -1} 1)`);
    play.textContent = playing ? "暂停" : p === 0 ? "出发" : p === 1 ? "再看一次" : "继续";
  }
  function pause(p) {
    stop();
    playing = false;
    draw(p);
  }
  function setup() {
    gap = +distance.value;
    a = +speedA.value;
    b = +speedB.value;
    rate = chase ? a-b : a+b;
    duration = rate > 0 ? gap/rate : 2;
    pixels = 496 / (chase ? gap+b*duration : gap);
    gapOut.textContent = gap + " km";
    aOut.textContent = a + " km/h";
    bOut.textContent = b + " km/h";
    put("a","甲  " + aOut.textContent);
    put("b","乙  " + bOut.textContent);
    put("title",chase ? "同向追及" : "相向相遇");
    modes.forEach(btn => btn.setAttribute("aria-pressed",String((btn.dataset.mode === "chase") === chase)));
    if (rate > 0) {
      const op = chase ? "−" : "+";
      report.innerHTML = `<strong>${chase ? "追及" : "相遇"}时间 = ${gap} ÷ (${a} ${op} ${b}) = ${exact(gap,rate)} 小时</strong>
        <p>两车同时出发，每小时靠近 ${rate} km。${chase ? "追上时" : "相遇时"}，两车都在距甲起点 ${exact(gap*a,rate)} km 处。</p>`;
    } else {
      report.innerHTML = `<strong>甲车在后方，无法追上乙车</strong>
        <p>${rate ? "乙车每小时多行 " + (-rate) + " km，间距会增大" : "两车速度相同，间距始终为 " + gap + " km"}。动画演示前 2 小时。</p>`;
    }
    pause(0);
  }
  modes.forEach(btn => btn.addEventListener("click", () => {
    chase = btn.dataset.mode === "chase";
    setup();
  }));
  [distance,speedA,speedB].forEach(input => input.addEventListener("input",setup));
  progress.addEventListener("input", () => pause(progress.value/1000));
  play.addEventListener("click", () => {
    if (playing) return pause(part);
    const start = part === 1 ? 0 : part;
    playing = true;
    draw(start);
    animate((1-start)*6400, p => draw(start+p*(1-start)), () => {
      playing = false;
      draw(1);
    });
  });
  controls.querySelector("[data-reset]").addEventListener("click", () => {
    for (const input of [distance,speedA,speedB]) input.value = input.defaultValue;
    setup();
  });
  setup();
});
