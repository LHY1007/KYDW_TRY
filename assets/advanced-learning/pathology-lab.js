/* Deterministic artificial examples only. No model, network requests or storage. */
(function () {
  'use strict';
  const source = Object.freeze([1,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0]);
  function flip(values) { return values.map((_,i) => values[Math.floor(i/4)*4+3-i%4]); }
  function shift(values,dx) { return values.map((_,i) => { const x=i%4-dx;return x>=0&&x<4?values[Math.floor(i/4)*4+x]:0; }); }
  function pairExperiment(mode,dx) {
    if (!['none','both','input'].includes(mode) || !Number.isInteger(dx) || dx < -1 || dx > 1) throw new Error('请选择有效的翻转方式；目标平移应为 −1、0 或 1 格。');
    const input=mode==='none'?[...source]:flip(source);
    const target=shift(mode==='both'?flip(source):[...source],dx);
    const errors=input.map((v,i)=>Math.abs(v-target[i]));
    return {input,target,errors,mismatches:errors.reduce((a,b)=>a+b,0),rate:errors.reduce((a,b)=>a+b,0)/16};
  }
  const samples=Object.freeze(Array.from({length:16},(_,i)=>Object.freeze({patient:'P0'+(Math.floor(i/4)+1),slide:'P0'+(Math.floor(i/4)+1)+'-S'+(Math.floor(i/2)%2+1),patch:i%2===0?'A':'B'})));
  function splitExperiment(mode,known=true) {
    if (!['patch','slide','patient'].includes(mode)) throw new Error('请选择图块、切片组或患者作为划分单位。');
    const rows=samples.map((s,i)=>({...s,split:(mode==='patch'?i%2===0:mode==='slide'?Math.floor(i/2)%2===0:i<8)?'train':'test'}));
    const sets={train:rows.filter(r=>r.split==='train'),test:rows.filter(r=>r.split==='test')};
    function overlap(key) {const a=new Set(sets.train.map(r=>r[key]));return [...new Set(sets.test.map(r=>r[key]))].filter(v=>a.has(v));}
    return {rows,train:sets.train.length,test:sets.test.length,patientOverlap:known?overlap('patient'):null,slideOverlap:overlap('slide'),patientCounts:known?Object.values(sets).map(a=>new Set(a.map(r=>r.patient)).size):null};
  }
  if (typeof module!=='undefined'&&module.exports) module.exports={source,flip,shift,pairExperiment,samples,splitExperiment};
  if (typeof document==='undefined') return;
  const id=x=>document.getElementById(x);
  function grid(el,values,kind) {el.replaceChildren();values.forEach((v,i)=>{const n=document.createElement('span');n.textContent=String(v);n.style.background=v?(kind==='error'?'#8d3d11':'#276977'):'#fff';n.style.color=v?'#fff':'#173b4a';n.setAttribute('aria-label',`第 ${Math.floor(i/4)+1} 行第 ${i%4+1} 列，${v}`);el.appendChild(n);});}
  if(id('pathology-pair-lab')) {
    function renderPair(){try {
      const result=pairExperiment(id('pathology-transform').value,Number(id('pathology-shift').value));
      grid(id('pathology-input-grid'),result.input);grid(id('pathology-target-grid'),result.target);grid(id('pathology-error-grid'),result.errors,'error');
      id('pathology-mismatch').textContent=result.mismatches+' / 16';id('pathology-mismatch-rate').textContent=(result.rate*100).toFixed(1)+'%';
      id('pathology-pair-feedback').dataset.state=result.mismatches?'warning':'success';
      id('pathology-pair-feedback').textContent=result.mismatches?`有 ${result.mismatches} 个坐标不一致。两幅图保存了相似数量的组织标记，错位改变了同一坐标的对应关系。恢复平移为 0，再比较单独翻转输入和同步翻转。移出画面的区域用 0 填充。`:'16 个位置全部对应。选择“只翻输入”，再改为“同步翻转”，比较输入与训练目标的位置对应关系。数字表示人工设置的组织位置，便于逐格检查对应关系。';
    }catch(e){id('pathology-pair-feedback').textContent=e.message;id('pathology-pair-feedback').dataset.state='warning';}}
    ['pathology-transform','pathology-shift'].forEach(x=>id(x).addEventListener('change',renderPair));
    id('pathology-pair-reset').addEventListener('click',()=>{id('pathology-transform').value='none';id('pathology-shift').value='0';renderPair();});
    id('pathology-pair-lab').querySelector('fieldset').disabled=false;id('pathology-pair-lab').dataset.ready='true';renderPair();
  }
  if(id('pathology-split-lab')) {
    function renderSplit(){try {
      const known=!id('pathology-hidden-patient').checked;
      if(!known&&id('pathology-split-mode').value==='patient') id('pathology-split-mode').value='slide';
      id('pathology-split-mode').querySelector('[value=patient]').disabled=!known;
      const result=splitExperiment(id('pathology-split-mode').value,known);
      id('pathology-split-cards').replaceChildren();
      for(let p=0;p<4;p++) {const card=document.createElement('div');card.className='pt-patient';const title=document.createElement('h4');title.textContent=known?'患者 P0'+(p+1):'记录块 '+(p+1)+'（患者关系未知）';card.appendChild(title);
        result.rows.slice(p*4,p*4+4).forEach(r=>{const span=document.createElement('span');span.className='pt-patch';span.dataset.split=r.split;span.textContent=(known?r.slide:'SL'+String(samples.indexOf(samples.find(s=>s.slide===r.slide))+1).padStart(2,'0'))+' / '+r.patch+' → '+(r.split==='train'?'训练':'测试');card.appendChild(span);});id('pathology-split-cards').appendChild(card);}
      id('pathology-split-count').textContent=result.train+' / '+result.test;
      id('pathology-patient-overlap').textContent=known?String(result.patientOverlap.length):'无法核实';id('pathology-slide-overlap').textContent=String(result.slideOverlap.length);
      const feedback=id('pathology-split-feedback');feedback.dataset.state=!known||result.patientOverlap.length?'warning':'success';
      feedback.textContent=!known?'这份清单缺少患者标识，目前可以按切片组编号核对来源。补齐患者标识后，患者分组选项会恢复。':result.patientOverlap.length?`跨集合患者：${result.patientOverlap.join('、')}。同一个人的组织进入了两组。按患者分组，可以把这个人的所有切片组和图块放在同一组；按切片组分组则仍可能把同一个人的不同切片组分开。`:'这份人工清单中，两组的患者和切片组交集均为 0，每个人的图块保留在同一组。实际整理数据时，沿用这项检查，并记录各组的类别、医院和扫描批次分布。';
    }catch(e){id('pathology-split-feedback').textContent=e.message;id('pathology-split-feedback').dataset.state='warning';}}
    id('pathology-split-mode').addEventListener('change',renderSplit);id('pathology-hidden-patient').addEventListener('change',renderSplit);
    id('pathology-split-reset').addEventListener('click',()=>{id('pathology-hidden-patient').checked=false;id('pathology-split-mode').value='patch';renderSplit();});
    id('pathology-split-lab').querySelector('fieldset').disabled=false;id('pathology-split-lab').dataset.ready='true';renderSplit();
  }
})();
