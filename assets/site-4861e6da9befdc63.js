/* 先列出全部选人方案，再列出每队的所有棒次，避免把重复的队伍算进去。 */
window.JNLab.register("count", ({stage,controls,report,animate,stop}) => {
  const names = "ABCDEF";
  const colors = ["#6fd9ff","#ffc474","#bda5ff","#6af1c4","#ff93b6","#fbeb8f"];
  let n = 5, k = 3, index = 0, groups, orders, total, playing = false;

  function enumerate(pool, size, ordered) {
    if (!size) return [""];
    return [...pool].flatMap((item,i) => {
      const rest = ordered ? pool.replace(item,"") : pool.slice(i+1);
      return enumerate(rest,size-1,ordered).map(tail => item + tail);
    });
  }

  controls.innerHTML = `
    <label>候选人数<output></output><input data-n type="range" min="2" max="6" step="1"></label>
    <label>接力人数<output></output><input data-k type="range" min="1" step="1"></label>
    <label>排列序号<output></output><input data-index type="range" min="1" step="1"></label>
    <div class="lab-row"><button data-step>下一种排列</button><button data-group>下一组人</button></div>
    <div class="lab-row"><button data-play class="primary">自动演示</button><button data-reset>重置</button></div>
    <p>换棒次时，队员变了吗？再换一组人，比较两种计数方法。</p>`;
  const get = name => controls.querySelector("[data-"+name+"]");
  const inputs = [get("n"),get("k"),get("index")];
  const outputs = controls.querySelectorAll("output");
  const color = key => colors[names.indexOf(key)];
  const text = (x,y,label,fill="#e3f2ff",size=22,weight=500) =>
    `<text x="${x}" y="${y}" text-anchor="middle" fill="${fill}" font-size="${size}" font-weight="${weight}">${label}</text>`;
  const xAt = (i,count,gap) => 300 + (i-(count-1)/2)*gap;

  function draw() {
    const group = Math.floor(index / orders);
    const all = groups[group], active = all[index%orders];
    inputs[2].value = index+1;
    outputs[2].textContent = (index+1)+" / "+total;
    const paths = [...active].map((key,i) => {
      const x = xAt(names.indexOf(key),n,88), dest = xAt(i,k,152);
      return `<path d="M${x} 89 C${x} 120 ${dest} 106 ${dest} 137" fill="none" stroke="${color(key)}" stroke-width="3" opacity=".75"/>`;
    }).join("");
    const pool = [...names.slice(0,n)].map((key,i) => {
      const x = xAt(i,n,88), c = color(key), picked = active.includes(key);
      return `<g opacity="${picked?1:.5}">
        <circle cx="${x}" cy="65" r="25" fill="${picked?c:"#162b48"}" stroke="${c}" stroke-width="2"/>
        ${text(x,74,key,picked?"#08162e":c,26,750)}</g>`;
    }).join("");
    const slots = [...active].map((key,i) => {
      const x = xAt(i,k,152), c = color(key);
      return `<rect x="${x-65}" y="136" width="130" height="54" rx="14" fill="${c}" fill-opacity=".14" stroke="${c}" stroke-width="2"/>
        ${text(x-23,171,(i+1)+" 棒","#deebff",21)}${text(x+30,172,key,c,28,750)}`;
    }).join("");
    const examples = all.map((item,i) => {
      const cols = Math.min(orders,3), x = xAt(i%cols,cols,152);
      const y = (orders>3 ? 263 : 287) + Math.floor(i/cols)*52;
      const on = item===active;
      return `<rect x="${x-65}" y="${y-21}" width="130" height="43" rx="11"
        fill="${on?"#214b78":"#10243f"}" stroke="${on?"#9bdfff":"#304e71"}" stroke-width="${on?2:1}"/>
        ${[...item].map((key,j)=>text(x+(j-(k-1)/2)*31,y+9,key,color(key),25,700)).join("")}`;
    }).join("");
    stage.innerHTML = `<svg viewBox="0 0 600 360" role="img"
      aria-label="第 ${group+1} 组，队员 ${[...all[0]].join("、")}。当前棒次 ${[...active].join("、")}。">
      ${text(300,26,"第 "+(group+1)+" 组 / 共 "+groups.length+" 组","#c7e4ff")}
      ${paths}${pool}${slots}
      ${text(300,226,"同一组队员的 "+orders+" 种棒次","#c7e4ff")}
      ${examples}</svg>`;
  }

  function pause() {
    stop();
    playing = false;
    get("play").textContent = index===total-1 ? "重新演示" : "自动演示";
  }
  function seek(i) {
    index = i%total;
    pause();
    draw();
  }
  function setup() {
    k = Math.min(n,k);
    groups = enumerate(names.slice(0,n),k,false).map(team=>enumerate(team,k,true));
    orders = groups[0].length;
    total = groups.length*orders;
    inputs[0].value = n;
    inputs[1].max = Math.min(n,3);
    inputs[1].value = k;
    inputs[2].max = total;
    outputs[0].textContent = n+" 人";
    outputs[1].textContent = k+" 人";
    get("group").disabled = groups.length===1;
    const factors = Array.from({length:k},(_,i)=>n-i).join(" × ");
    report.innerHTML = `<strong>组合 ${groups.length} 组 · 排列 ${total} 种</strong>
      <p>排棒次时，${k===1?"只有一个位置，共 "+n+" 种选法。":"依次选人，有 "+factors+" = "+total+" 种排法。"}</p>
      <p>只看选了谁，每组的 ${orders} 种排法只算一组。共有 ${total} ÷ ${orders} = ${groups.length} 组。</p>`;
    seek(0);
  }
  inputs[0].oninput = e => { n = +e.target.value; setup(); };
  inputs[1].oninput = e => { k = +e.target.value; setup(); };
  inputs[2].oninput = e => seek(+e.target.value-1);
  get("reset").onclick = () => { n=5; k=3; setup(); };
  get("step").onclick = () => seek(index+1);
  get("group").onclick = () => seek((Math.floor(index/orders)+1)*orders);
  get("play").onclick = () => {
    if (playing) return pause();
    if (index===total-1) seek(0);
    playing = true;
    get("play").textContent = "暂停";
    const start = index, count = total-start-1;
    animate(count*880,p => {
      const next = start+Math.floor(p*count);
      if (index!==next) { index=next; draw(); }
    },() => seek(total-1));
  };
  setup();
});
