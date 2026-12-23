// Public demo only. This reader accepts the four synthetic grade sheets, not arbitrary Excel files.
'use strict';
(() => {
  const MiB=1024*1024;
  const utf8=new TextDecoder('utf-8',{fatal:true});
  const check=ok=>{ if(!ok) throw new Error('虚构成绩表格式不符合要求'); };

  // Bounded, single-disk ZIP. Only the workbook XML, its relationships, strings
  // and the four designated worksheets are ever inflated. Nothing is fetched.
  function archive(buffer) {
    const data=new Uint8Array(buffer);
    const view=new DataView(data.buffer,data.byteOffset,data.byteLength);
    const u16=i=>view.getUint16(i,true), u32=i=>view.getUint32(i,true);
    check(data.length>=22 && data.length<=4*MiB);
    let end=data.length-22;
    while(end>=0 && end>=data.length-65557 &&
          (u32(end)!==0x06054b50 || end+22+u16(end+20)!==data.length)) end--;
    check(end>=0 && end>=data.length-65557 && u32(end+4)===0);
    const count=u16(end+10);
    let pos=u32(end+16), total=0;
    const limit=pos, entries=new Map();
    check(count>0 && count<=96 && count===u16(end+8) && pos+u32(end+12)===end);
    for(let i=0;i<count;i++) {
      check(pos+46<=end && u32(pos)===0x02014b50);
      const flags=u16(pos+8), method=u16(pos+10), offset=u32(pos+42);
      const packed=u32(pos+20), size=u32(pos+24), n=u16(pos+28);
      const name=utf8.decode(data.subarray(pos+46,pos+46+n));
      total+=size;
      check(n && n<=512 && !entries.has(name) && !/(^\/|\\|\.\.\/|vbaProject|externalLinks\/)/i.test(name));
      check((method===0 || method===8) && !(flags & 1) && size<=4*MiB && total<=12*MiB);
      check(offset+30<=limit && u32(offset)===0x04034b50 && u16(offset+8)===method &&
            u16(offset+6)===flags && u16(offset+26)===n &&
            utf8.decode(data.subarray(offset+30,offset+30+n))===name);
      const begin=offset+30+n+u16(offset+28);
      check(begin+packed<=limit && (method!==0 || size===packed));
      entries.set(name,{method,size,bytes:data.subarray(begin,begin+packed)});
      pos+=46+n+u16(pos+30)+u16(pos+32);
    }
    check(pos===end);
    async function xml(name,root) {
      const entry=entries.get(name);
      check(entry);
      let raw=entry.bytes;
      if(entry.method===8) {
        const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        raw=new Uint8Array(entry.size);
        let length=0;
        try {
          for(;;) {
            const {value,done}=await reader.read();
            if(done) break;
            check(length+value.byteLength<=raw.length);
            raw.set(value,length);
            length+=value.byteLength;
          }
        } finally { await reader.cancel(); }
        check(length===entry.size);
      }
      const source=utf8.decode(raw);
      check(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(source));
      const doc=new DOMParser().parseFromString(source,'application/xml');
      check(doc.documentElement?.localName===root && !doc.getElementsByTagName('parsererror').length);
      return doc.documentElement;
    }
    return {xml,has:name=>entries.has(name)};
  }

  // Use namespace-local names, including prefixed OOXML. Ignore phonetic guides.
  const parts=(node,name)=>Array.from(node.children || node.childNodes).filter(e=>e.localName===name);
  function one(node,name,required=true) {
    const found=parts(node,name);
    check(found.length===1 || (!required && !found.length));
    return found[0];
  }
  function rich(node) {
    if(!node) return '';
    const plain=one(node,'t',false);
    return plain ? plain.textContent : parts(node,'r').map(run=>one(run,'t').textContent).join('');
  }
  function cellValue(cell,strings) {
    check(!one(cell,'f',false));
    const type=cell.getAttribute('t')||'n';
    if(type==='inlineStr') return rich(one(cell,'is',false)).trim();
    check(['s','n','str'].includes(type));
    const value=(one(cell,'v',false)?.textContent||'').trim();
    if(type!=='s' || !value) return value;
    check(/^\d+$/.test(value) && Number(value)<strings.length);
    return strings[Number(value)].trim();
  }

  function loadSheet(sheet,grade,title,strings,households) {
    const count=grade===6?19:12;
    const header=['就读年级','联系电话','奖项','推荐班型',...Array.from({length:count},(_,i)=>String(i+1))];
    const rows=parts(one(sheet,'sheetData'),'row');
    check(rows.length>0 && rows.length<=10000);
    let previous=0;
    for(const row of rows) {
      const n=Number(row.getAttribute('r')||previous+1);
      check(Number.isInteger(n) && n>previous && n<=1048576 && (previous || n===1));
      previous=n;
      const values=Array(header.length).fill('');
      let next=0;
      for(const cell of parts(row,'c')) {
        const ref=cell.getAttribute('r');
        if(ref) check(/^[A-Z][1-9]\d*$/.test(ref) && Number(ref.slice(1))===n);
        const col=ref?ref.charCodeAt(0)-65:next;
        check(col>=next && col<header.length);
        values[col]=cellValue(cell,strings);
        next=col+1;
      }
      if(n===1) {
        check(header.every((field,i)=>values[i]===field));
        continue;
      }
      if(!values.some(Boolean)) continue;
      const [school,phone,award,recommendedClass,...answers]=values;
      // 电话允许 11 位常规手机号或 100 开头的虚构号；号码格式异常的行跳过
      check(school===title);
      if(!/^(?:1[3-9][0-9]{9}|100[0-9]{8})$/.test(phone)) continue;
      check([award,recommendedClass].every(v=>v.length<=60 && !/[<>\r\n]|\d{6}/.test(v)));
      const marks=answers.map(v=>{
        check(v==='' || v==='0' || v==='1');
        return v===''?null:Number(v);
      });
      const family=households.get(phone)||[];
      check(family.length<2);
      family.push({grade,award,recommendedClass,marks});
      households.set(phone,family);
    }
  }

  window.readJinnuoGradebook=async function(arrayBuffer) {
    const zip=archive(arrayBuffer);
    const workbook=await zip.xml('xl/workbook.xml','workbook');
    const rels=await zip.xml('xl/_rels/workbook.xml.rels','Relationships');
    const targets=new Map();
    for(const rel of parts(rels,'Relationship')) {
      const id=rel.getAttribute('Id'), type=rel.getAttribute('Type')||'';
      check((rel.getAttribute('TargetMode')||'Internal')==='Internal');
      if(!type.endsWith('/worksheet')) continue;
      const path=(rel.getAttribute('Target')||'').replace(/^\/xl\//,'');
      check(id && !targets.has(id) && /^worksheets\/sheet[0-9]+\.xml$/.test(path));
      targets.set(id,'xl/'+path);
    }
    const sheets=parts(one(workbook,'sheets'),'sheet');
    check(sheets.length===4 && targets.size===4 && new Set(targets.values()).size===4);
    const shared='xl/sharedStrings.xml';
    const strings=zip.has(shared)?parts(await zip.xml(shared,'sst'),'si').map(rich):[];
    const households=new Map();
    const grades={'四年级':4,'五年级':5,'六年级':6,'七年级':7};
    const found=new Set();
    for(const sheet of sheets) {
      const title=sheet.getAttribute('name');
      const grade=grades[title];
      const id=sheet.getAttribute('r:id') || Array.from(sheet.attributes).find(a=>a.localName==='id')?.value;
      check(grade && !found.has(title) && targets.has(id));
      found.add(title);
      const data=await zip.xml(targets.get(id),'worksheet');
      targets.delete(id);
      loadSheet(data,grade,title,strings,households);
    }
    check(found.size===4);
    return households;
  };
})();
