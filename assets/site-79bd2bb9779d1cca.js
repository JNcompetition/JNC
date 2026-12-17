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

;
/* 单位立方体的坐标都为整数。穿孔、剖层、表面积使用同一份占位数据。 */
window.JNLab.register("punch", ({stage,controls,report,signal}) => {
  stage.innerHTML = `<div class="pc-board">
    <div class="pc-caption"><span class="pc-name"></span><div><i></i>原表面<i></i>新露出</div></div>
    <div class="pc-space">
      <canvas aria-label="旋转观察模型。点击方块操作，方向键旋转，加减键缩放" tabindex="0"></canvas>
      <div class="pc-zoom"><button type="button" data-pc="in" aria-label="放大">＋</button><button type="button" data-pc="out" aria-label="缩小">−</button>
      <button type="button" data-pc="home" aria-label="还原视角" title="还原视角"><svg viewBox="0 0 24 24"><path d="m12 2 9 5v10l-9 5-9-5V7zm0 20V12L3 7m9 5 9-5"/></svg></button></div>
      <span class="pc-hint"></span>
    </div>
    <div class="pc-layer"><label>逐层看<input aria-label="从底部保留的层数" type="range" min="1"></label><output></output><button type="button" data-pc="all">全部</button></div>
  </div>`;
  controls.innerHTML = `<div class="pc-question"></div>
    <div class="pc-presets">${["完整","挖一角","单向孔","双向孔","三向孔"].map((s,i)=>'<button type="button" data-case="'+i+'">'+s+'</button>').join("")}</div>
    <label>每条棱的方块数<output data-n></output><input name="order" aria-label="每条棱的方块数" type="range" min="2" max="12" value="5"></label>
    <div class="lab-row pc-tools"><button type="button" data-tool="bore">贯穿打孔</button><button type="button" data-tool="one">挖一块</button><button type="button" data-tool="look">观察</button></div>
    <label data-size>方孔边长<output data-width></output><input name="radius" aria-label="方孔边长，1、3、5、7 格" type="range" min="0" max="3" value="0"></label>
    <div class="lab-row pc-history"><button type="button" data-pc="undo">撤销</button><button type="button" data-pc="redo">重做</button><button type="button" data-pc="reset">复原整块</button></div>
    <p class="pc-note"></p>`;
  const $ = s=>stage.querySelector(s)||controls.querySelector(s);
  const act = key=>$('[data-pc="'+key+'"]');
  const canvas=$("canvas"),ctx=canvas.getContext("2d"), order=$("[name=order]"), radius=$("[name=radius]");
  const layer=$(".pc-layer input"), status=$(".pc-hint");
  const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
  let n=5, level=n, cells, example, tool="bore", angles=[.63,.50], zoom=1, pan=[0,0];
  let hover=null, gesture=null, faces=[], frame=0, view, stats={}, past=[], future=[];
  const index=(x,y,z)=>x+n*(y+n*z);
  const coords=i=>[i%n, Math.floor(i/n)%n,Math.floor(i/(n*n))];
  const axes=["左右","上下","前后"];
  function volumeAt(p,axis,r) {
    const list=[];
    for(let i=0;i<cells.length;i++) {
      if (!cells[i]) continue;
      const q=coords(i);
      if (q.every((v,k)=>k===axis||Math.abs(v-p[k])<=r)) list.push(i);
    }
    return list;
  }
  function analyse() {
    let left=0, outer=0, inner=0, onLayer=0;
    for(let i=0;i<cells.length;i++) {
      if(!cells[i]) continue;
      left++;
      const q=coords(i);
      if(q[1]===level-1)onLayer++;
      for(let a=0;a<3;a++) for(const s of [-1,1]) {
        const v=q[a]+s;
        if(v<0 || v>=n)outer++;
        else if(!cells[i+s*n**a])inner++;
      }
    }
    stats={left,outer,inner,onLayer,lost:6*n*n-outer,all:inner+outer,gone:n**3-left};
  }
  const snapshot=()=>({cells:cells.slice(),example,n,level});
  function save(){
    past.push(snapshot());
    if(past.length>150)past.shift();
    future.length=0;
  }
  function restore(from,to){
    if(!from.length)return;
    to.push(snapshot());
    ({cells,example,n,level}=from.pop());
    hover=null;gesture=null;
    update();
  }
  function preset(id,size=n,remember=true){
    if(remember)save();
    n=size;level=n;example=id;
    cells=new Uint8Array(n**3).fill(1);
    if(id===1)cells[cells.length-1]=0;
    const mid=Math.floor((n-1)/2);
    // 三次都穿过同一个方块，后一次只移除仍存在的方块。
    for(const axis of [2,1,0].slice(0,Math.max(0,id-1))){
      for(const i of volumeAt([mid,mid,mid],axis,0))cells[i]=0;
    }
    hover=null;
    radius.value=0;
    resetView();
    update();
  }
  function update(){
    analyse();
    const {left,gone,inner,lost,all,onLayer}=stats;
    const side=2*(+radius.value)+1;
    order.value=n;
    $("[data-n]").textContent=n+" 块";
    $("[data-width]").textContent=side+" × "+side+" 格";
    $("[data-size]").hidden=tool!=="bore";
    controls.querySelectorAll("[data-case]").forEach(b=>b.setAttribute("aria-pressed",+b.dataset.case===example));
    controls.querySelectorAll("[data-tool]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tool===tool));
    act("undo").disabled=!past.length;
    act("redo").disabled=!future.length;
    layer.max=n;layer.value=level;
    act("all").disabled=level===n;
    $(".pc-layer output").textContent=level===n?"全部 "+n+" 层":"底部 "+level+" 层";
    $(".pc-name").textContent=n+" × "+n+" × "+n+" · 每块棱长 1 cm";
    const desc=["拼成一个大正方体","从顶角挖去一块","打一个贯穿孔","沿两个方向打孔，交于一块","沿三个方向打孔，交于一块","按现在的挖法"];
    $(".pc-question").textContent=(example<0?desc[5]:desc[example])+"，"+(example===0?"一共多少块？表面积是多少？":"还剩多少块？表面积变了吗？");
    const gestures=matchMedia("(pointer:coarse)").matches?"拖动旋转，点右侧按钮缩放。":"拖动旋转，按住 Shift 拖动可连续挖。";
    $(".pc-note").textContent=level<n?"剖层只用于观察，恢复全部后可继续挖。橙色表示实际新露出的面。":
      tool==="look"?"拖动旋转，点右侧按钮缩放或回到初始视角。":
      "点击方块"+(tool==="bore"?"沿所点面向内打孔，超出边界的部分自动截去。":"只挖掉这一块。")+gestures;
    const change=all-6*n*n;
    const delta=change===0?"不变":(change>0?"增加 ":"减少 ")+Math.abs(change)+" cm²";
    let how=example>=2?"第一孔挖去 "+n+" 块"+(example>2?"，其余每孔只新挖 "+(n-1)+" 块，交点只算一次。":"。"):
      example===1?"一个角消失了 3 个面，同时露出 3 个面。":example===0?"六个外表面，每面有 "+n+" × "+n+" 个小正方形。":"逐块数与空位相邻的面，两块贴合的面不计入。";
    // 只有中心孔不贴棱时，交点以外的孔段才都贡献四个孔壁面。
    let walls="";
    if (n>=3&&example>=2) {
      if(example===2)walls="孔穿过两个外面。每挖一块露出 4 个孔壁面，共 "+n+" × 4 = "+inner+" 个。";
      else {
        const cross=example===3?2:0;
        walls="除交点外，"+(gone-1)+" 块各露出 4 个孔壁面，交点处"+(cross?"还露出 2 个面":"六个方向都已挖通")+"，共 "+(gone-1)+" × 4"+(cross?" + 2":"")+" = "+inner+" 个。";
      }
    } else if (n===2&&example>=2) walls="孔紧贴棱角，挖去的方块也会带走侧面的方格，要把所有外面都数一遍。";
    report.innerHTML=`<div class="pc-results"><div>剩余方块<strong>${left} 块</strong></div><div>已挖去<strong>${gone} 块</strong></div><div>表面积<strong>${all} cm²</strong></div></div>
      <p>${how} 剩余体积为 ${n}³ − ${gone} = ${left} cm³。</p>
      ${walls?"<p>"+walls+"</p>":""}
      <p>原有 ${6*n*n} − 失去 ${lost} ＋ 新露出 ${inner} = ${all} cm²，表面积${delta}。</p>
      ${level<n?"<p>从底部数，第 "+level+" 层有 "+onLayer+" 块。上面统计的是完整模型。</p>":""}`;
    requestDraw();
  }

  // 正交相机，按视线深度由远及近绘制外露的朝向镜头的方格。
  function requestDraw(){
    if(!frame)frame=requestAnimationFrame(draw);
  }
  function resetView(){ angles=[.63,.50];zoom=1;pan=[0,0];hover=null;requestDraw(); }
  const corners=[[0,0],[1,0],[1,1],[0,1]];
  function draw(){
    frame=0;
    if(signal.aborted)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2.25,window.devicePixelRatio||1);
    if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
      canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    }
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
    const [yaw,pitch]=angles, c=Math.cos(yaw),s=Math.sin(yaw),u=Math.cos(pitch),v=Math.sin(pitch);
    const normals=[u*s,v,u*c], extent=Math.abs(c)+Math.abs(s);
    const scale=zoom*Math.min((w-66)/(n*extent),(h-34)/(n*extent*Math.abs(v)+level*u));
    const cx=w/2+pan[0]-7,cy=h/2+pan[1]-5;
    function at(p){
      const x=p[0]-n/2, y=p[1]-level/2,z=p[2]-n/2;
      const back=x*s+z*c;
      return [cx+scale*(x*c-z*s),cy+scale*(back*v-y*u),back*u+y*v];
    }
    view=at;
    const shadow=ctx.createRadialGradient(cx,0,0,cx,0,n*scale*.79);
    shadow.addColorStop(0,"#119aff73");shadow.addColorStop(.5,"#187fe934");shadow.addColorStop(1,"#13254500");
    ctx.save();ctx.translate(0,cy+(level*u+n*extent*Math.abs(v))*scale*.39);ctx.scale(1,.23);
    ctx.fillStyle=shadow;ctx.fillRect(0,-h,w,h*2);ctx.restore();
    faces=[];
    for(let i=0;i<cells.length;i++){
      if(!cells[i])continue;
      const p=coords(i);
      if(p[1]>=level)continue;
      const depth=at(p)[2];
      for(let a=0;a<3;a++){
        const dir=Math.sign(normals[a]);
        if(Math.abs(normals[a])<.0001)continue;
        const next=p[a]+dir;
        const internal=next>=0&&next<n;
        const occupied=internal&&cells[i+dir*n**a];
        if(occupied&&!(a===1&&next>=level))continue;
        const points=corners.map(([b,d])=>{
          const f=p.slice();
          if(dir>0)f[a]++;
          f[(a+1)%3]+=b;f[(a+2)%3]+=d;
          return at(f);
        });
        faces.push({points,i,a,depth,inside:internal&&!occupied});
      }
    }
    faces.sort((a,b)=>a.depth-b.depth);
    ctx.lineJoin="round";
    const hot=new Set(hover?targets(hover):[]);
    for(const {points,a,i,inside} of faces){
      const [a0,b0,c0,d0]=points;
      const g=ctx.createLinearGradient(a0[0],a0[1],c0[0],c0[1]);
      const palette=hot.has(i)?["#fff7b6","#ffb633"]:inside?[
        ["#ff9039","#a83f1e"],["#ffdd85","#ff9433"],["#ffbb4c","#ce5524"]
      ][a]:[["#5463cb","#27388f"],["#8bfbff","#21badf"],["#2689ed","#1455bc"]][a];
      g.addColorStop(0,palette[0]);g.addColorStop(1,palette[1]);
      ctx.beginPath();ctx.moveTo(...a0.slice(0,2));
      for(const p of [b0,c0,d0])ctx.lineTo(p[0],p[1]);
      ctx.closePath();
      ctx.fillStyle=g;ctx.fill();
      ctx.strokeStyle=inside?"#5c2f26":"#082857";
      ctx.lineWidth=clamp(scale*.045,1.1,2.5);ctx.stroke();
      ctx.strokeStyle=inside?"#ffe4ac99":"#bcf5ffab";
      ctx.lineWidth=clamp(scale*.018,.5,1);ctx.stroke();
    }
    if(!faces.length){
      ctx.textAlign="center";ctx.fillStyle="#cce5ff";ctx.font="15px sans-serif";
      ctx.fillText(stats.left?"这些层没有方块":"已全部挖空，可撤销或复原",w/2,h/2);
    }
    if(hover&&tool==="bore"&&level===n)guide(hover);
    status.textContent=hover&&hot.size?(tool==="bore"?axes[hover.a]+"贯穿":"挖去单块")+
      (stage.closest(".lab-conceal")?"":" · 将挖去 "+hot.size+" 块"):level<n?"剖层观察": "拖动旋转";
    act("in").disabled=zoom>=2.5;
    act("out").disabled=zoom<=.55;
  }
  function guide(face){
    const p=coords(face.i), r=+radius.value;
    const corners=[];
    for(let i=0;i<8;i++)corners.push(view(p.map((v,k)=>k===face.a?((i>>k&1)?n:0):clamp(v+((i>>k&1)?r+1:-r),0,n))));
    ctx.save();ctx.setLineDash([5,4]);ctx.strokeStyle="#ffec95";ctx.lineWidth=1.6;ctx.beginPath();
    corners.forEach((p,i)=>{
      for(const bit of [1,2,4])if(!(bit&i)){
        ctx.moveTo(p[0],p[1]);ctx.lineTo(corners[i|bit][0],corners[i|bit][1]);
      }
    });
    ctx.stroke();ctx.restore();
  }
  function hit(e){
    if(level!==n||tool==="look")return null;
    const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    for(let i=faces.length-1;i>=0;i--){
      const {points}=faces[i];
      let sign=0, inside=true;
      for(let j=0;j<4;j++){
        const [a,b]=points[j],[c,d]=points[(j+1)%4];
        const side=Math.sign((c-a)*(y-b)-(d-b)*(x-a));
        if(sign&&side&&sign!==side){inside=false;break;}
        if(side)sign=side;
      }
      if(inside)return faces[i];
    }
    return null;
  }
  function targets(f){
    if(!f||tool==="look"||level<n)return [];
    if(tool==="one")return cells[f.i]?[f.i]:[];
    return volumeAt(coords(f.i),f.a,+radius.value);
  }
  function apply(face,stroke){
    const list=targets(face);
    if(!list.length)return;
    if(!stroke.edited)save();
    stroke.edited=true;example=-1;
    for(const i of list)cells[i]=0;
    hover=null;update();
  }
  function rotate(dx,dy){
    angles[0]-=dx;
    angles[1]=clamp(angles[1]+dy,-1.54,1.54);
    hover=null;requestDraw();
  }
  function magnify(r){
    zoom=clamp(zoom*r,.55,2.5);hover=null;
    if(zoom<=1)pan=[0,0];
    requestDraw();
  }
  canvas.addEventListener("pointerdown",e=>{
    if(!e.isPrimary||e.button>2)return;
    canvas.setPointerCapture(e.pointerId);
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,pan:e.button===1,
      brush:e.shiftKey&&e.button===0,click:e.button===0&&tool!=="look"};
    if(gesture.brush)apply(hit(e),gesture);
    else if(gesture.click)hover=hit(e);
    requestDraw();
  });
  canvas.addEventListener("pointermove",e=>{
    if(!gesture){
      const next=hit(e);
      if(hover?.i!==next?.i||hover?.a!==next?.a){hover=next;requestDraw();}
      return;
    }
    if(gesture.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!gesture.moved && Math.hypot(dx,dy)<5)return;
    gesture.moved=true;
    if(gesture.brush)apply(hit(e),gesture);
    else if(gesture.pan){
      pan=[clamp(pan[0]+dx,-canvas.clientWidth*.44,canvas.clientWidth*.44),
        clamp(pan[1]+dy,-canvas.clientHeight*.44,canvas.clientHeight*.44)];
      requestDraw();
    }else rotate(dx*.012,dy*.012);
    gesture.x=e.clientX;gesture.y=e.clientY;
  });
  canvas.addEventListener("pointerup",e=>{
    if(!gesture||gesture.id!==e.pointerId)return;
    if(gesture.click&&!gesture.moved&&!gesture.brush&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<5)apply(hit(e),gesture);
    gesture=null;hover=null;requestDraw();
  });
  canvas.addEventListener("lostpointercapture",()=>{gesture=null;hover=null;requestDraw();});
  canvas.addEventListener("pointerleave",()=>{hover=null;requestDraw();});
  canvas.addEventListener("contextmenu",e=>e.preventDefault());
  canvas.addEventListener("wheel",e=>{
    if(e.ctrlKey)return;
    e.preventDefault();magnify(e.deltaY<0?1.1:1/1.1);
  },{passive:false});
  canvas.addEventListener("keydown",e=>{
    if(e.key==="+"||e.key==="=")magnify(1.15);
    else if(e.key==="-")magnify(1/1.15);
    else if(e.key.startsWith("Arrow"))rotate(e.key==="ArrowLeft"?-.18:e.key==="ArrowRight" ? .18 : 0,e.key==="ArrowUp"?-.14:e.key==="ArrowDown" ? .14 : 0);
    else return;
    e.preventDefault();
  });
  const undo=()=>restore(past,future),redo=()=>restore(future,past);
  window.addEventListener("keydown",e=>{
    if(!(e.ctrlKey||e.metaKey)||e.altKey)return;
    const k=e.key.toLowerCase();
    if(k==="z"||k==="y"){
      e.preventDefault();
      if(k==="y"||e.shiftKey)redo();else undo();
    }
  },{signal});
  act("undo").onclick=undo;act("redo").onclick=redo;
  act("reset").onclick=()=>preset(0);
  act("all").onclick=()=>{level=n;update();};
  act("in").onclick=()=>magnify(1.2);
  act("out").onclick=()=>magnify(1/1.2);
  act("home").onclick=resetView;
  layer.oninput=()=>{level=+layer.value;hover=null;update();};
  order.oninput=()=>preset(Math.max(0,example),+order.value);
  radius.oninput=update;
  for(const b of controls.querySelectorAll("[data-case]"))b.onclick=()=>preset(+b.dataset.case);
  for(const b of controls.querySelectorAll("[data-tool]"))b.onclick=()=>{tool=b.dataset.tool;hover=null;level=n;update();};
  if("ResizeObserver" in window){
    const ro=new ResizeObserver(requestDraw);
    ro.observe(canvas);
    signal.addEventListener("abort",()=>ro.disconnect(),{once:true});
  }else window.addEventListener("resize",requestDraw,{signal});
  signal.addEventListener("abort",()=>cancelAnimationFrame(frame),{once:true});
  preset(4,5,false);
});

;
/* 立体几何小课。坐标顺序是长、宽、高。格子归属取决于原位置，与拉开程度、遮挡无关。 */
(() => {
  const edges = ["长","宽","高"];
  const names = ["内部","面内","棱上","顶点"];
  const order = [3,2,1,0];
  const range = (key,label,min,max,value) =>
    `<label>${label}<output></output><input type="range" name="${key}" aria-label="${label}" min="${min}" max="${max}" value="${value}"></label>`;
  const actions = '<div class="lab-row"><button type="button" class="primary" data-spread></button><button type="button" data-reset>重置</button></div>';
  const clamp = (x,low,high) => Math.max(low,Math.min(high,x));

  // 画布在尺寸、视角或模型变化时才重画。依据正交相机深度从远向近画凸块。
  function model({stage,signal,animate,stop},paint) {
    stage.innerHTML = `<div class="sl-legend">
      <b></b><span><i></i>${paint?"涂色面":"新切面"}<i></i>${paint?"未涂面":"原外面"}</span>
    </div>
    <canvas class="sl-canvas" width="620" height="340" role="img" tabindex="0"></canvas>
    <div class="sl-foot"><span>拖动或按方向键旋转</span><button type="button" data-view>复原视角</button></div>`;
    const canvas = stage.querySelector("canvas"), ctx = canvas.getContext("2d");
    const heading = stage.querySelector("b");
    let yaw,tilt,spread,box,drag,running=false;
    const cool = [["#66d4ff","#136cc5"],["#489ff4","#194597"],["#b5f8ff","#51b9fa"]];
    const warm = [["#ffca61","#e7741a"],["#ffa43c","#ba4211"],["#fff4af","#ffc04b"]];
    const view = () => { yaw=.61; tilt=.49; };
    view();
    const rest = paint ? .34 : .85;
    spread = rest;
    function draw() {
      if (!box || signal.aborted) return;
      const {dims,counts,blocks} = box;
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (w<1 || h<1) return;
      const density = Math.min(devicePixelRatio || 1,2);
      const px = Math.round(w*density), py = Math.round(h*density);
      if (canvas.width!==px || canvas.height!==py) {canvas.width=px;canvas.height=py;}
      ctx.setTransform(density,0,0,density,0,0);
      ctx.clearRect(0,0,w,h);
      const cy=Math.cos(yaw), sy=Math.sin(yaw), ct=Math.cos(tilt), st=Math.sin(tilt);
      const axes = [[cy,st*sy,ct*sy],[sy,-st*cy,-ct*cy],[0,-ct,st]];
      const unit = counts.map((n,k)=>dims[k]/n);
      const gap = spread*(paint ? .48 : Math.max(...dims)*.23);
      const span = dims.map((len,k)=>len+gap*(counts[k]-1));
      const extent = k=>axes.reduce((sum,a,i)=>sum+Math.abs(a[k])*span[i],0);
      const scale = Math.min((w-22)/extent(0),(h-12)/extent(1));
      const mid = [w/2,h/2];
      function point(pos) {
        return [0,1,2].map(k=>(mid[k]||0)+scale*(axes[0][k]*pos[0]+axes[1][k]*pos[1]+axes[2][k]*pos[2]));
      }
      // 三个可见面的相对顶点对所有小块相同。
      const signs = axes.map(a=>a[2]>0?1:-1);
      const faces = axes.map((a,i)=>{
        if (Math.abs(a[2])<.001) return null;
        const j=(i+1)%3, k=(i+2)%3;
        const u=unit[i]*signs[i]/2;
        const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([l,r])=>{
          const x=unit[j]*l/2, y=unit[k]*r/2;
          return [0,1].map(d=>scale*(a[d]*u+axes[j][d]*x+axes[k][d]*y));
        });
        const path = new Path2D();
        corners.forEach(([x,y],n)=>n?path.lineTo(x,y):path.moveTo(x,y));
        path.closePath();
        const gradients=[cool,warm].map(palette=>{
          const xs=corners.map(p=>p[0]), ys=corners.map(p=>p[1]);
          const g=ctx.createLinearGradient(Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys));
          g.addColorStop(0,palette[i][0]); g.addColorStop(1,palette[i][1]);
          return g;
        });
        return {path,gradients};
      });
      const centers = blocks.map(p=>{
        const pos=p.map((n,i)=>(n-(counts[i]-1)/2)*(unit[i]+gap));
        return {p,q:point(pos)};
      }).sort((a,b)=>a.q[2]-b.q[2]);
      const shadow=ctx.createRadialGradient(w/2,h*.86,1,w/2,h*.86,h*.65);
      shadow.addColorStop(0,"#398dff29");shadow.addColorStop(1,"#398dff00");
      ctx.fillStyle=shadow;ctx.fillRect(0,0,w,h);
      ctx.lineJoin="round";
      function frame() {
        const corner=mask=>point(span.map((length,k)=>length*((mask&(1<<k)) ? .5 : -.5)));
        ctx.save();ctx.strokeStyle="#b2d6ff9c";ctx.lineWidth=1;ctx.setLineDash([4,5]);
        ctx.beginPath();
        for (let i=0;i<8;i++) for (const bit of [1,2,4]) {
          if (i&bit) continue;
          const p=corner(i),q=corner(i|bit);
          ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);
        }
        ctx.stroke();ctx.restore();
      }
      if (paint && blocks.length < counts[0]**3) frame();
      for (const {p,q:[x,y]} of centers) {
        ctx.setTransform(density,0,0,density,x*density,y*density);
        for (let i=0;i<3;i++) {
          if (!faces[i]) continue;
          const {path,gradients}=faces[i];
          const outer=p[i]===(signs[i]>0?counts[i]-1:0);
          const gold=paint===outer;
          ctx.fillStyle=gradients[gold?1:0];
          ctx.fill(path);
          ctx.strokeStyle="#0a1d42";ctx.lineWidth=paint?1.2:1.5;ctx.stroke(path);
          ctx.strokeStyle=gold?"#fff0c3bc":"#c3f6ffad";ctx.lineWidth=paint ? .52 : .8;ctx.stroke(path);
        }
      }
      ctx.setTransform(density,0,0,density,0,0);
      if (!blocks.length) {
        ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#daeaff";
        ctx.font="bold 14px sans-serif";ctx.fillText("所选范围内没有这类方块",w/2,h/2);
      }
    }
    function turn(a,b) {yaw+=a;tilt=clamp(tilt+b,-1.5,1.5);draw();}
    canvas.addEventListener("pointerdown",e=>{
      if (!e.isPrimary || e.button!==0) return;
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    });
    canvas.addEventListener("pointermove",e=>{
      if (e.pointerId!==drag?.id) return;
      turn((e.clientX-drag.x)*.012,(drag.y-e.clientY)*.012);
      drag.x=e.clientX;drag.y=e.clientY;
    });
    canvas.addEventListener("lostpointercapture",()=>{drag=null;});
    canvas.addEventListener("keydown",e=>{
      const move={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,.16],ArrowDown:[0,-.16]}[e.key];
      if (!move) return;
      e.preventDefault();turn(...move);
    });
    stage.querySelector("[data-view]").onclick=()=>{view();draw();};
    if ("ResizeObserver" in window) {
      const observer=new ResizeObserver(draw);
      observer.observe(canvas);
      signal.addEventListener("abort",()=>observer.disconnect(),{once:true});
    } else window.addEventListener("resize",draw,{signal});
    function label(btn) {btn.textContent=running?"暂停":goal===1?"拉开观察":"合拢观察";}
    let goal=0;
    return {
      set(data,caption,btn) {
        box=data;
        heading.textContent=caption;
        canvas.setAttribute("aria-label",caption+"，可用方向键旋转");
        label(btn); draw();
      },
      play(btn) {
        if (running) {stop();running=false;label(btn);return;}
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
          spread=goal;goal=1-goal;label(btn);draw();return;
        }
        const start=spread;
        running=true;
        btn.textContent="暂停";
        animate(650,p=>{spread=start+(goal-start)*p*p*(3-2*p);draw();},()=>{
          spread=goal;goal=1-goal;running=false;label(btn);draw();
        });
      },
      reset() {stop();running=false;goal=0;spread=rest;view();}
    };
  }

  window.JNLab.register("paint",context=>{
    const {controls,report}=context;
    const cube=model(context,true);
    controls.innerHTML=`
      <p class="sl-task">把正方体六面涂成金色，再切成相同的小正方体。涂了三面、两面、一面和没涂色的各有多少块？</p>
      ${range("order","每条棱等分",2,10,5)}
      <div class="sl-filter" role="group" aria-label="按涂色面数筛选">
        <button type="button" data-coated="all">全部方块</button>
        ${order.map(i=>`<button type="button" data-coated="${i}">${i} 面<span>${names[i]}</span></button>`).join("")}
      </div>
      ${range("layers","从底部看",1,5,5)}
      ${actions}`;
    const [size,layers]=controls.querySelectorAll("input");
    const [num,level]=controls.querySelectorAll("output");
    const play=controls.querySelector("[data-spread]");
    const filters=controls.querySelectorAll("[data-coated]");
    let focus="all";
    function update() {
      const n=+size.value,depth=+layers.value;
      const m=n-2,blocks=[];
      const formulas=[`${m} × ${m} × ${m}`,`6 × ${m} × ${m}`,`12 × ${m}`];
      const totals=[m**3,6*m*m,12*m,8];
      const note=["扣掉两侧表层，内部每条棱还剩 "+m+" 块。","每个面扣掉四周一圈，余下 "+m+" × "+m+" 块。","每条棱去掉两端的顶点，余下 "+m+" 块。","只有顶点处的小方块同时露出三个面。"];
      for (let x=0;x<n;x++) for (let y=0;y<n;y++) for (let z=0;z<depth;z++) {
        const cell=[x,y,z], coated=cell.filter(i=>i===0 || i===n-1).length;
        if (focus==="all" || +focus===coated) blocks.push(cell);
      }
      num.textContent=n+" 份";
      level.textContent=depth===n?"全部 "+n+" 层":"下方 "+depth+" 层";
      filters.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.coated===focus)));
      const kind=focus==="all"?"全部":focus==="0"?"未涂色":focus+" 面涂色";
      const dims=[n,n,n];
      cube.set({dims,counts:dims,blocks},kind+" · "+depth+" / "+n+" 层",play);
      const selected=focus==="all"?`整块共有 ${n} × ${n} × ${n} = ${n**3} 块`
        :`${kind}的有 ${totals[focus]} 块`;
      let reason=focus==="all"?"按原来的位置分类，每块只算一次。点选类别查看对应算式。"
        :note[focus]+(focus==="3"?"":` ${formulas[focus]} = ${totals[focus]}（块）。`);
      if (n===2) reason="每条棱只分成两份，8 块都在顶点处，每块恰好有三面涂色。";
      if (depth<n) reason+=` 当前下方 ${depth} 层显示 ${blocks.length} 块，下表按整个正方体统计。`;
      report.innerHTML=`<strong>${selected}</strong><p>${reason}</p>
        <div class="sl-totals">${order.map(k=>`<span class="${String(k)===focus?"chosen":""}">${k} 面<b>${totals[k]}</b></span>`).join("")}</div>`;
    }
    function resize() {
      layers.max=size.value;
      layers.value=size.value;
      update();
    }
    size.addEventListener("input",resize);
    layers.addEventListener("input",update);
    filters.forEach(btn=>btn.onclick=()=>{focus=btn.dataset.coated;layers.value=size.value;update();});
    play.onclick=()=>cube.play(play);
    controls.querySelector("[data-reset]").onclick=()=>{
      cube.reset();size.value=5;focus="all";resize();
    };
    update();
  });

  window.JNLab.register("slice",context=>{
    const {controls,report}=context;
    const cube=model(context,false);
    const dims=[6,4,3], initial=[3,2,1];
    controls.innerHTML=`
      <p class="sl-task">把长方体的长、宽、高等分，在分点处垂直切开。分成几块？总表面积增加了多少？</p>
      <div class="sl-dims" role="group" aria-label="原长方体的尺寸，单位厘米">
        ${edges.map((name,i)=>`<label>${name}<input aria-label="${name}（厘米）" type="number" inputmode="numeric" min="1" max="30" step="1" value="${dims[i]}"></label>`).join("")}
      </div>
      ${edges.map((name,i)=>range("split"+i,"沿"+name+"等分",1,5,initial[i])).join("")}
      ${actions}`;
    const lengths=[...controls.querySelectorAll("input[type=number]")];
    const splits=[...controls.querySelectorAll("input[type=range]")];
    const labels=controls.querySelectorAll("output");
    const play=controls.querySelector("[data-spread]");
    function update() {
      const d=lengths.map((el,i)=>Number(el.value)||dims[i]);
      const counts=splits.map(input=>+input.value);
      const blocks=[];
      for (let x=0;x<counts[0];x++) for (let y=0;y<counts[1];y++) for (let z=0;z<counts[2];z++) blocks.push([x,y,z]);
      labels.forEach((out,i)=>out.textContent=counts[i]===1?"不切":counts[i]+" 份 · "+(counts[i]-1)+" 刀");
      cube.set({dims:d,counts,blocks},d.join(" × ")+" cm",play);
      const [l,w,h]=d;
      const old=2*(l*w+l*h+w*h), area=[w*h,l*h,l*w];
      const add=counts.reduce((sum,n,i)=>sum+2*(n-1)*area[i],0);
      const rows=counts.map((n,i)=>n===1?"":`<p>把${edges[i]}分为 ${n} 份，切 ${n-1} 刀。每个切面 ${d[(i+1)%3]} × ${d[(i+2)%3]} = ${area[i]}&nbsp;cm²，增加 2 × ${n-1} × ${area[i]} = ${2*(n-1)*area[i]}&nbsp;cm²。</p>`).join("");
      report.innerHTML=`<strong>${counts.join(" × ")} = ${blocks.length} 块 · 表面积增加 ${add} cm²</strong>
        ${rows || "<p>三个方向都不切，外表面不变。拖动滑块试试。</p>"}
        <p>每一刀贯穿原长方体，新增两个相同的面。总表面积为 ${old} + ${add} = ${old+add}&nbsp;cm²，体积总和仍为 ${l*w*h}&nbsp;cm³。</p>`;
    }
    lengths.forEach((el,i)=>{
      el.addEventListener("input",()=>{
        if (el.value!=="") el.value=clamp(Math.round(+el.value),1,30);
        update();
      });
      el.addEventListener("change",()=>{if (!el.value) el.value=dims[i];update();});
    });
    splits.forEach(input=>input.addEventListener("input",update));
    play.onclick=()=>cube.play(play);
    controls.querySelector("[data-reset]").onclick=()=>{
      cube.reset();lengths.forEach((input,i)=>input.value=dims[i]);
      splits.forEach((input,i)=>input.value=initial[i]);update();
    };
    update();
  });
})();

;
window.JNLab.register("views", ({stage, controls, report, stop, animate}) => {
  // 每行按从前到后排列，每列按从左到右排列。正视图取同列高度最大值，右视图取同行高度最大值。
  const W = 4, D = 3, H = 4;
  const examples = [
    ["阶梯", [1,0,1,0, 1,2,2,0, 0,2,3,4]],
    ["双塔", [1,1,0,1, 4,0,1,4, 2,1,1,2]],
    ["回廊", [1,1,0,2, 2,0,0,3, 3,2,2,3]]
  ];
  const pi2 = Math.PI/2;
  const names = ["立体图","正视图","右视图","俯视图"];
  const angles = [[.61,.52],[0,0],[pi2,0],[0,pi2]];
  let example = 0, heights = examples[0][1].slice(), delta = 1, view = 0;
  let [yaw, pitch] = angles[0], active = -1;
  const past = [];
  stage.innerHTML = `
    <div class="bv-shell">
      <div class="bv-model">
        <div class="bv-head"><span aria-live="polite"></span>
          <button type="button" data-bv-view="0">立体图</button>
        </div>
        <svg viewBox="0 0 400 308" role="img">
          <defs>
            ${[["#60dcff","#2077dc"],["#9989fa","#4a42bb"],["#9cfff6","#22bfbb"],["#fff6be","#ffab44"]].map(([a,b],i)=>
              `<linearGradient id="bvFace${i}" x2=".37" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`).join("")}
            <radialGradient id="bvPool"><stop stop-color="#19cefd" stop-opacity=".32"/><stop offset="1" stop-color="#227fff" stop-opacity="0"/></radialGradient>
          </defs><g></g>
        </svg>
      </div>
      <div class="bv-strip" role="group" aria-label="点击视图转换观察方向">
        ${names.slice(1).map((n,i)=>`<button type="button" data-bv-view="${i+1}"><svg aria-hidden="true"></svg><span>${n}</span></button>`).join("")}
      </div>
    </div>
    <div class="bv-question">只要求正视图和俯视图不变，最少、最多各要几块积木？</div>`;
  const row = (items,attr) => '<div class="lab-row">'+items.map((t,i)=>`<button type="button" ${attr}="${i}">${t}</button>`).join("")+'</div>';
  controls.innerHTML = `
    ${row(examples.map(e=>e[0]),"data-bv-example")}
    <div class="bv-builder">
      <div class="bv-tools"><b>俯视搭建</b>${row(["＋ 加一层","− 减一层"],"data-bv-edit")}</div>
      <div class="bv-board" role="group" aria-label="从上面看，点击格子改变这一摞的高度">
        ${Array.from({length:W*D},(_,i)=>`<button type="button" data-bv-cell="${(D-1-Math.floor(i/W))*W+i%W}"></button>`).join("")}
      </div>
      <div class="bv-front">▲ 正面</div>
      <p>数字表示这一摞的高度。每格最多搭 4 层，中间不能悬空。点小图可换视角。</p>
    </div>
    <div class="lab-row"><button type="button" data-bv-min>最少搭法</button><button type="button" data-bv-max>最多搭法</button></div>
    <div class="lab-row"><button type="button" data-bv-undo>撤销</button><button type="button" data-bv-reset>重置</button></div>`;
  const svg = stage.querySelector(".bv-model svg");
  const scene = svg.querySelector("g");
  const head = stage.querySelector(".bv-head span");
  const views = [...stage.querySelectorAll("[data-bv-view]")];
  const cells = [...controls.querySelectorAll("[data-bv-cell]")];
  const undo = controls.querySelector("[data-bv-undo]");
  const sum = a=>a.reduce((x,y)=>x+y,0);

  function measure(h) {
    const front = Array(W).fill(0), right = Array(D).fill(0), occupied = Array(W).fill(0);
    h.forEach((v,i)=>{
      const x = i%W, z = Math.floor(i/W);
      front[x] = Math.max(front[x],v);
      right[z] = Math.max(right[z],v);
      if (v) occupied[x]++;
    });
    // 同一列中只需一摞达到最高层，其余非空位置各留一块即可。
    const least = h.map(v=>Number(v>0));
    front.forEach((v,x)=>{
      if (v) least[h.findIndex((n,i)=>i%W===x && n===v)] = v;
    });
    const most = h.map((v,i)=>v ? front[i%W] : 0);
    return {front,right,occupied,least,most};
  }

  function draw() {
    const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    const high = Math.max(2,...heights);
    const wide = W*ca+D*sa, tall = (W*sa+D*ca)*sb+high*cb;
    const scale = Math.min(340/wide,262/tall);
    function p(x,z,y) {
      x-=W/2; z-=D/2;
      return [(200+scale*(x*ca+z*sa)).toFixed(2),(146+scale*((x*sa-z*ca)*sb-(y-high/2)*cb)).toFixed(2)];
    }
    function tile(points,fill,stroke="#c9faff",width=1.15) {
      return `<polygon points="${points.join(" ")}" fill="${fill}" stroke="${stroke}" stroke-linejoin="round" stroke-width="${width}"/>`;
    }
    let buffer = `<ellipse cx="200" cy="${146+scale*high*cb/2}" rx="${scale*wide*.68}" ry="${Math.max(12,scale*(W*sa+D*ca)*sb*.78)}" fill="url(#bvPool)"/>`;
    const blocks = [];
    heights.forEach((h,i)=>{
      const x=i%W, z=Math.floor(i/W);
      if (sb>.001) buffer+=tile([p(x,z,0),p(x+1,z,0),p(x+1,z+1,0),p(x,z+1,0)],
        active===i ? "#fbb43966" : "#24528155",active===i?"#ffe792":"#619adc85",1);
      for(let y=0;y<h;y++) blocks.push({x,z,y,i,depth:(x*sa-z*ca)*cb+y*sb});
    });
    blocks.sort((a,b)=>a.depth-b.depth);
    for(const {x,z,y,i} of blocks) {
      const face = (points,n)=>tile(points,`url(#bvFace${active===i?3:n})`,active===i?"#fff4c6":"#c9faff");
      if (ca*cb>.001 && (!z||heights[i-W]<=y)) buffer+=face([p(x,z,y),p(x+1,z,y),p(x+1,z,y+1),p(x,z,y+1)],0);
      if (sa*cb>.001 && (x===W-1||heights[i+1]<=y)) buffer+=face([p(x+1,z,y),p(x+1,z+1,y),p(x+1,z+1,y+1),p(x+1,z,y+1)],1);
      if (sb>.001 && y===heights[i]-1) buffer+=face([p(x,z,y+1),p(x+1,z,y+1),p(x+1,z+1,y+1),p(x,z+1,y+1)],2);
    }
    if (view===0 && yaw===angles[0][0] && pitch===angles[0][1]) {
      const label=(pos,a,t,c)=>`<text text-anchor="middle" transform="translate(${pos.join(' ')}) rotate(${a})" y="21" fill="${c}" font-weight="600" font-size="15">${t}</text>`;
      buffer+=label(p(W/2,0,0),Math.atan2(sa*sb,ca)*180/Math.PI,"正面","#83daff");
      buffer+=label(p(W,D/2,0),-Math.atan2(ca*sb,sa)*180/Math.PI,"右面","#c7b8ff");
    }
    if (!blocks.length) buffer+=`<text x="200" y="143" text-anchor="middle" fill="#e0edff" font-size="17">请在俯视格中添加积木</text>`;
    scene.innerHTML=buffer;
  }

  function projection(index,cols,rows,occupied,description) {
    const thumb=views[index].querySelector("svg");
    thumb.setAttribute("viewBox",`0 0 ${cols*20} ${rows*20}`);
    let tiles="";
    for(let y=0;y<rows;y++) for(let x=0;x<cols;x++) {
      tiles+=`<rect x="${20*x+1}" y="${20*(rows-1-y)+1}" width="18" height="18" rx="2.5" fill="${occupied(x,y)?"currentColor":"#254164"}"/>`;
    }
    thumb.innerHTML=tiles;
    views[index].setAttribute("aria-label",names[index]+"，"+description);
  }

  function showView(i) {
    stop();
    view=i;
    views.forEach((b,j)=>b.setAttribute("aria-pressed",j===view));
    const [startA,startB]=[yaw,pitch], [a,b]=angles[i];
    const finish=()=>{yaw=a;pitch=b;draw();};
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion==="off") finish();
    else animate(460,t=>{const f=t*t*(3-2*t);yaw=startA+(a-startA)*f;pitch=startB+(b-startB)*f;draw();},finish);
  }
  function editMode(n) {
    delta=n;
    controls.querySelectorAll("[data-bv-edit]").forEach((b,i)=>b.setAttribute("aria-pressed",n===(i?-1:1)));
    cells.forEach(cell=>{
      const i=+cell.dataset.bvCell,value=heights[i];
      const forbidden=value+delta<0||value+delta>H;
      cell.setAttribute("aria-disabled",forbidden);
      cell.setAttribute("aria-label",`从左第${i%W+1}列，从前第${Math.floor(i/W)+1}排，高${value}，${delta>0?"加":"减"}一层`);
      cell.dataset.level=value;
      cell.textContent=value||"·";
    });
  }
  function update() {
    const {front,right,occupied,least,most}=measure(heights);
    const total=sum(heights);
    head.textContent=`已搭 ${total} 块`;
    svg.setAttribute("aria-label",`积木模型，共${total}块`);
    projection(1,W,H,(x,y)=>y<front[x],"从左到右高度为"+front.join("、"));
    projection(2,D,H,(x,y)=>y<right[x],"从前到后高度为"+right.join("、"));
    projection(3,W,D,(x,y)=>heights[x+W*y],"从前到后各排占用格数为"+Array.from({length:D},(_,z)=>sum(heights.slice(z*W,z*W+W).map(Boolean))).join("、"));
    controls.querySelectorAll("[data-bv-example]").forEach((b,i)=>b.setAttribute("aria-pressed",i===example));
    undo.disabled=!past.length;
    editMode(delta);
    const terms = product=>front.map((h,x)=>product ? h*occupied[x] : h+Math.max(0,occupied[x]-1)).join(" + ");
    report.innerHTML=`<strong>最少 ${sum(least)} 块，最多 ${sum(most)} 块</strong>
      <p>从左往右看，${W} 列各有 ${occupied.join("、")} 个位置放了积木，最高分别为 ${front.join("、")} 层。</p>
      <p>最少时，每个有积木的列只把一摞搭到最高，其余各放一块。${terms(false)} = ${sum(least)} 块。</p>
      <p>最多时，每一摞都搭到本列最高。${terms(true)} = ${sum(most)} 块。右视图可以改变。</p>`;
    draw();
  }
  function change(next) {
    if(next.every((v,i)=>v===heights[i])) return;
    past.push(heights);
    if (past.length>100) past.shift();
    heights=next;
    update();
  }
  function reset(i) {
    example=i;
    heights=examples[i][1].slice();
    past.length=0;
    active=-1;
    delta=1;
    update();
    showView(0);
  }
  views.forEach((b,i)=>b.onclick=()=>showView(i===view?0:i));
  cells.forEach(cell=>{
    const i=+cell.dataset.bvCell;
    const highlight=v=>{active=v;draw();};
    cell.onpointerenter=e=>{if (e.pointerType!=="touch") highlight(i);};
    cell.onpointerleave=()=>highlight(-1);
    cell.onfocus=()=>{if(cell.matches(":focus-visible")) highlight(i);};
    cell.onblur=()=>highlight(-1);
    cell.onclick=()=>{
      const n=heights[i]+delta;
      if(n<0||n>H)return;
      const next=heights.slice();next[i]=n;
      change(next);
    };
  });
  controls.querySelectorAll("[data-bv-example]").forEach((b,i)=>b.onclick=()=>reset(i));
  controls.querySelectorAll("[data-bv-edit]").forEach((b,i)=>b.onclick=()=>editMode(i?-1:1));
  controls.querySelector("[data-bv-min]").onclick=()=>change(measure(heights).least);
  controls.querySelector("[data-bv-max]").onclick=()=>change(measure(heights).most);
  controls.querySelector("[data-bv-reset]").onclick=()=>reset(example);
  undo.onclick=()=>{if (past.length) {heights=past.pop();update();}};
  views[0].setAttribute("aria-pressed","true");
  update();
});
