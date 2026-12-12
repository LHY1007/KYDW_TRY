/* Deterministic calculations. No network, stored user data or pretrained model. */
(function(root){'use strict';
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const sigmoid=z=>z>=0?1/(1+Math.exp(-z)):Math.exp(z)/(1+Math.exp(z));
function imagePipeline(pixels,mode='divide',layout='permute'){
 const scale=mode==='divide'?255:mode==='double'?65025:1;
 const flat=pixels.flat().map(x=>x/scale);
 const chw=layout==='permute'?[0,1,2].map(c=>pixels.map(p=>p[c]/scale)):[flat.slice(0,4),flat.slice(4,8),flat.slice(8,12)];
 return {chw,scale,recovered:pixels.map((_,i)=>chw.map(c=>c[i])),mismatches:pixels.filter((p,i)=>p.some((v,c)=>Math.abs(v/scale-chw[c][i])>1e-9)).length};
}
const patterns=[[1,0,1,0],[.8,.2,.8,.2],[.2,.8,.2,.8],[0,1,0,1]], labels=[0,0,1,1];
function features(mode){const k=mode==='mean'?[.25,.25,.25,.25]:[-.5,.5,-.5,.5];return patterns.map(p=>p.reduce((s,v,i)=>s+v*k[i],0));}
function classifier(w,b,mode){const xs=features(mode),ps=xs.map(x=>sigmoid(w*x+b));const loss=mean(xs.map((x,i)=>{const z=w*x+b;return Math.max(z,0)-labels[i]*z+Math.log1p(Math.exp(-Math.abs(z)));}));return {xs,ps,loss,gw:mean(ps.map((p,i)=>(p-labels[i])*xs[i])),gb:mean(ps.map((p,i)=>p-labels[i])),accuracy:mean(ps.map((p,i)=>(p>.5?1:0)===labels[i]?1:0))};}
function step(w,b,mode,lr){const r=classifier(w,b,mode);return {w:w-lr*r.gw,b:b-lr*r.gb};}
function segmentation(raw,probs,threshold=.5,includeIgnored=false){
 const valid=raw.map(x=>includeIgnored||x!==3),truth=raw.map(x=>x===1?1:0),pred=probs.map(x=>x>=threshold?1:0);let tp=0,fp=0,fn=0,tn=0,n=0,bce=0,softSum=0,probSum=0,tSum=0;
 raw.forEach((_,i)=>{if(!valid[i])return;n++;const y=truth[i],p=probs[i],q=pred[i];if(y&&q)tp++;else if(q)fp++;else if(y)fn++;else tn++;const clip=Math.max(1e-7,Math.min(1-1e-7,p));bce-=y*Math.log(clip)+(1-y)*Math.log(1-clip);softSum+=y*p;probSum+=p;tSum+=y;});
 return {valid,truth,pred,n,tp,fp,fn,tn,dice:n?(2*tp+fp+fn?2*tp/(2*tp+fp+fn):1):null,iou:n?(tp+fp+fn?tp/(tp+fp+fn):1):null,bce:n?bce/n:null,soft:n?(probSum+tSum?2*softSum/(probSum+tSum):1):null};
}
function paired(rows){if(!rows.length)return null;const a=mean(rows.map(r=>r.a)),b=mean(rows.map(r=>r.b)),diff=b-a;return{a,b,diff,relative:a?diff/a:null,up:rows.filter(r=>r.b>r.a).length,down:rows.filter(r=>r.b<r.a).length,n:rows.length};}
const core={mean,sigmoid,imagePipeline,features,patterns,labels,classifier,step,segmentation,paired};
if(typeof module!=='undefined'&&module.exports)module.exports=core;root.AdvancedCourse=core;
})(typeof window==='undefined'?globalThis:window);
