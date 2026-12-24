(()=>{'use strict';
const $=s=>document.querySelector(s);
const input=$('#powerToolInput'),result=$('#powerToolResult');
if(!input||!result)return;
const lines=s=>s.replace(/\r/g,'').split('\n');
const unique=a=>[...new Set(a)];
const csvParse=s=>{
 const rows=[];let row=[],cell='',quoted=false;
 for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'&&quoted&&s[i+1]==='"'){cell+='"';i++}else if(c==='"'){quoted=!quoted}else if(c===','&&!quoted){row.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell=''}else cell+=c}
 row.push(cell);if(row.length>1||row[0]!=='')rows.push(row);return rows;
};
const csvCell=v=>{const s=String(v??'');return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
const utf8ToBase64=s=>{const bytes=new TextEncoder().encode(s);let binary='';bytes.forEach(b=>binary+=String.fromCharCode(b));return btoa(binary)};
const base64ToUtf8=s=>{const binary=atob(s.replace(/\s/g,''));const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));return new TextDecoder('utf-8',{fatal:true}).decode(bytes)};
const stopWords=new Set('и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне было вот от меня еще нет о из ему когда даже ну вдруг ли если уже или ни быть был него до вас этот тем чтобы их чем при давай'.split(' '));
const tools={
clean:s=>s.replace(/[\t\u00a0 ]+/g,' ').replace(/ *\n */g,'\n').trim(),
lines:s=>lines(s).map(x=>x.trim()).filter(Boolean).join('\n'),
unique:s=>unique(lines(s).map(x=>x.trim()).filter(Boolean)).join('\n'),
sort:s=>lines(s).map(x=>x.trim()).filter(Boolean).sort((a,b)=>a.localeCompare(b,'ru')).join('\n'),
reverse:s=>lines(s).reverse().join('\n'),
upper:s=>s.toLocaleUpperCase('ru'),
lower:s=>s.toLocaleLowerCase('ru'),
sentences:s=>s.toLocaleLowerCase('ru').replace(/(^|[.!?]\s+)([а-яёa-z])/giu,(_,a,b)=>a+b.toLocaleUpperCase('ru')),
title:s=>s.toLocaleLowerCase('ru').replace(/(^|[\s-])([а-яёa-z])/giu,(_,a,b)=>a+b.toLocaleUpperCase('ru')),
stats:s=>{const words=s.trim()?s.trim().split(/\s+/u):[];const chars=[...s].length;return 'Символов: '+chars+'\nБез пробелов: '+[...s.replace(/\s/g,'')].length+'\nСлов: '+words.length+'\nСтрок: '+(s?lines(s).length:0)+'\nАбзацев: '+s.split(/\n\s*\n/).filter(x=>x.trim()).length+'\nВремя чтения: '+Math.max(1,Math.ceil(words.length/200))+' мин.'},
emails:s=>unique(s.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)||[]).join('\n')||'Email не найдены',
urls:s=>unique(s.match(/https?:\/\/[^\s<>"']+/gi)||[]).join('\n')||'Ссылки не найдены',
hashtags:s=>unique(s.match(/#[\p{L}\p{N}_]+/gu)||[]).join('\n')||'Хештеги не найдены',
keywords:s=>{const freq=new Map();(s.toLocaleLowerCase('ru').match(/[\p{L}\p{N}]{3,}/gu)||[]).forEach(w=>{if(!stopWords.has(w))freq.set(w,(freq.get(w)||0)+1)});return [...freq].sort((a,b)=>b[1]-a[1]).slice(0,20).map(([w,n])=>w+' — '+n).join('\n')||'Недостаточно текста'},
slug:s=>{const map={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'yo',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'kh',ц:'ts',ч:'ch',ш:'sh',щ:'shch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};return s.toLocaleLowerCase('ru').replace(/[а-яё]/g,c=>map[c]??c).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')},
jsonPretty:s=>JSON.stringify(JSON.parse(s),null,2),
jsonMin:s=>JSON.stringify(JSON.parse(s)),
b64encode:utf8ToBase64,
b64decode:base64ToUtf8,
urlEncode:s=>encodeURIComponent(s),
urlDecode:s=>decodeURIComponent(s.replace(/\+/g,'%20')),
csvJson:s=>{const rows=csvParse(s);if(rows.length<2)throw Error('Нужны заголовки и хотя бы одна строка CSV');const headers=rows.shift();return JSON.stringify(rows.filter(r=>r.some(v=>v!=='')).map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]??'']))),null,2)},
jsonCsv:s=>{const data=JSON.parse(s);if(!Array.isArray(data)||!data.length||!data.every(x=>x&&typeof x==='object'&&!Array.isArray(x)))throw Error('Ожидается непустой массив объектов JSON');const headers=[...new Set(data.flatMap(Object.keys))];return [headers.map(csvCell).join(','),...data.map(row=>headers.map(h=>csvCell(typeof row[h]==='object'&&row[h]!==null?JSON.stringify(row[h]):row[h])).join(','))].join('\n')},
checklist:s=>lines(s).map(x=>x.trim()).filter(Boolean).map(x=>'- [ ] '+x.replace(/^[-*•]\s*/, '')).join('\n'),
numbered:s=>lines(s).map(x=>x.trim()).filter(Boolean).map((x,i)=>(i+1)+'. '+x.replace(/^\d+[.)]\s*/, '')).join('\n')
};
let output='';
document.querySelector('.power-tool-grid').addEventListener('click',e=>{
 const button=e.target.closest('[data-power-tool]');if(!button)return;
 const key=button.dataset.powerTool,fn=tools[key];if(!fn)return;
 try{output=String(fn(input.value));result.classList.remove('is-error');result.textContent=output||'Готово: результат пустой.'}
 catch(err){output='';result.classList.add('is-error');result.textContent='Не удалось обработать данные: '+(err?.message||'проверь входной текст')}
});
$('#powerToolCopy').addEventListener('click',async()=>{if(!output){result.textContent='Сначала запусти инструмент.';return}try{await navigator.clipboard.writeText(output);result.textContent='Результат скопирован.\n\n'+output}catch{result.textContent='Копирование недоступно в этом браузере. Выдели результат вручную.\n\n'+output}});
$('#powerToolDownload').addEventListener('click',()=>{if(!output){result.textContent='Сначала запусти инструмент.';return}const url=URL.createObjectURL(new Blob([output],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='smart-brain-result.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
$('#powerToolClear').addEventListener('click',()=>{input.value='';output='';result.classList.remove('is-error');result.textContent='Поле очищено. Выбери инструмент.'});
})();