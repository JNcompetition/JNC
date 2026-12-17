window.JNLab.register("water", ({stage, controls, report, animate, stop}) => {
  // 水箱内径 20 × 10 × 16 cm，实心块宽 5 cm、高 8 cm，外力控制浸入。
  // 在滑杆全部取值内，块底离箱底至少 0.8 cm，水面不超过 15.2 cm。
  const initial = [10, 8, 5], base = 20*10, blockH = 8;
  const params = [["原水深",8,12,1],["物块长度",4,16,4],["浸入深度",0,8,.1]];
  const fmt = n => Number(n.toFixed(2));
  let [start,length,dip] = initial, playing = false, direction = 1;
  stage.innerHTML = `<svg viewBox="0 0 600 360" role="img" aria-label="逐渐浸入长方体，观察水面升降。虚线表示原水位。">
    <defs>
      <linearGradient id="waterFace" x2="0" y2="1">
        <stop stop-color="#37dffa" stop-opacity=".52"/><stop offset="1" stop-color="#0964d8" stop-opacity=".62"/>
      </linearGradient>
      <linearGradient id="waterBlock" x2=".27" y2="1">
        <stop stop-color="#ffdf92"/><stop offset="1" stop-color="#f28b37"/>
      </linearGradient>
      <linearGradient id="waterTop" x2=".8" y2="1">
        <stop stop-color="#55dcff" stop-opacity=".35"/><stop offset="1" stop-color="#55f5ef" stop-opacity=".58"/>
      </linearGradient>
    </defs>
    <g stroke-linejoin="round" stroke-linecap="round"></g></svg>`;
  const scene = stage.querySelector("g");
  controls.innerHTML = params.map(([name,min,max,step],i) =>
    `<label>${name}<output></output><input type="range" aria-label="${name}" min="${min}" max="${max}" step="${step}" value="${initial[i]}"></label>`
  ).join("") +
    '<div class="lab-row"><button class="primary" data-action="immerse">浸入</button><button data-action="reset">重置</button></div>' +
    '<p>物块宽 5 cm、高 8 cm。保持浸入深度不变，把物块长度从 8 cm 调到 16 cm，水面上升的高度会怎样变化？</p>';
  const inputs = [...controls.querySelectorAll("input")];
  const outputs = controls.querySelectorAll("output");
  const [play,reset] = controls.querySelectorAll("button");

  // 用排水体积反推水深，再由水面位置推导物块的底面高度。
  function levels(start,length,dip) {
    const displaced = length*5*dip;
    const rise = displaced/base, level = start+rise;
    return {displaced,rise,level,bottom:level-dip};
  }
  function diagram(level, bottom) {
    // 斜投影每厘米沿长、宽、高方向分别平移 (12.8,0)、(6.6,-5)、(0,-12.8)。
    function pos(x,z,y) {return fmt(116+12.8*x+6.6*z)+","+fmt(316-5*z-12.8*y);}
    function plane(y, inset = false) {
      const l = inset ? 10-length/2 : 0, r = 20-l;
      const f = inset ? 2.5 : 0, b = 10-f;
      return [pos(l,f,y),pos(r,f,y),pos(r,b,y),pos(l,b,y)];
    }
    const face = (points,fill,stroke) =>
      `<polygon points="${points.join(" ")}" fill="${fill}" stroke="${stroke}" stroke-width="1.7"/>`;
    const wall = (a,b,i,fill,color) => face([a[i],a[i+1],b[i+1],b[i]],fill,color);
    const label = (x,y,s,fill="#cce8ff",anchor="end") =>
      `<text x="${x}" y="${y}" font-size="21" font-weight="600" text-anchor="${anchor}" fill="${fill}">${s}</text>`;
    const base = plane(0), rim = plane(16), surface = plane(level);
    const foot = plane(bottom,true), cut = plane(level,true), top = plane(bottom+blockH,true);
    const block = (p,q) => wall(p,q,0,"url(#waterBlock)","#ffdc95") + wall(p,q,1,"#cc6f2b","#ffcd83");
    const front = 316-12.8*level, ref = 316-12.8*start;
    let art = face(base,"#133e70","#589bcd") + wall(base,rim,2,"#123160","#5a98d8") +
      face([base[0],base[3],rim[3],rim[0]],"#11305b","#77b5e7") +
      wall(base,surface,2,"#1164a4","#53b3e7") +
      face([base[0],base[3],surface[3],surface[0]],"#185196","#6baade");
    if (dip > 0) art += block(foot,cut);
    art += face(surface,"url(#waterTop)","#72f4ff") +
      wall(base,surface,1,"#0b86de88","#6defff") +
      wall(base,surface,0,"url(#waterFace)","#7ceaff");
    if (dip < blockH) art += block(cut,top);
    art += face(top,"#ffe6a3","#fff4bf") +
      `<path d="M${cut[0]} L${cut[1]} ${cut[2]}" stroke="#baffff" stroke-width="2" fill="none"/>
      <path d="M${base[0]} L${rim[0]} ${rim[1]} ${rim[2]} ${base[2]} M${rim[1]} L${base[1]}" fill="none" stroke="#c5ebff" stroke-width="2" />
      <path d="M116 ${ref} H384" stroke="#ffd382" stroke-width="2.5" stroke-dasharray="7 7"/>
      <path d="M109 ${front} H372 L438 ${front-50} H456" fill="none" stroke="#9bf8ff" stroke-width="2.6"/>
      <path d="M20 33 H49" stroke="#ffd382" stroke-width="2.5" stroke-dasharray="6 5"/>` +
      label(58,40,"原水位","#ffdc96","start") +
      label(465,front-53,"现水深","#9ffaff","start") +
      label(465,front-25,fmt(level)+" cm","#dbffff","start") +
      label(246,347,"箱底 20 × 10 cm","#c5e5ff","middle") +
      label(90,83,"cm","#9dbbdd");
    for (let i = 0; i <= 16; i++) {
      const y = 316-12.8*i;
      art += `<path d="M${i%4 ? 106 : 97} ${y} H116" stroke="#95caed" stroke-width="1.6"/>`;
      if (i%4 === 0) art += label(88,y+7,i);
    }
    scene.innerHTML = art;
  }
  function update() {
    const {displaced,rise,level,bottom} = levels(start,length,dip);
    [start,length,dip].forEach((n,i) => {outputs[i].textContent = n+" cm";});
    inputs[2].value = dip;
    play.textContent = playing ? "暂停" : direction === 1 ? "浸入" : "提起";
    diagram(level,bottom);
    report.innerHTML = `<strong>水面上升 ${fmt(displaced)} ÷ 200 = ${fmt(rise)} cm</strong>
      <p>物块排水 ${length} × 5 × ${dip} = ${fmt(displaced)} cm³。箱底面积为 200 cm²，现水深 = ${start} + ${fmt(rise)} = ${fmt(level)} cm。</p>`;
  }
  function pause() {
    stop();
    playing = false;
  }
  inputs.forEach(input => input.addEventListener("input", () => {
    pause();
    [start,length,dip] = inputs.map(el => Number(el.value));
    direction = dip === blockH ? -1 : 1;
    update();
  }));
  play.addEventListener("click", () => {
    if (playing) {
      pause();
      update();
      return;
    }
    const from = dip, to = direction === 1 ? blockH : 0;
    playing = true;
    update();
    animate(Math.max(100,Math.abs(to-from)*540), p => {
      const value = Math.round((from+(to-from)*p)*10)/10;
      if (value !== dip) {dip = value; update();}
    }, () => {
      playing = false;
      dip = to;
      direction *= -1;
      update();
    });
  });
  reset.addEventListener("click", () => {
    pause();
    [start,length,dip] = initial;
    direction = 1;
    inputs.forEach((input,i) => {input.value = initial[i];});
    update();
  });
  update();
});
