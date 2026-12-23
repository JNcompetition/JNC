// Local A4 exporter. The page image and its selectable Unicode layer share a layout.
'use strict';
(() => {
  const W=595, H=842, SCALE=2.5, L=34, R=561, TOP=80, BOTTOM=785;
  const reviewLabel='未完全掌握';
  const family='"Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
  const navy='#15375c', blue='#1761a5', muted='#486581', green='#087466', amber='#984b14';
  const font=(size,bold=false)=>(bold?'bold ':'')+size+'px '+family;
  const clean=value=>typeof value==='string' ? value.trim() : '';
  const hex=(n,size=2)=>n.toString(16).padStart(size,'0');
  const utf16=c=>c.split('').map(ch=>hex(ch.charCodeAt(0),4)).join('');
  const ref=id=>id+' 0 R';
  function stream(dict,data) {
    const blob=new Blob([data]);
    return new Blob(['<< '+dict+' /Length '+blob.size+' >>\nstream\n',blob,'\nendstream']);
  }

  // Each file owns its glyph maps. Only text drawn for this selection is encoded.
  function pdfDocument(check) {
    const objects=[null,null,null], pages=[], glyphs=new Map(), fonts=[];
    const add=object=>objects.push(object)-1;
    function glyph(c) {
      if(!glyphs.has(c)) {
        const f=Math.floor(glyphs.size/220), k=glyphs.size%220+1;
        const g={c,f,k,w:c===' '?300:c.charCodeAt(0)<128?550:1000};
        (fonts[f] ||= []).push(g);
        glyphs.set(c,g);
      }
      return glyphs.get(c);
    }
    let commands;
    function capture(ctx) {
      commands=['q '+W+' 0 0 '+H+' 0 0 cm /Sheet Do Q\nBT\n3 Tr\n'];
      const paint=ctx.fillText.bind(ctx);
      ctx.fillText=function(value,x,y,maxWidth) {
        check();
        if(maxWidth===undefined) paint(value,x,y);
        else paint(value,x,y,maxWidth);
        const text=String(value);
        if(!text.trim()) return;
        const t=ctx.getTransform();
        const size=Number(ctx.font.match(/([0-9.]+)px/)?.[1]||10);
        const m=ctx.measureText(text);
        const width=Math.min(m.width,maxWidth??Infinity);
        if(!(size>0 && width>0)) return;
        if(ctx.textAlign==='center') x-=width/2;
        if(ctx.textAlign==='right'||ctx.textAlign==='end') x-=width;
        if(ctx.textBaseline==='middle') y+=size*.36;
        if(ctx.textBaseline==='top'||ctx.textBaseline==='hanging') y+=size*.85;
        if(ctx.textBaseline==='bottom'||ctx.textBaseline==='ideographic') y-=size*.18;
        const chars=Array.from(text,glyph);
        const step=width/chars.reduce((sum,ch)=>sum+ch.w,0);
        const sx=step*1000/size;
        for(let j=0;j<chars.length;) {
          const f=chars[j].f;
          let codes='', advance=0;
          do { codes+=hex(chars[j].k); advance+=chars[j++].w; }
          while(j<chars.length && chars[j].f===f);
          const matrix=[sx*t.a/SCALE,-sx*t.b/SCALE,-t.c/SCALE,t.d/SCALE,
            (t.a*x+t.c*y+t.e)/SCALE,H-(t.b*x+t.d*y+t.f)/SCALE];
          commands.push('/T'+f+' '+size+' Tf '+matrix.map(v=>v.toFixed(5)).join(' ')+' Tm <'+codes+'> Tj\n');
          x+=advance*step;
        }
      };
    }

    async function finishPage(ctx) {
      check();
      const canvas=ctx.canvas, {width,height}=canvas;
      let bytes,filter;
      if(typeof CompressionStream==='function') {
        // Compress strips to bound peak memory on a small device.
        const compression=new CompressionStream('deflate');
        const writer=compression.writable.getWriter();
        const output=new Response(compression.readable).blob();
        try {
          for(let y=0;y<height;y+=96) {
            check();
            const rgba=ctx.getImageData(0,y,width,Math.min(96,height-y)).data;
            const rgb=new Uint8Array(rgba.length/4*3);
            for(let i=0,j=0;i<rgba.length;i+=4) {
              rgb[j++]=rgba[i]; rgb[j++]=rgba[i+1]; rgb[j++]=rgba[i+2];
            }
            await writer.write(rgb);
          }
          await writer.close();
          bytes=await output;
        } catch(error) {
          await writer.abort().catch(()=>{});
          await output.catch(()=>{});
          throw error;
        }
        filter='FlateDecode';
      } else {
        bytes=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.97));
        if(bytes?.type!=='image/jpeg') throw new Error('当前浏览器无法编码 PDF 页面');
        filter='DCTDecode';
      }
      check();
      const image=add(stream('/Type /XObject /Subtype /Image /Width '+width+' /Height '+height+
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /'+filter,bytes));
      pages.push({image,content:add(stream('',commands.join('')+'ET\n'))});
      commands=null;
      canvas.width=canvas.height=1;
    }

    function buildFont(chars,f) {
      const widths=[],procs=[],names=[];
      const procedures=new Map();
      let cmap='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n'+
        '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n'+
        '/CMapName /JN'+f+' def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n';
      chars.forEach(({c,k,w},i)=>{
        if(!procedures.has(w)) procedures.set(w,add(stream('',w+' 0 d0\n')));
        const name='/g'+k;
        names.push(name); widths.push(w); procs.push(name+' '+ref(procedures.get(w)));
        if(i%100===0) cmap+=Math.min(100,chars.length-i)+' beginbfchar\n';
        cmap+='<'+hex(k)+'> <'+utf16(c)+'>\n';
        if(i%100===99 || i===chars.length-1) cmap+='endbfchar\n';
      });
      const map=add(stream('',cmap+'endcmap\nCMapName currentdict /CMap defineresource pop\nend end\n'));
      const id=add('<< /Type /Font /Subtype /Type3 /FontBBox [0 -220 1100 900] '+
        '/FontMatrix [0.001 0 0 0.001 0 0] /Resources << >> /CharProcs << '+procs.join(' ')+
        ' >> /Encoding << /Type /Encoding /Differences [1 '+names.join(' ')+'] >> /FirstChar 1 /LastChar '+
        chars.length+' /Widths ['+widths.join(' ')+'] /ToUnicode '+ref(map)+' >>');
      return '/T'+f+' '+ref(id);
    }
    function finish() {
      check();
      const resources=fonts.map(buildFont).join(' ');
      const kids=pages.map(p=>ref(add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+
        '] /Resources << /XObject << /Sheet '+ref(p.image)+' >> /Font << '+resources+
        ' >> >> /Contents '+ref(p.content)+' >>')));
      objects[1]='<< /Type /Catalog /Pages 2 0 R /Lang (zh-CN) >>';
      objects[2]='<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+kids.length+' >>';
      const parts=['%PDF-1.7\n%',new Uint8Array([226,227,207,211]),'\n'];
      let size=new Blob(parts).size;
      let xref='xref\n0 '+objects.length+'\n0000000000 65535 f \n';
      for(let i=1;i<objects.length;i++) {
        xref+=String(size).padStart(10,'0')+' 00000 n \n';
        const part=new Blob([i+' 0 obj\n',objects[i],'\nendobj\n']);
        parts.push(part); size+=part.size;
      }
      parts.push(xref+'trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+size+'\n%%EOF\n');
      return new Blob(parts,{type:'application/pdf'});
    }
    return {capture,finishPage,finish};
  }

  window.createFeedbackPdf=async function(report,{childLabel='',demo=false,active=()=>true}={}) {
    function check() {
      if(!active()) throw new DOMException('导出已取消','AbortError');
    }
    check();
    const child=['孩子一','孩子二'].includes(childLabel)?childLabel:'';
    const file=pdfDocument(check);
    let ctx=null, page=0;
    function box(x,y,w,h,color) {
      ctx.fillStyle=color;
      ctx.fillRect(x,y,w,h);
    }
    function text(value,x,y,size,color,bold=false,align='left',limit) {
      if(!value) return;
      ctx.font=font(size,bold);
      ctx.fillStyle=color;
      ctx.textAlign=align;
      ctx.textBaseline='alphabetic';
      ctx.fillText(value,x,y,limit);
    }
    async function addPage(section) {
      check();
      if(ctx) {
        await file.finishPage(ctx);
        ctx=null;
        await new Promise(resolve=>setTimeout(resolve,0));
        check();
      }
      ++page;
      const canvas=document.createElement('canvas');
      canvas.width=Math.ceil(W*SCALE);
      canvas.height=Math.ceil(H*SCALE);
      ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
      if(!ctx) throw new Error('当前浏览器无法绘制页面');
      ctx.setTransform(SCALE,0,0,SCALE,0,0);
      file.capture(ctx);
      ctx.save();
      box(0,0,W+1,H+1,'#ffffff');
      box(L,32,4,23,green);
      text('金诺杯试卷分析',L+13,51,19,navy,true);
      if(child) text(child,L+160,50,12,blue,true);
      if(demo) {
        box(R-150,32,69,23,'#fff0d9');
        text('虚构演示',R-115.5,48,11,amber,true,'center');
      }
      text(section,R,49,12,green,true,'right');
      box(L,65,R-L,1.1,navy);
      box(L,798,R-L,.65,'#b8ccdc');
      text('仅供本人及监护人查阅，请妥善保管。',L,815,9,muted);
      text('第 '+page+' 页',R,815,9,muted,true,'right');
      ctx.restore();
      return ctx;
    }
    function lines(value,width,size,bold=false) {
      ctx.font=font(size,bold);
      const out=[];
      for(const paragraph of clean(value).split(/\r?\n/)) {
        let line='';
        for(const c of paragraph) {
          if(line && ctx.measureText(line+c).width>width) {
            if(/[，。！？；：、）】》]/.test(c) && line.length>1) {
              const chars=Array.from(line), tail=chars.pop();
              out.push(chars.join(''));
              line=tail;
            } else { out.push(line); line=''; }
          }
          line+=c;
        }
        out.push(line);
      }
      return out;
    }
    function summary() {
      const columns=[
        ['获奖情况',clean(report.award)||'暂未公布',blue,'#edf5fd'],
        ['推荐班型',clean(report.recommendedClass)||'暂未公布',green,'#eaf7f4']
      ];
      const width=(R-L-11)/2;
      const labels=columns.map(([,value])=>lines(value,width-28,14,true));
      const h=43+20*Math.max(...labels.map(a=>a.length));
      columns.forEach(([name,,color,bg],i)=>{
        const x=L+i*(width+11);
        box(x,TOP,width,h,bg);
        text(name,x+13,TOP+20,10,color,true);
        labels[i].forEach((v,k)=>text(v,x+13,TOP+45+20*k,14,navy,true));
      });
      let y=TOP+h+24;
      text('各板块掌握情况',L,y,12,navy,true);
      const rows=report.breakdown;
      if (rows.length) {
        text('按已录入的考点条数统计',R,y,9.4,muted,false,'right');
        y+=9;
        const labelWidth=74, columnWidth=(R-L-labelWidth)/rows.length;
        const cells=[['板块','掌握',reviewLabel],...rows.map(r=>[r.name,String(r.good),String(r.review)])];
        const colors=[navy,green,amber];
        for (let j=0;j<3;j++) {
          box(L,y,R-L,22,['#edf3fa','#f1faf7','#fff8f0'][j]);
          cells.forEach((values,i)=>{
            const x=i?L+labelWidth+(i-1)*columnWidth:L;
            const w=i?columnWidth:labelWidth;
            text(values[j],x+w/2,y+14.7,10.2,colors[j],!i||!j,'center',w-6);
            if (i) box(x,y,.5,22,'#d2e0ec');
          });
          y+=22;
        }
      } else {
        y+=20;
        text('暂无可统计的板块数据。',L,y,10,muted);
      }
      y+=20;
      text('掌握情况仅依据本题作答判断，仅供参考。列出的错误原因只是可能性，不能据此作出确定诊断。',L,y,9.4,muted,false,'left',R-L);
      y+=14;
      text('未录入的题目暂不判断。'+(report.shared?'同一大题下的各小题共用该大题的作答结果。':''),L,y,9.4,muted);
      return y+14;
    }
    // Reserve a full line for the status, without narrowing the topic or feedback.
    const widths=[57,47,58,91,68,206];
    const titles=['题号','板块','难度','考点','是否掌握','逐题反馈'];
    function heading(y) {
      box(L,y,R-L,27,navy);
      let x=L;
      widths.forEach((w,i)=>{
        const left=i===3 || i===5;
        text(titles[i],x+(left?8:w/2),y+17.5,10,'#ffffff',true,left?'left':'center');
        x+=w;
      });
      return y+27;
    }
    async function drawRows() {
      await addPage('逐题反馈');
      let y=heading(summary());
      const line=14, pad=8;
      const fullLines=Math.floor((BOTTOM-TOP-27-2*pad)/line);
      for(const [index,item] of report.items.entries()) {
        check();
        const good=item.mastery==='掌握', review=item.mastery===reviewLabel||item.mastery==='未掌握';
        const state=good?'掌握':review?reviewLabel:'';
        const title=good?'做对表现':review?'错误可能问题':'';
        const accent=good?green:amber;
        const cells=[item.number,item.module,item.difficulty,item.topic,state];
        const sizes=[10,9.5,9.2,10,10,10];
        const data=cells.map((v,i)=>i===4?[v]:lines(v,widths[i]-(i===2?6:12),sizes[i],i===0));
        data.push(title?[title,...lines(item.text,widths[5]-16,sizes[5])]:[]);
        const count=Math.max(2,...data.map(a=>a.length));
        for(let offset=0;offset<count;offset+=fullLines) {
          const span=Math.min(fullLines,count-offset), h=pad*2+span*line;
          if(y+h>BOTTOM) {
            await addPage('逐题反馈');
            y=heading(TOP);
          }
          box(L,y,R-L,h,index%2?'#f4f8fc':'#ffffff');
          let x=L;
          for(let i=0;i<widths.length;i++) {
            const w=widths[i], center=i!==3&&i!==5;
            const part=data[i].slice(offset,offset+span);
            if(offset && i===0 && !part.length) part.push(...data[i].slice(0,span));
            if(i===4 && state) box(x+3,y+5,w-6,21,good?'#ddf4ed':'#fff0dc');
            for(const [k,v] of part.entries()) {
              const label=i===5 && k+offset===0;
              text(v,x+(center?w/2:8),y+pad+10.4+line*k,sizes[i],
                   i===4||label?accent:i===2?'#986007':navy,
                   i===0||i===4||label,center?'center':'left',w-(i===2?6:12));
            }
            if(i) box(x,y,.45,h,'#dae5ef');
            x+=w;
          }
          y+=h;
          box(L,y-.55,R-L,.55,'#c9dbe8');
        }
      }
    }
    try {
      await drawRows();
      check();
      await file.finishPage(ctx);
      return file.finish();
    } finally {
      if(ctx) ctx.canvas.width=ctx.canvas.height=1;
      ctx=null;
    }
  };
})();
