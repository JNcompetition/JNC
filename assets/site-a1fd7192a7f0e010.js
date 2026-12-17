window.JNLab.register("travel", ({stage, controls, report, animate, stop, tabs}) => {
  const aqua = "#64e2ff", amber = "#ffc16e", white = "#eef8ff";
  const preset = {
    meet:   ["相遇", "同时从两地相向出发，几小时后两车相遇？"],
    chase:  ["追及", "甲车在后，同向同时出发。甲能追上乙吗？需要多久？"],
    delay:  ["错时出发", "甲先开，乙稍后从另一端迎面开来。从甲出发算起，多久相遇？"],
    ring:   ["环形跑道", "两人从同一点同时起跑，出发后多久首次相遇？"],
    fold:   ["折返相遇", "两车从两端同时出发，到端点立即掉头。第二次相遇用了多久？"],
    train:  ["火车过桥", "从车头上桥到车尾离桥，整列火车通过大桥需要几秒？"],
    boat:   ["流水行船", "去程顺流，到岸立即返航。往返一趟需要几小时？"]
  };
  const variants = {
    ring: ["反向相遇", "同向追及"],
    boat: ["往返", "只看顺流", "只看逆流"]
  };
  const fields = {
    road: [
      ["起始间距","km",20,240,10,120],
      ["甲车速度","km/h",20,100,5,60],
      ["乙车速度","km/h",20,100,5,40]
    ],
    ring: [
      ["跑道周长","m",100,600,25,400],
      ["甲的速度","m/s",2,9,1,6],
      ["乙的速度","m/s",2,9,1,4]
    ],
    train: [
      ["桥长","m",120,600,20,300],
      ["车长","m",80,300,20,120],
      ["列车速度","m/s",10,40,1,20]
    ],
    boat: [
      ["两码头相距","km",6,120,3,36],
      ["静水船速","km/h",8,28,1,15],
      ["水流速度","km/h",1,7,1,3]
    ]
  };
  fields.delay = [...fields.road,["甲先行时间","小时",1,4,1,1]];
  // 两车速度比严格小于 2，确保第二次碰面前两车恰好各折返一次。
  fields.fold = [
    ["两地相距","km",20,240,10,120],
    ["甲车速度","km/h",40,75,5,60],
    ["乙车速度","km/h",40,75,5,40]
  ];
  let mode = "meet", variant = 0, part = 0, playing = false, speed = 1;
  let inputs, play, clock, progress, marks, duration, unit, renderer, d, a, b, delay;
  const number = x => {
    const n = +x.toFixed(2);
    if (n === 0 && x > 1e-8) return "<0.01";
    return (Math.abs(x-n)>1e-8 ? "≈" : "")+n;
  };
  // 只有移动中的读数取近似值。题解用精确值，非有限小数约分。
  const exact = (n,den) => {
    let x=n,y=den;
    while (y) [x,y] = [y,x%y];
    return (100*n)%den ? `${n/x}/${den/x}` : String(n/den);
  };
  const item = id => stage.querySelector("#tr-"+id);
  const put = (id,value) => { item(id).textContent = value; };
  const shape = (id,value) => item(id).setAttribute("d",value);
  const move = (id,value) => item(id).setAttribute("transform",value);
  const at = (time,target) => Math.abs(time-target)<1e-8;
  const label = (id,x,y,color=white,anchor="middle",size=23,content="") =>
    `<text id="tr-${id}" x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${anchor}">${content}</text>`;
  const segment = (id,color,thickness,dash="none") =>
    `<path id="tr-${id}" stroke="${color}" stroke-width="${thickness}" stroke-dasharray="${dash}"/>`;
  const lines = (count,fn) => Array.from({length:count},(_,i)=>fn(i)).join("");
  function car(id,paint) {
    return `<g id="tr-${id}">
      <ellipse cy="15" rx="40" ry="5" fill="#030d20" opacity=".8"/>
      <path d="M-36 6L-34-8L-23-10L-13-21Q1-24 8-20L22-9L34-6Q39-4 39 5L35 10H-32Z" fill="${paint}" stroke="#eefbff" stroke-width="1.5"/>
      <path d="M-18-10L-10-18H-5V-10ZM-2-18H7L17-10H-2Z" fill="#0a2844"/>
      <path d="M-32 2H36V8H-32Z" fill="#152744" opacity=".42"/>
      <path d="M30-4H37V0H32Z" fill="white"/>
      <rect x="-35" y="-6" width="5" height="6" rx="1" fill="#ff505d"/>
      ${[-22,23].map(x=>`<circle cx="${x}" cy="9" r="8.5" fill="#061426" stroke="#a6b4cf" stroke-width="1.5"/><circle cx="${x}" cy="9" r="3.6" fill="#e7f5ff"/>`).join("")}
    </g>`;
  }
  const gradient = (id,x,y,z=y) => `<linearGradient id="tr-${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${x}"/><stop offset=".5" stop-color="${y}"/><stop offset="1" stop-color="${z}"/></linearGradient>`;
  function scene(question,content) {
    stage.innerHTML = `<p class="journey-question">${question}</p>
      <svg viewBox="0 0 600 300" role="img" aria-label="${question}" font-weight="600">
        <defs>
          ${gradient("road","#29466d","#11223d","#284269")}
          ${gradient("river","#206a98","#104369","#092445")}
          ${gradient("steel","#deecff","#81a3c8","#4a688d")}
          ${gradient("body","#f5fdff","#83ecff","#327acc")}
        </defs>${content}
      </svg>`;
  }
  function plan(time,points,answer,explain) {
    duration = time;
    const ordered = [];
    for (const [t,caption] of points.sort((x,y)=>x[0]-y[0])) {
      if (t<=0 || t>time+1e-8) continue;
      const last=ordered[ordered.length-1];
      if (last && at(last.t,t)) last.caption += " · "+caption;
      else ordered.push({t,caption});
    }
    const holder=controls.querySelector(".journey-marks");
    holder.innerHTML = ordered.map(({caption})=>`<button type="button">${caption}</button>`).join("");
    marks=ordered.map(({t},i)=>{
      const button=holder.children[i];
      button.onclick=()=>pause(Math.min(1,t/duration));
      return {button,t};
    });
    report.innerHTML = `<strong>${answer}</strong><p>${explain}</p>`;
  }
  function road() {
    const chasing=mode==="chase", fold=mode==="fold", rate=chasing ? a-b : a+b;
    const first=d/(a+b);
    const startB=chasing ? 1 : -1;
    if (fold) {
      plan(3*first,[[first,"首次相遇"],[d/a,"甲掉头"],[d/b,"乙掉头"],[3*first,"再次相遇"]],
        `第二次相遇时间 = ${d} × 3 ÷ (${a} + ${b}) = ${exact(3*d,a+b)} 小时`,
        `第一次相遇时合走 1 个全程。两车各折返一次，再次相遇时合走 3 个全程。此时甲从右端返回 ${exact(d*(2*a-b),a+b)} km，乙从左端返回 ${exact(d*(2*b-a),a+b)} km。`);
    } else if (delay) {
      const left=d-delay*a;
      if (left<=0) {
        plan(d/a,[[d/(2*a),"甲行一半"],[d/a,"到达乙处"]],
          `甲到达乙的起点需要 ${d} ÷ ${a} = ${exact(d,a)} 小时`,
          left===0 ? "甲到达时正好是乙准备出发的时刻，两车在乙的起点相遇。" : `乙原定 ${delay} 小时后出发。甲提前到了乙的起点，相遇时乙还没有开动。`);
      } else {
        const end=delay+left/rate;
        plan(end,[[delay,"乙出发"],[end,"相遇"]],
          `总用时 = ${delay} + ${left} ÷ (${a} + ${b}) = ${exact(d+delay*b,rate)} 小时`,
          `甲先行 ${a} × ${delay} = ${a*delay} km。剩下 ${d} − ${a*delay} = ${left} km，由两车一起走完。`);
      }
    } else if (rate>0) {
      const end=d/rate;
      plan(end,[[end/2,"间距减半"],[end,chasing?"追上":"相遇"]],
        `${chasing?"追及":"相遇"}时间 = ${d} ÷ (${a} ${chasing?"−":"+"} ${b}) = ${exact(d,rate)} 小时`,
        `两车每小时靠近 ${rate} km。${chasing?"追上":"相遇"}时，两车都在距甲起点 ${exact(d*a,rate)} km 处。`);
    } else {
      plan(2,[[1,"1 小时后"],[2,"2 小时后"]],"甲车在后方，无法追上乙车",
        rate ? `乙车比甲每小时多走 ${b-a} km，间距越来越大。图中演示前 2 小时。` : `速度相同，间距始终是 ${d} km。图中演示前 2 小时。`);
    }
    const scale=496/(chasing ? d+b*duration : d);
    scene(preset[mode][1],`
      ${label("a",20,34,aqua,"start",22,`甲 ${a} km/h`)}
      ${label("b",580,34,amber,"end",22,`乙 ${b} km/h`)}
      ${label("gap",300,34,white,"middle",24)}
      ${label("note",300,72,"#afcde8","middle",20)}
      <rect x="8" y="103" width="584" height="145" rx="16" fill="url(#tr-road)" stroke="#50749f" stroke-width="1.5"/>
      <path d="M15 175H585" stroke="#dcefff88" stroke-dasharray="15 12" stroke-width="3"/>
      ${lines(11,i=>`<path d="M${52+49.6*i} 104v${i%5?6:12}" stroke="#9dc9ef99" stroke-width="2"/>`)}
      ${segment("span","#d8e2f2",2)}
      ${segment("guideA",aqua,2,"4 4")}${segment("guideB",amber,2,"4 4")}
      ${segment("trailA",aqua,5)}${segment("trailB",amber,5)}
      ${car("carA",aqua)}${car("carB",amber)}
      ${label("runA",20,285,aqua,"start")}${label("runB",580,285,amber,"end")}
    `);
    return t=>{
      const sa=a*t, sb=b*Math.max(0,t-delay);
      const xa=fold ? Math.min(sa,2*d-sa) : sa;
      const xb=fold ? Math.abs(d-sb) : d+startB*sb;
      const x=52+xa*scale,y=52+xb*scale;
      const end=at(t,duration);
      put("gap",end && rate>0 ? (fold?"第二次相遇":chasing?"甲追上乙":"两车相遇") : fold && at(t,first) ? "第一次相遇" : `相距 ${number(Math.abs(xa-xb))} km`);
      put("note",fold ? `合走 ${number(sa+sb)} km  ·  全程 ${d} km` :
        delay ? `甲先开 ${delay} 小时  ·  ${t<delay ? "乙在等待" : "乙已出发"}` :
        rate===0 ? "同速行驶，间距不变" : `每小时${rate>0?"靠近":"远离"} ${Math.abs(rate)} km`);
      put("runA",`甲已行 ${number(sa)} km`);
      put("runB",`乙已行 ${number(sb)} km`);
      shape("span",`M${x} 82v12m0-6H${y}m0-6v12`);
      shape("guideA",`M${x} 95V163`);shape("guideB",`M${y} 95V235`);
      shape("trailA",`M${fold&&sa>=d?548:52} 162H${x}`);
      shape("trailB",`M${fold&&sb>=d?52:52+d*scale} 234H${y}`);
      move("carA",`translate(${x} 140) scale(${fold&&sa>=d?-1:1} 1)`);
      move("carB",`translate(${y} 212) scale(${chasing||fold&&sb>=d?1:-1} 1)`);
    };
  }
  function ring() {
    const same = variant===1, rate=same ? Math.abs(a-b) : a+b;
    const end=rate ? d/rate : d/a;
    const point=same ? "追上" : "相遇";
    if (rate) {
      plan(end,[[end/2,same?"相差半圈":"合跑半圈"],[end,point]],
        `${same?"追及":"相遇"}时间 = ${d} ÷ (${same ? `${Math.max(a,b)} − ${Math.min(a,b)}` : `${a} + ${b}`}) = ${exact(d,rate)} 秒`,
        `${same ? `速度较快的${a>b?"甲":"乙"}第一次比另一人多跑整整一圈时就追上了。` : "第一次相遇时，两人跑过的路程合起来正好是一圈。"}此时甲跑了 ${exact(d*a,rate)} m，乙跑了 ${exact(d*b,rate)} m。`);
    } else {
      plan(end,[[end/2,"半圈"],[end,"一圈"]],"同向同速，两人始终并排","没有人能比另一人多跑一圈。动画演示一圈，内外两条线都代表同一条跑道。");
    }
    scene(same?"同时从同一点同向起跑，快的人几秒后首次套圈？":preset.ring[1],`
      <g transform="translate(151,150)">
        <circle r="97" fill="none" stroke="#203d60" stroke-width="67"/>
        <circle r="97" stroke="#9abbdf91" stroke-width="2" stroke-dasharray="5 8"/>
        ${lines(24,i=>`<path transform="rotate(${15*i})" d="M0 -132v${i%6?6:12}" stroke="#bcceef" stroke-width="2"/>`)}
        <path d="M0 -136V-60" stroke="#fff" stroke-width="3"/>
        ${[116,78].map((r,i)=>`<circle id="tr-lap${i}" r="${r}" stroke="${i?amber:aqua}" stroke-width="5" pathLength="100" transform="rotate(-90) scale(1 ${i&&!same?-1:1})"/>`).join("")}
        ${label("lapTitle",0,-7,"#b4cbe5","middle",20,"每圈")}
        ${label("lapLength",0,24,white,"middle",23,`${d} m`)}
        ${[aqua,amber].map((color,i)=>`<g id="tr-runner${i}"><circle r="17" fill="${color}" stroke="#061730" stroke-width="2"/><text y="7" fill="#0d223e" text-anchor="middle" font-size="21">${i?"乙":"甲"}</text></g>`).join("")}
      </g>
      ${label("gap",318,57,white,"start",24)}
      ${label("a",318,111,aqua,"start",22,`甲  ↻  ${a} m/s`)}
      ${label("runA",318,144,white,"start",22)}
      ${label("b",318,202,amber,"start",22,`乙  ${same?"↻":"↺"}  ${b} m/s`)}
      ${label("runB",318,235,white,"start",22)}
      ${label("key",318,282,"#c1d6ed","start",20,"同一跑道，分线展示")}
    `);
    return t=>{
      put("gap", !rate ? "始终并排" : at(t,end) ? (same?`${a>b?"甲":"乙"}领先一圈`:"两人相遇") : `${same?"路程差":"合跑"} ${number(rate*t)} m`);
      [a,b].forEach((v,i)=>{
        let lap=v*t/d;
        const theta=lap*Math.PI*2*(i&&!same?-1:1),r=i?78:116;
        move("runner"+i,`translate(${r*Math.sin(theta)} ${-r*Math.cos(theta)})`);
        const fill=lap>0&&at(lap,Math.round(lap))?100:(lap%1)*100;
        item("lap"+i).setAttribute("stroke-dasharray",`${fill} 101`);
        put(i?"runB":"runA",`已跑 ${number(v*t)} m`);
      });
    };
  }
  const waves = y=>lines(3,j=>`<path d="M-10 ${y+j*21} ${"q10 -8 20 0t20 0 ".repeat(16)}" stroke="#7cd8ed66" stroke-width="2"/>`);
  function train() {
    const end=(d+a)/b;
    plan(end,a===d?[[a/b,"车尾上桥，车头离桥"],[end,"整车通过"]]:[[a/b,"车尾上桥"],[d/b,"车头离桥"],[end,"整车通过"]],
      `过桥用时 = (${d} + ${a}) ÷ ${b} = ${exact(d+a,b)} 秒`,
      `车头先走 ${d} m 到桥的另一端，还要再走一个车长 ${a} m，车尾才完全离桥。${a>d?"这列火车比桥还长，车头离桥时车尾尚未上桥。":""}`);
    const scale=544/(d+2*a),w=a*scale,left=28+w,right=572-w;
    const n=Math.max(2,Math.floor(w/21));
    scene(preset.train[1],`
      ${label("a",20,35,aqua,"start",22,`车长 ${a} m`)}
      ${label("b",580,35,amber,"end",22,`车速 ${b} m/s`)}
      ${label("gap",300,76)}
      <rect y="206" width="600" height="94" fill="url(#tr-river)"/>${waves(222)}
      <path d="M0 173H${left}L${left-20} 211H0ZM600 173H${right}L${right+20} 211H600Z" fill="#32827d"/>
      <rect y="171" width="600" height="6" fill="#5c718e"/>
      ${lines(3,i=>`<rect x="${left+(right-left)*i/2-6}" y="180" width="12" height="56" fill="url(#tr-steel)"/>`)}
      <rect x="${left}" y="170" width="${right-left}" height="17" fill="url(#tr-steel)"/>
      <path d="M${left} 110V250m0-8H${right}m0 8V110" stroke="${amber}" stroke-dasharray="6 5" stroke-width="2"/>
      ${label("bridge",300,278,amber,"middle",23,`桥长 ${d} m`)}
      <g id="tr-train">
        <path d="M0 161V133Q0 125 8 125H${w-24}Q${w-10} 125 ${w} 157V161Z" fill="url(#tr-body)" stroke="#bde8ff"/>
        <path d="M0 154H${w-2}" stroke="#00729d" stroke-width="4"/>
        ${lines(n,i=>`<rect x="${4+i*(w-16)/n}" y="132" width="${(w-16)/n-4}" height="12" rx="2" fill="#163456"/>
          <circle cx="${4+(i+.5)*(w-16)/n}" cy="165" r="6" fill="#10182e" stroke="#b4cce7" stroke-width="2"/>`)}
        <path d="M0 120v-17h${w}v17" stroke="${aqua}" stroke-width="2"/>
      </g>`);
    return t=>{
      const x=b*t;
      move("train",`translate(${28+x*scale} 0)`);
      const where=at(t,end)?"车尾离桥":at(t,0)?"车头上桥":at(x,d)?"车头离桥":at(x,a)?"车尾上桥":x>d?"车头已过桥":"车头在桥上";
      put("gap",`${where}  ·  已行 ${number(x)} m`);
    };
  }
  function boat() {
    const down=a+b,up=a-b,forward=d/down,back=d/up;
    const end=[forward+back,forward,back][variant];
    const onlyUp=variant===2, speed=onlyUp?up:down;
    if (variant===0) {
      plan(end,[[forward,"抵达下游"],[forward+back/2,"返程一半"],[end,"回到起点"]],
        `往返时间 = ${d} ÷ ${down} + ${d} ÷ ${up} = ${exact(d*(up+down),up*down)} 小时`,
        `顺流速度 ${a} + ${b} = ${down} km/h，去程用 ${exact(d,down)} 小时。逆流速度 ${a} − ${b} = ${up} km/h，返程用 ${exact(d,up)} 小时。`);
    } else {
      plan(end,[[end/2,"行至中点"],[end,"靠岸"]],
        `${onlyUp?"逆流":"顺流"}时间 = ${d} ÷ (${a} ${onlyUp?"−":"+"} ${b}) = ${exact(d,speed)} 小时`,
        `水流${onlyUp?"阻碍":"帮助"}小船，每小时${onlyUp?"少":"多"}走 ${b} km，实际速度为 ${speed} km/h。`);
    }
    scene(!variant?preset.boat[1]:`小船从${onlyUp?"下":"上"}游码头到${onlyUp?"上":"下"}游码头需要几小时？`,`
      ${label("a",18,38,aqua,"start",22,`静水 ${a} km/h`)}
      ${label("b",582,38,amber,"end",22,`水流 → ${b} km/h`)}
      ${label("gap",300,82)}
      <rect y="174" width="600" height="80" fill="url(#tr-river)"/>
      <g id="tr-water">${waves(191)}</g>
      ${[55,545].map(x=>`<path d="M${x} 118V227" stroke="#d8eaf7" stroke-dasharray="5 5" stroke-width="2"/><path d="M${x} 118h30l-7 8 7 8h-30Z" fill="${amber}"/>`).join("")}
      ${segment("wake",aqua,5)}
      <g id="tr-boat">
        <path d="M-35 153h68l-13 23h-46z" fill="url(#tr-body)" stroke="#aef3ff" stroke-width="2"/>
        <path d="M-25 153v-21h31l7 21" fill="#ebf8ff"/><path d="M-20 137h9v9h-9zM-6 137h9l4 9H-6Z" fill="#13567f"/>
        <path d="M-30 132H9" stroke="${amber}" stroke-width="5"/>
      </g>
      ${label("left",55,285,white,"middle",23,"上游")}
      ${label("d",300,285,"#aecdde","middle",22,`航程 ${d} km`)}
      ${label("right",545,285,white,"middle",23,"下游")}
    `);
    return t=>{
      const returning = onlyUp || (!variant && t>=forward);
      const len=returning ? up*(t-(onlyUp?0:forward)) : down*t;
      const x=returning ? 545-490*len/d : 55+490*len/d;
      shape("wake",`M${returning?545:55} 192H${x}`);
      move("boat",`translate(${x} 0) scale(${returning?-1:1} 1)`);
      move("water",`translate(${-35+((b*t*490/d)%40)} 0)`);
      put("gap",`${at(t,end)?"已靠岸":returning?"逆流":"顺流"} ${returning?up:down} km/h  ·  本程已行 ${number(len)} km`);
    };
  }
  function draw(p) {
    part=p;
    const time=duration*p;
    progress.value=Math.round(p*1000);
    clock.textContent=number(time)+" "+unit;
    progress.setAttribute("aria-valuetext",clock.textContent);
    for (const {button,t} of marks) button.setAttribute("aria-pressed",String(at(t,time)));
    renderer(time);
    play.textContent=playing ? "暂停" : p===0 ? "出发" : p===1 ? "再看一次" : "继续";
  }
  function pause(p) {
    stop();
    playing=false;
    draw(p);
  }
  function run() {
    const start=part===1 ? 0 : part;
    playing=true;
    draw(start);
    const ms=mode==="ring" ? Math.max(6400,duration*Math.max(a,b)/d*2300) : ["fold","boat"].includes(mode) ? 9600 : 6400;
    animate((1-start)*ms/speed,p=>draw(start+p*(1-start)),()=>{playing=false;draw(1);});
  }
  function setup() {
    [d,a,b,delay=0]=inputs.map(el=>{
      const value=`${el.value} ${el.dataset.unit}`;
      el.previousElementSibling.textContent=value;
      el.setAttribute("aria-valuetext",value);
      return +el.value;
    });
    unit=mode==="ring"||mode==="train" ? "秒" : "小时";
    renderer=({ring,boat,train}[mode] || road)();
    pause(0);
  }
  function change(id) {
    stop();
    mode=id;
    variant=0;
    const sliders=fields[id] || fields.road;
    const names=["distance","speedA","speedB","delay"];
    const options=variants[id] || [];
    controls.innerHTML=`
      ${options.length?`<div class="lab-row journey-options">${options.map((name,i)=>`<button type="button" data-variant="${i}" aria-pressed="${!i}">${name}</button>`).join("")}</div>`:""}
      <label class="journey-time">经过时间<output></output><input type="range" name="progress" aria-label="经过时间" min="0" max="1000" value="0"></label>
      <div class="lab-row journey-play">
        <button type="button" class="primary" data-play>出发</button>
        <button type="button" data-reset>重置</button>
        <select aria-label="播放速度">
          <option value="0.5">0.5 倍</option><option value="1">1 倍</option><option value="2">2 倍</option>
        </select>
      </div>
      <div class="journey-marks" role="group" aria-label="跳至关键时刻"></div>
      <div class="journey-inputs">${sliders.map(([name,measure,min,max,step,value],i)=>`
        <label>${name}<output></output><input type="range" name="${names[i]}" data-unit="${measure}" aria-label="${name}（${measure}）" min="${min}" max="${max}" step="${step}" value="${value}"></label>`).join("")}
      </div>`;
    inputs=[...controls.querySelectorAll(".journey-inputs input")];
    progress=controls.querySelector('[name="progress"]');
    clock=controls.querySelector(".journey-time output");
    play=controls.querySelector("[data-play]");
    const speeds=controls.querySelector("select");
    speeds.value=String(speed);
    speeds.onchange=()=>{
      speed=+speeds.value;
      if (playing) run();
    };
    const buttons=controls.querySelectorAll("[data-variant]");
    buttons.forEach((button,i)=>button.onclick=()=>{
      variant=i;
      buttons.forEach((btn,j)=>btn.setAttribute("aria-pressed",String(i===j)));
      setup();
    });
    inputs.forEach(el=>el.oninput=setup);
    progress.oninput=()=>pause(+progress.value/1000);
    play.onclick=()=>playing ? pause(part) : run();
    controls.querySelector("[data-reset]").onclick=()=>{
      inputs.forEach(el=>el.value=el.defaultValue);
      speed=1;
      speeds.value="1";
      setup();
    };
    setup();
  }
  change(mode);
  tabs(Object.entries(preset).map(([id,[label]])=>({id,label})),mode,change);
});
