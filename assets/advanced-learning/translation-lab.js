/* Artificial RGB arrays and a one-parameter L1 demonstration. No medical model. */
(function(){
  'use strict';
  const positions=[5,6,9,10,1,2,13,14];
  const baseColor=[0.6,0.3,0.2];
  function metricExperiment({count=4,mode='bias',bias=.2,threshold=.95,empty=false}={}) {
    if(![1,4,8].includes(count)||!['bias','shift','erase','exact'].includes(mode)||!Number.isFinite(bias)||bias<-.2||bias>.2||!Number.isFinite(threshold)||threshold<0||threshold>1) throw new Error('请使用有效设置：非白像素数 1、4 或 8，偏移 −0.2 至 0.2，阈值 0 至 1。');
    const reference=Array.from({length:16},(_,i)=>!empty&&positions.slice(0,count).includes(i)?[...baseColor]:[1,1,1]);
    const prediction=reference.map((rgb,i)=>{
      if(mode==='erase') return [1,1,1];
      if(mode==='shift') return i%4===0?[1,1,1]:[...reference[i-1]];
      if(mode==='bias'&&Math.min(...rgb)<1) return rgb.map(x=>x+bias);
      return [...rgb];
    });
    const absolute=reference.map((rgb,i)=>rgb.map((v,c)=>Math.abs(v-prediction[i][c])));
    const errors=absolute.map(a=>a.reduce((s,v)=>s+v,0)/3);
    const mae=errors.reduce((a,b)=>a+b,0)/16;
    const mse=absolute.flat().reduce((s,v)=>s+v*v,0)/48;
    const mask=reference.map(rgb=>Math.min(...rgb)<threshold);
    const maskCount=mask.filter(Boolean).length;
    return {reference,prediction,absolute,errors,mae,mse,psnr:mse===0?Infinity:10*Math.log10(1/mse),mask,maskCount,regionMae:maskCount?errors.reduce((s,e,i)=>s+(mask[i]?e:0),0)/maskCount:null};
  }
  const toyX=[.2,.4],toyY=[.4,.6];
  function toyLoss(b){return toyX.reduce((s,x,i)=>s+Math.abs(x+b-toyY[i]),0)/toyX.length;}
  function toyStep(b,lr){
    if(!Number.isFinite(b)||!Number.isFinite(lr)||lr<=0||lr>1)throw new Error('学习率须为大于 0、且不超过 1 的有限数值；本次未更新。');
    const grad=toyX.reduce((s,x,i)=>{const d=x+b-toyY[i];return s+(Math.abs(d)<1e-10?0:Math.sign(d));},0)/toyX.length;
    const next=b-lr*grad;
    return {before:b,gradient:grad,after:next,loss:toyLoss(next)};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={metricExperiment,toyLoss,toyStep,toyX,toyY};
  if(typeof document==='undefined')return;
  const id=x=>document.getElementById(x);const fmt=x=>x.toFixed(4);
  if(id('translation-metric-lab')){
    let selected=5,current;
    function color(rgb){return 'rgb('+rgb.map(x=>Math.round(x*255)).join(',')+')';}
    function renderSelected(){if(!current)return;id('translation-pixel-detail').textContent=`第 ${Math.floor(selected/4)+1} 行第 ${selected%4+1} 列：参考 [${current.reference[selected].map(fmt).join(', ')}]；人工预测 [${current.prediction[selected].map(fmt).join(', ')}]；逐通道绝对差 [${current.absolute[selected].map(fmt).join(', ')}]；该像素平均误差 ${fmt(current.errors[selected])}；${current.mask[selected]?'计入':'不计入'}固定非白区域。`;document.querySelectorAll('#translation-metric-lab [data-pixel]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.pixel)===selected)));}
    function grid(el,values,isHeat){el.replaceChildren();values.forEach((value,i)=>{const button=document.createElement('button');button.type='button';button.dataset.pixel=String(i);button.textContent=isHeat?value.toFixed(2):`${Math.floor(i/4)+1},${i%4+1}`;button.setAttribute('aria-label',`第 ${Math.floor(i/4)+1} 行第 ${i%4+1} 列，${isHeat?'平均绝对差 '+fmt(value):'RGB '+value.map(fmt).join('、')}，按 Enter 查看数值`);button.style.background=isHeat?color([1-value,1-value*.8,1-value*.4]):color(value);button.style.color=isHeat||value.reduce((s,v)=>s+v,0)/3>.55?'#142633':'#fff';button.addEventListener('click',()=>{selected=i;renderSelected();});el.appendChild(button);});}
    function renderMetrics(){try{current=metricExperiment({count:Number(id('translation-count').value),mode:id('translation-mode').value,bias:Number(id('translation-bias').value),threshold:Number(id('translation-threshold').value),empty:id('translation-empty').checked});
      id('translation-bias-value').textContent=Number(id('translation-bias').value).toFixed(2);id('translation-threshold-value').textContent=Number(id('translation-threshold').value).toFixed(2);
      id('translation-bias').disabled=id('translation-mode').value!=='bias';
      grid(id('translation-reference-grid'),current.reference);grid(id('translation-prediction-grid'),current.prediction);grid(id('translation-heat-grid'),current.errors,true);
      id('translation-full-mae').textContent=fmt(current.mae);id('translation-region-mae').textContent=current.regionMae===null?'无有效区域':fmt(current.regionMae);id('translation-psnr').textContent=current.psnr===Infinity?'∞ dB':current.psnr.toFixed(2)+' dB';
      const out=id('translation-metric-feedback');out.dataset.state=current.maskCount?'success':'warning';out.textContent=`全图分母为 16×3=48 个颜色分量；非白区域 ${current.maskCount} 个像素，分母为 ${current.maskCount*3}。MSE=${fmt(current.mse)}。`+(current.maskCount?'区域按参考图和固定阈值选定。点击任一格，可以核对这组人工数组的原始数值和误差。':'参考图中选中的非白区域为空，区域误差记为缺失；全图误差照常计算。')+(current.psnr===Infinity?' 两幅图完全相同时，PSNR 为正无穷，汇总时单独记录这种情况。':'');renderSelected();
    }catch(e){id('translation-metric-feedback').textContent=e.message;id('translation-metric-feedback').dataset.state='warning';}}
    ['translation-count','translation-mode','translation-empty'].forEach(x=>id(x).addEventListener('change',renderMetrics));['translation-bias','translation-threshold'].forEach(x=>id(x).addEventListener('input',renderMetrics));
    id('translation-metric-reset').addEventListener('click',()=>{id('translation-count').value='4';id('translation-mode').value='bias';id('translation-bias').value='.2';id('translation-threshold').value='.95';id('translation-empty').checked=false;selected=5;renderMetrics();});
    id('translation-metric-lab').querySelector('fieldset').disabled=false;id('translation-metric-lab').dataset.ready='true';renderMetrics();
  }
  if(id('translation-training-lab')){
    let b=0,steps=0;let history=[];
    function inference(){const x=Number(id('translation-infer-input').value);id('translation-infer-input-value').textContent=x.toFixed(2);id('translation-infer-output').textContent=(x+b).toFixed(3);id('translation-infer-note').textContent=`固定第 ${steps} 次更新后的 b=${b.toFixed(3)}，计算 ${x.toFixed(2)}+${b.toFixed(3)}。移动输入时，b 保持当前值。${x+b<0||x+b>1?'当前结果超出 0—1，演示保留相加得到的原值。项目使用 Sigmoid 将输出映射到 0—1。':''}`;}
    function render(){id('translation-step-count').textContent=String(steps);id('translation-bias-param').textContent=b.toFixed(3);id('translation-toy-loss').textContent=fmt(toyLoss(b));id('translation-training-rows').replaceChildren();history.forEach(h=>{const tr=document.createElement('tr');[h.step,h.before.toFixed(3),h.gradient.toFixed(1),h.after.toFixed(3),fmt(h.loss)].forEach(v=>{const td=document.createElement('td');td.textContent=String(v);tr.appendChild(td);});id('translation-training-rows').appendChild(tr);});id('translation-step').disabled=steps>=12;inference();}
    id('translation-step').addEventListener('click',()=>{try{if(steps>=12)return;const result=toyStep(b,Number(id('translation-lr').value));b=result.after;steps++;history.push({...result,step:steps});render();const feedback=id('translation-training-feedback');feedback.dataset.state=toyLoss(b)>toyLoss(result.before)+1e-10?'warning':'success';feedback.textContent=`第 ${steps} 次：梯度 ${result.gradient.toFixed(1)}；b = ${result.before.toFixed(3)} − ${Number(id('translation-lr').value).toFixed(3)} × (${result.gradient.toFixed(1)}) = ${b.toFixed(3)}；训练 MAE=${fmt(toyLoss(b))}。`+(Math.abs(result.gradient)<1e-10?'当前残差为 0，本例选择 0 次梯度，所以参数保持不变。':'')+(steps>=12?' 已完成本轮最多 12 次观察，重置后可测试另一学习率。':'');}catch(e){id('translation-training-feedback').textContent=e.message;id('translation-training-feedback').dataset.state='warning';}});
    id('translation-train-reset').addEventListener('click',()=>{b=0;steps=0;history=[];id('translation-lr').value='0.05';id('translation-infer-input').value='.3';render();id('translation-training-feedback').dataset.state='success';id('translation-training-feedback').textContent='已重置。预测为 [0.20,0.40]，参考为 [0.40,0.60]；两个残差均为 −0.20，初始 MAE 为 0.20。';});
    id('translation-infer-input').addEventListener('input',inference);id('translation-training-lab').querySelector('fieldset').disabled=false;id('translation-training-lab').dataset.ready='true';render();
  }
})();
