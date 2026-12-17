window.JNLab.register("solid", ({stage, controls, report, animate, stop}) => {
  const initial = [6, 4, 3];
  const names = ["长", "宽", "高"];
  let size = initial.slice(), yaw = -.56, pitch = .48;
  let open = 0, direction = 1, playing = false, drag;
  const halfPi = Math.PI / 2;
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const colors = [
    ["#46c6ec", "#1668b3"], ["#bda5ff", "#6951da"], ["#60ecd0", "#148caa"]
  ];
  const gradients = colors.map(([a,b], i) =>
    `<linearGradient id="boxFace${i}" x2=".48" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`
  ).join("");
  stage.innerHTML = `<svg viewBox="0 0 600 360" role="img" tabindex="0"
    aria-label="长方体模型。拖动或按方向键旋转，展开时观察六个面的面积。"
    style="touch-action:none;cursor:grab;user-select:none">
    <defs>${gradients}</defs><g></g></svg>`;
  const svg = stage.querySelector("svg"), scene = svg.querySelector("g");
  controls.innerHTML = names.map((name, i) =>
    `<label>${name}<output></output><input type="range" aria-label="${name}" min="3" max="9" step="1" value="${initial[i]}"></label>`
  ).join("") +
    '<div class="lab-row"><button class="primary" data-action="fold">展开</button><button data-action="rotate">旋转 45°</button><button data-action="reset">重置</button></div>' +
    '<p>拖动模型，或选中图形后按方向键旋转。试试把三条棱调成一样长。</p>';
  const inputs = [...controls.querySelectorAll("input")];
  const values = controls.querySelectorAll("output");
  const [fold, rotate, reset] = controls.querySelectorAll("button");

  // 底面位于 xz 平面。四壁分别绕底边转动，盖板绕后壁的上棱再转相同角度。
  function model([l,w,h], angle) {
    const {sin,cos} = Math, x = l/2, z = w/2;
    const rise = h*cos(angle), out = h*sin(angle);
    const back = -z-out, top = rise+w*sin(2*angle), end = back+w*cos(2*angle);
    return [
      {type:0, a:l,b:w, p:[[-x,0,-z],[x,0,-z],[x,0,z],[-x,0,z]]},
      {type:0, a:l,b:w, p:[[-x,rise,back],[x,rise,back],[x,top,end],[-x,top,end]]},
      ...[-1,1].flatMap(s => [
        {type:1, a:w,b:h, p:[[s*x,0,-z],[s*x,0,z],[s*(x+out),rise,z],[s*(x+out),rise,-z]]},
        {type:2, a:l,b:h, p:[[-x,0,s*z],[x,0,s*z],[x,rise,s*(z+out)],[-x,rise,s*(z+out)]]}
      ])
    ];
  }

  function draw() {
    const [l,w,h] = size;
    const faces = model(size, open*halfPi);
    const a = yaw*(1-open), b = pitch+(halfPi-pitch)*open;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    function project([x,y,z]) {
      const depth = z*ca-x*sa;
      return [x*ca+z*sa,depth*sb-y*cb,depth*cb+y*sb];
    }
    const corners = faces.flatMap(face => face.p.map(project));
    const bounds = k => [Math.min(...corners.map(p=>p[k])), Math.max(...corners.map(p=>p[k]))];
    const [left,right] = bounds(0), [up,down] = bounds(1);
    const scale = Math.min((446+90*open)/(right-left),(260+62*open)/(down-up));
    function screen(p) {
      const [x,y,d] = project(p);
      return [300+(x-(left+right)/2)*scale, 174+6*open+(y-(up+down)/2)*scale, d];
    }
    for (const face of faces) {
      face.q = face.p.map(screen);
      face.depth = face.q.reduce((sum,p) => sum+p[2],0)/4;
    }
    const point = p => p[0].toFixed(2)+","+p[1].toFixed(2);
    const text = (x,y,value) => `<text x="${x}" y="${y+7}" font-size="21" font-weight="650" text-anchor="middle" stroke="#071c39" stroke-width="4" paint-order="stroke" fill="#f4fdff">${value}</text>`;
    const at = (p,q,t) => [p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
    const grid = (a,b,c,d,n) => {
      let path = "";
      for (let i=1; i<n; i++) path += "M"+point(at(a,b,i/n))+"L"+point(at(d,c,i/n));
      return path;
    };
    let content = "";
    for (const {q,type,a,b} of faces.sort((u,v) => u.depth-v.depth)) {
      const [p0,p1,p2,p3] = q;
      const lines = grid(p0,p1,p2,p3,a)+grid(p1,p2,p3,p0,b);
      content += `<polygon points="${q.map(point).join(" ")}" fill="url(#boxFace${type})" stroke="#c3f3ff" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="${lines}" stroke="#f1ffff" stroke-opacity=".33" stroke-width="1"/>`;
      if (open === 1) {
        const [x,y] = at(p0,p2,.5);
        content += text(x,y,a*b);
      }
    }
    if (open === 0) {
      const sx = Math.sign(ca)||1, sz = Math.sign(sa)||1;
      const marks = [
        screen([0,0,sx*w/2]), screen([-sz*l/2,0,0]), screen([sx*l/2,h/2,sz*w/2])
      ];
      marks.forEach(([x,y],i) => {
        content += text(x+(i===2 ? 37 : 0),y+(i===2 ? 0 : 25),names[i]+" "+size[i]);
      });
    }
    scene.innerHTML = content;
  }
  function update() {
    const [l,w,h] = size;
    values.forEach((o,i) => {o.textContent = size[i]+" cm";});
    const area = 2*(l*w+l*h+w*h), vol = l*w*h;
    report.innerHTML = `<strong>${l===w && w===h ? "正方体" : "长方体"} · 体积 ${l} × ${w} × ${h} = ${vol} cm³</strong>
      <p>表面积 = 2 ×（${l*w} + ${l*h} + ${w*h}）= ${area} cm²。展开图上同色的面面积相等，数字表示面积（cm²）。</p>`;
    fold.textContent = playing ? "暂停" : direction === 1 ? "展开" : "折回";
    rotate.disabled = open !== 0 || playing;
    svg.style.touchAction = rotate.disabled ? "auto" : "none";
    svg.style.cursor = rotate.disabled ? "default" : "grab";
    draw();
  }
  function turn(dx, dy) {
    if (rotate.disabled) return;
    yaw = Math.atan2(Math.sin(yaw+dx), Math.cos(yaw+dx));
    pitch = clamp(pitch+dy,.26,1.15);
    draw();
  }
  svg.addEventListener("pointerdown", e => {
    if (rotate.disabled || !e.isPrimary || e.button !== 0) return;
    svg.setPointerCapture(e.pointerId);
    drag = {x:e.clientX,y:e.clientY,id:e.pointerId};
    svg.style.cursor = "grabbing";
  });
  svg.addEventListener("pointermove", e => {
    if (!drag || e.pointerId !== drag.id) return;
    turn((e.clientX-drag.x)*.012,(drag.y-e.clientY)*.01);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  svg.addEventListener("lostpointercapture", () => {
    drag = null;
    svg.style.cursor = rotate.disabled ? "default" : "grab";
  });
  svg.addEventListener("keydown", e => {
    if (rotate.disabled || !["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    turn(e.key==="ArrowLeft" ? -.15 : e.key==="ArrowRight" ? .15 : 0,
         e.key==="ArrowDown" ? -.1 : e.key==="ArrowUp" ? .1 : 0);
  });
  inputs.forEach((input,i) => input.addEventListener("input", () => {
    size[i] = Number(input.value);
    update();
  }));
  rotate.addEventListener("click", () => turn(Math.PI/4,0));
  fold.addEventListener("click", () => {
    if (playing) {
      stop();
      playing = false;
      update();
      return;
    }
    const start = open, end = direction === 1 ? 1 : 0;
    playing = true;
    update();
    animate(Math.max(100,1800*Math.abs(end-start)), p => {
      open = start+(end-start)*p*p*(3-2*p);
      draw();
    }, () => {
      open = end;
      direction *= -1;
      playing = false;
      update();
    });
  });
  reset.addEventListener("click", () => {
    stop();
    playing = false;
    open = 0;
    direction = 1;
    yaw = -.56;
    pitch = .48;
    size = initial.slice();
    inputs.forEach((el,i) => {el.value = size[i];});
    update();
  });
  update();
});
