(function(root){
const TFS=[['1','1M'],['5','5M'],['15','15M'],['60','1H'],['240','4H'],['1D','1D']];
const STYLES={scalp:{w:{'1':3,'5':3,'15':2,'60':1,'240':.5,'1D':.5},tf:'5'},intraday:{w:{'1':1,'5':1,'15':2,'60':3,'240':3,'1D':2},tf:'15'},swing:{w:{'1':0,'5':0,'15':1,'60':2,'240':3,'1D':4},tf:'240'}};
const CORE=['close','high','low','RSI','ADX','ADX+DI','ADX-DI','MACD.macd','MACD.signal','EMA20','EMA50','EMA200','BB.upper','BB.lower','ATR','Recommend.All'];
const EXT=['Stoch.K','Stoch.D','CCI20','Mom','AO','P.SAR','Pivot.M.Classic.S1','Pivot.M.Classic.S2','Pivot.M.Classic.R1','Pivot.M.Classic.R2'];
const col=(k,t)=>t==='1D'?k:k+'|'+t,keys=e=>e?CORE.concat(EXT):CORE,num=v=>typeof v==='number'&&isFinite(v);
const columns=e=>TFS.flatMap(t=>keys(e).map(k=>col(k,t[0])));
function parse(d,e){const K=keys(e),out={};let i=0;TFS.forEach(t=>{const o={};K.forEach(k=>o[k]=d[i++]);out[t[0]]=o});return out}
function scoreTF(x){
 if(CORE.some(k=>!num(x[k])))return null;
 const c=x.close,why=[];let T=0,O=0;
 const em=v=>v>0?'🟢 ':v<0?'🔴 ':'⚪ ',t=(v,m)=>{T+=v;why.push(em(v)+m)},o=(v,m)=>{O+=v;why.push(em(v)+m)};
 const tr=x.ADX>25;
 if(c>x.EMA50&&x.EMA50>x.EMA200)t(25,'Uptrend: price > EMA50 > EMA200');else if(c<x.EMA50&&x.EMA50<x.EMA200)t(-25,'Downtrend: price < EMA50 < EMA200');else t(0,'EMA trend is mixed');
 t(c>x.EMA20?10:-10,c>x.EMA20?'Price above EMA20':'Price below EMA20');
 t(x['MACD.macd']>x['MACD.signal']?15:-15,'MACD '+(x['MACD.macd']>x['MACD.signal']?'bullish':'bearish'));
 if(tr)t(x['ADX+DI']>x['ADX-DI']?10:-10,'ADX '+x.ADX.toFixed(0)+': strong trend, '+(x['ADX+DI']>x['ADX-DI']?'buyers':'sellers')+' in control');else why.push('⚪ ADX '+x.ADX.toFixed(0)+': ranging market');
 t(Math.round(x['Recommend.All']*20),'TradingView summary '+x['Recommend.All'].toFixed(2));
 if(x.RSI<30)o(12,'RSI '+x.RSI.toFixed(0)+' oversold');else if(x.RSI>70)o(-12,'RSI '+x.RSI.toFixed(0)+' overbought');else o(x.RSI>50?6:-6,'RSI '+x.RSI.toFixed(0));
 if(c<x['BB.lower'])o(8,'Price below lower Bollinger band');else if(c>x['BB.upper'])o(-8,'Price above upper Bollinger band');
 if(num(x['Stoch.K'])&&num(x['Stoch.D'])){if(x['Stoch.K']<20&&x['Stoch.K']>x['Stoch.D'])o(8,'Stochastic oversold cross up');else if(x['Stoch.K']>80&&x['Stoch.K']<x['Stoch.D'])o(-8,'Stochastic overbought cross down')}
 if(num(x.CCI20)){if(x.CCI20<-100)o(6,'CCI oversold');else if(x.CCI20>100)o(-6,'CCI overbought')}
 if(num(x.AO))o(x.AO>0?4:-4,'Awesome Osc '+(x.AO>0?'positive':'negative'));
 if(num(x.Mom))o(x.Mom>0?3:-3,'Momentum '+(x.Mom>0?'positive':'negative'));
 if(num(x['P.SAR']))o(c>x['P.SAR']?5:-5,'Parabolic SAR '+(c>x['P.SAR']?'bullish':'bearish'));
 const s=Math.max(-100,Math.min(100,Math.round((tr?1:.6)*T+(tr?.5:1.4)*O)));
 return {score:s,trending:tr,why};
}
function master(rows,opt){
 opt=opt||{};const st=STYLES[opt.style]||STYLES.intraday,tfk=opt.tradeTF||st.tf;
 let w=0,t=0;const per=[];
 TFS.forEach(([k,name])=>{const wt=st.w[k]||0,r=scoreTF(rows[k]||{});per.push({k,name,wt,r});if(r&&wt>0){w+=wt;t+=r.score*wt}});
 if(!w||per.filter(p=>p.r&&p.wt>0).length<3)return {ok:false,per};
 const score=Math.round(t/w),dir=Math.sign(score);let ag=0;
 per.forEach(p=>{if(p.r&&p.wt>0&&Math.sign(p.r.score)===dir&&Math.abs(p.r.score)>=10)ag+=p.wt});
 const conf=dir?Math.round(100*ag/w):0;let signal=score>=30?'BUY':score<=-30?'SELL':'WAIT',note=null;
 if(signal!=='WAIT'&&conf<60){signal='WAIT';note='Low timeframe agreement ('+conf+'%)'}
 if(signal!=='WAIT'&&opt.newsBlock){signal='WAIT';note=opt.newsBlock}
 const grade=conf>=85&&Math.abs(score)>=50?'A':conf>=70?'B':'C',x=rows[tfk]||{};let levels=null;
 if(signal!=='WAIT'&&num(x.ATR)){
  const q=signal==='BUY'?1:-1,r=1.5*x.ATR,c=x.close,sup=[x['Pivot.M.Classic.S1'],x['Pivot.M.Classic.S2']].filter(v=>num(v)&&v<c),res=[x['Pivot.M.Classic.R1'],x['Pivot.M.Classic.R2']].filter(v=>num(v)&&v>c);
  const support=sup.length?Math.max(...sup):null,resistance=res.length?Math.min(...res):null;
  const near=signal==='BUY'?resistance:support;
  levels={entry:c,sl:c-q*r,tp1:c+q*r*1.5,tp2:c+q*r*2.5,risk:r,support,resistance,warn:near!=null&&Math.abs(near-c)<r?near:null};
 }
 const tf=per.find(p=>p.k===tfk);
 return {ok:true,score,signal,conf,grade,note,levels,per,tradeTF:tfk,why:tf&&tf.r?tf.r.why:[],trending:tf&&tf.r?tf.r.trending:false};
}
function lots(bal,riskPct,slDist,price,sym){
 if(!(bal>0&&riskPct>0&&slDist>0&&price>0))return null;
 const cs=/XAU/.test(sym)?100:1e5,usdQuote=/USD$/.test(sym),perLot=slDist*cs/(usdQuote?1:price),risk=bal*riskPct/100;
 return {lots:Math.max(0.01,Math.floor(risk/perLot*100)/100),risk};
}
function aiPrompt(sym,m,rows){
 const x=rows[m.tradeTF]||{},f=v=>num(v)?+v.toFixed(5):null,L=m.levels;
 return 'Pair '+sym+'. Engine signal '+m.signal+' (score '+m.score+', agreement '+m.conf+'%, grade '+m.grade+'). Timeframe scores: '+m.per.filter(p=>p.r).map(p=>p.name+'='+p.r.score).join(', ')+'. On '+m.tradeTF+': price '+f(x.close)+', RSI '+f(x.RSI)+', ADX '+f(x.ADX)+', MACD '+f(x['MACD.macd'])+'/'+f(x['MACD.signal'])+', EMA20/50/200 '+f(x.EMA20)+'/'+f(x.EMA50)+'/'+f(x.EMA200)+', ATR '+f(x.ATR)+(L?'. Plan: entry '+f(L.entry)+', SL '+f(L.sl)+', TP1 '+f(L.tp1)+'.':'.')+' Give your own independent verdict. Reply ONLY JSON: {"verdict":"BUY|SELL|WAIT","risk":"LOW|MEDIUM|HIGH","reason":"max 25 words in English"}';
}
function parseAI(s){
 if(typeof s!=='string')return null;let j=null;
 try{const m=s.match(/\{[\s\S]*\}/);if(m)j=JSON.parse(m[0])}catch(e){}
 const v=String((j&&j.verdict)||(s.match(/\b(BUY|SELL|WAIT)\b/i)||[])[1]||'').toUpperCase();
 if(!/^(BUY|SELL|WAIT)$/.test(v))return null;
 return {verdict:v,risk:String((j&&j.risk)||'').toUpperCase()||'?',reason:(j&&j.reason)||''};
}
function scanPlan(sym){
 const g=/XAU/.test(sym),alt=g?[sym,'FOREXCOM:XAUUSD','TVC:GOLD']:[sym];
 return (g?['cfd','forex']:['forex','cfd']).map(s=>({screener:s,tickers:alt}));
}
function localOpinion(m){
 const g=k=>{const p=m.per.find(x=>x.k===k);return p&&p.r?p.r.score:null};
 const hs=['60','240','1D'].map(g).filter(v=>v!==null);
 if(!hs.length)return {verdict:'WAIT',risk:'HIGH',reason:'Not enough higher-timeframe data.'};
 const avg=hs.reduce((x,y)=>x+y,0)/hs.length,v=avg>=25?'BUY':avg<=-25?'SELL':'WAIT';
 const ag=hs.filter(x=>Math.sign(x)===Math.sign(avg)&&Math.abs(x)>=10).length;
 const risk=v==='WAIT'?'MEDIUM':ag===hs.length&&Math.abs(avg)>=40?'LOW':ag>=2?'MEDIUM':'HIGH';
 return {verdict:v,risk,reason:'Higher timeframes (1H, 4H, 1D) average score '+Math.round(avg)+', with '+ag+' of '+hs.length+' agreeing'+(v==='WAIT'?': no clear higher-timeframe direction.':': they lean '+v+'.')};
}
const api={TFS,STYLES,columns,parse,scoreTF,master,lots,aiPrompt,parseAI,scanPlan,localOpinion};
if(typeof module!=='undefined')module.exports=api;else root.FX=api;
})(this);
