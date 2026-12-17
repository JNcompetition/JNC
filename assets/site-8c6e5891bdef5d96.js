/* 每天按北京时间选择题型、生成参数。练习题与当天挑战独立计分。 */
window.JNLab.register("daily", ({stage,controls,report,signal}) => {
  const dayMs = 86400000;
  const chinaTime = () => Date.now()+8*3600000;
  const templates = [
    pick => {
      const birds=pick(5,14), rabbits=pick(4,13), heads=birds+rabbits, feet=birds*2+rabbits*4;
      return ["鸡兔同笼",`鸡和兔一共有 ${heads} 只，共有 ${feet} 条腿。笼子里有多少只兔子？`,rabbits,"只",
        "假设笼子里全是鸡，算一算还少了多少条腿。",
        `全是鸡时，共有 ${heads} × 2 = ${heads*2} 条腿。`,
        `实际多了 ${feet} − ${heads*2} = ${2*rabbits} 条腿。每把一只鸡换成兔子就多 2 条腿，所以有 ${2*rabbits} ÷ 2 = ${rabbits} 只兔子。`];
    },
    pick => {
      const n=pick(6,13), pairs=n*(n-1)/2;
      return ["不重复计数",`${n} 位同学参加数学沙龙，每两位同学互相握手一次。一共握了多少次手？`,pairs,"次",
        "先数每个人握了几次手，再想想每次握手被数了几遍。",
        `每人和另外 ${n-1} 人握手，按人次计是 ${n} × ${n-1} = ${2*pairs}。`,
        `每次握手涉及两人，都被数了两遍，所以共握手 ${2*pairs} ÷ 2 = ${pairs} 次。`];
    },
    pick => {
      const n=pick(3,8), answer=12*(n-2);
      return ["立体几何",`大正方体的六个面都涂了蓝色。把每条棱等分成 ${n} 段，沿分点切成 ${n**3} 个相同的小正方体。恰有两个面是蓝色的有多少个？`,answer,"个",
        "想想棱上、顶点处和面中央的小正方体分别有几面涂色。",
        `两面涂色的小正方体在棱上。每条棱去掉两端的三面涂色块，还剩 ${n} − 2 = ${n-2} 个。`,
        `正方体有 12 条棱，共有 12 × ${n-2} = ${answer} 个。`];
    },
    pick => {
      const a=pick(4,9), b=pick(3,7), h=pick(2,6);
      return ["排水法",`一个长方体水箱的内底面长 ${a} 分米、宽 ${b} 分米。石块完全浸没后，水面升高 ${h} 厘米，没有溢水。石块的体积是多少立方厘米？`,a*b*h*100,"立方厘米",
        "先把长和宽换算成厘米。水面升高的那部分空间和石块体积相等。",
        `底面积为 ${a*10} × ${b*10} = ${a*b*100} 平方厘米。`,
        `完全浸没后，石块排开的水的体积为 ${a*b*100} × ${h} = ${a*b*h*100} 立方厘米。`];
    },
    pick => {
      const a=pick(5,9), b=pick(2,4), t=pick(4,10), d=(a-b)*t;
      return ["追及问题",`小牛落后小鹿 ${d} 米。它们同时沿直跑道向同一方向匀速跑，小牛每秒跑 ${a} 米，小鹿每秒跑 ${b} 米。几秒后小牛追上小鹿？`,t,"秒",
        "两者同向跑，每秒钟它们之间的距离缩短多少？",
        `小牛每秒比小鹿多跑 ${a} − ${b} = ${a-b} 米。`,
        `距离缩短到 0 需要 ${d} ÷ ${a-b} = ${t} 秒。`];
    },
    pick => {
      const n=pick(4,10), side=pick(2,4), tiles=n*n-(n-2)**2;
      return ["面积巧算",`用相同的正方形地砖铺成每边 ${n} 块的大正方形。最外面一圈用蓝砖，每块边长 ${side} 厘米。蓝砖的总面积是多少平方厘米？`,tiles*side**2,"平方厘米",
        "从整块大正方形中挖掉中间的小正方形。想一想里面每边有几块地砖。",
        `里面每边剩 ${n-2} 块。外圈有 ${n} × ${n} − ${n-2} × ${n-2} = ${tiles} 块。`,
        `每块地砖的面积是 ${side} × ${side} = ${side**2} 平方厘米，总面积为 ${tiles} × ${side**2} = ${tiles*side**2} 平方厘米。`];
    },
    pick => {
      const n=pick(3,7), k=pick(3,6), ans=n*(k-1)+1;
      return ["抽屉原理",`袋子里有 ${n} 种颜色的球，每种有 ${k+3} 个。闭眼摸球，摸出后不放回。至少摸多少个球，才能保证有 ${k} 个球颜色相同？`,ans,"个",
        "想一想，最多摸多少个球，仍然可能每种颜色都差一个才达标？",
        `最不利的情况是每种颜色恰好摸到 ${k-1} 个，共 ${n} × ${k-1} = ${ans-1} 个。`,
        `再摸 1 个，无论是哪种颜色，都必有一种颜色达到 ${k} 个。所以至少要摸 ${ans} 个。`];
    },
    pick => {
      const w=pick(3,8), length=w+pick(1,6), cuts=pick(2,5), area=w*length;
      return ["周长与分割",`把一张长 ${length} 厘米、宽 ${w} 厘米的长方形纸片沿平行于宽的方向切 ${cuts} 刀，得到 ${cuts+1} 个长方形。它们的周长之和比原来多多少厘米？`,2*w*cuts,"厘米",
        "每切一刀，切口两边都会增加一条边。",
        `每条切口与宽平行，长度为 ${w} 厘米。每刀增加 ${w} × 2 = ${w*2} 厘米。`,
        `${cuts} 刀增加 ${w*2} × ${cuts} = ${w*2*cuts} 厘米。总面积仍然是 ${area} 平方厘米。`];
    },
    pick => {
      const old=pick(6,18), a=2*pick(3,14);
      return ["和差问题",`甲乙两盒共有 ${2*old+a} 颗星星糖。甲盒拿出 ${a/2} 颗放进乙盒，两盒就一样多。甲盒原有多少颗？`,old+a,"颗",
        "从最后两盒一样多的时候倒推。两盒的糖果总数变过吗？",
        `最后每盒有 ${2*old+a} ÷ 2 = ${old+a/2} 颗。`,
        `甲盒原来多了拿出去的那部分，所以有 ${old+a/2} + ${a/2} = ${old+a} 颗。`];
    },
    pick => {
      const n=pick(3,7), paths=(n+2)*(n+1)/2;
      return ["最短路线",`小牛在方格纸上从起点走到终点，必须恰好向右走 ${n} 步、向上走 2 步。每步只走一格，一共有多少种不同的走法？`,paths,"种",
        "标出向上走的那两步是第几步，其他每一步的方向就确定了。",
        `全程共 ${n+2} 步。先任选一步向上，再从剩下的 ${n+1} 步中选一步，共有 ${n+2} × ${n+1} = ${2*paths} 种选法。`,
        `两步都是向上，交换选取顺序仍是同一条路线。去掉重复，共有 ${2*paths} ÷ 2 = ${paths} 种走法。`];
    }
  ];
  function question(day,offset) {
    let seed = (day*131+offset*797+97) % 2147483647;
    function pick(min,max) {
      seed = seed*48271 % 2147483647;
      return min + Math.floor(seed / 2147483647 * (max-min+1));
    }
    return templates[(day+offset)%templates.length](pick);
  }
  let date, day, offset, timer, completed, canSave;
  function refresh() {
    const now=chinaTime(), current=Math.floor(now/dayMs);
    if (day===current) return false;
    day=current;
    date=new Date(now).toISOString().slice(0,10);
    completed=false;
    canSave=true;
    try { completed=localStorage.getItem("jinnuo.daily")===date; }
    catch { canSave=false; }
    show(0);
    return true;
  }
  function show(i) {
    offset=i;
    const [topic,title,answer,unit,hint,...steps]=question(day,i);
    const daily=i===0;
    stage.innerHTML=`<div style="padding:clamp(18px,4vw,38px);width:100%;text-align:left">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:14px;font-weight:600;color:#9bdfff">
        <span>${daily?"今日挑战":"加练第 "+i+" 题"}</span><time style="color:#aec5e9" datetime="${date}">${date} · 北京时间</time>
      </div>
      <div style="font-size:clamp(22px,3vw,28px);font-weight:750;color:#f9cb82;margin:22px 0 10px">${topic}</div>
      <div style="font-size:clamp(17px,2vw,21px);line-height:1.85;color:#f4f7ff">${title}</div>
    </div>`;
    controls.innerHTML=`
      <label>你的答案（${unit}）<input data-answer type="text" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="请输入整数" style="grid-column:1/-1;width:100%;font-size:16px;border:1px solid var(--border);border-radius:9px;padding:10px 12px;background:var(--shade);color:var(--ink)"></label>
      <button class="primary" data-check>核对答案</button>
      <div class="lab-row"><button data-hint>看提示</button><button data-solution>看解析</button></div>
      <div class="lab-row">${daily?"":'<button data-today>回到今日</button>'}<button data-next>再练一题</button></div>
      <p data-status aria-live="polite"></p>`;
    const el = key => controls.querySelector("[data-"+key+"]");
    const input=el("answer");
    function status(message) {
      el("status").textContent=message;
    }
    function summary() {
      report.innerHTML=`<strong>${completed?"今日已完成":"每日一题"}</strong>
        <p>${daily?"每天零点按北京时间换题。答对后记录当天的完成状态。":"这道加练题不会影响今日挑战的完成记录。"}</p>`;
    }
    function explain() {
      report.innerHTML=`<strong>答案为 ${answer} ${unit}</strong>`+
        steps.map((step,j)=>`<p>${j+1}. ${step}</p>`).join("");
    }
    function check() {
      if (refresh()) return;
      const raw=input.value.normalize("NFKC").trim();
      if (!/^\d+$/.test(raw)) {
        status("请填写整数，不用写单位。");
        input.focus();
        return;
      }
      if (+raw!==answer) {
        status("答案不对，看看提示再试一次。");
        input.select();
        return;
      }
      if (daily) {
        completed=true;
        try { localStorage.setItem("jinnuo.daily",date); }
        catch { canSave=false; }
      }
      status(daily ? "答对了！今日挑战已完成。"+(canSave?"":"当前浏览器无法保存进度。") : "答对了！还想再练一道吗？");
      explain();
    }
    el("check").onclick=check;
    input.onkeydown=e=>{
      if (e.key==="Enter" && !e.isComposing) { e.preventDefault(); check(); }
    };
    el("hint").onclick=()=>{
      if (!refresh()) report.innerHTML=`<strong>想一想</strong><p>${hint}</p>`;
    };
    el("solution").onclick=()=>{ if (!refresh()) explain(); };
    el("next").onclick=()=>{ if (!refresh()) show(offset+1); };
    if (!daily) el("today").onclick=()=>{ if (!refresh()) show(0); };
    if (daily && completed) {
      status("今日已完成，可以查看解析或继续加练。");
      input.value=answer;
      explain();
    } else {
      summary();
      if (!canSave) status("当前浏览器无法保存进度。");
    }
  }
  function schedule() {
    clearTimeout(timer);
    refresh();
    timer=setTimeout(schedule,dayMs-chinaTime()%dayMs+50);
  }
  schedule();
  document.addEventListener("visibilitychange",schedule,{signal});
  signal.addEventListener("abort",()=>clearTimeout(timer),{once:true});
});
