'use strict';
const fs=require('node:fs');
const path=require('node:path');
const root=process.cwd();
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const fail=m=>{console.error('FAIL: '+m);process.exitCode=1};
const ok=m=>console.log('OK: '+m);
const required=['index.html','app.js','power-tools.js','styles.css','sw.js','manifest.webmanifest','local-engine.js','automation-bridge.js','.github/workflows/android-apk.yml'];
for(const file of required){if(!fs.existsSync(path.join(root,file)))fail('Missing required file '+file);else ok('Found '+file)}
if(process.exitCode)process.exit(1);
const html=read('index.html'),css=read('styles.css'),sw=read('sw.js'),workflow=read('.github/workflows/android-apk.yml');
const ids=[...html.matchAll(/\\bid="([^"]+)"/g)].map(m=>m[1]);
const duplicateIds=ids.filter((id,i)=>ids.indexOf(id)!==i);
if(duplicateIds.length)fail('Duplicate HTML ids: '+[...new Set(duplicateIds)].join(', '));else ok('HTML ids are unique');
const toolIds=[...html.matchAll(/data-power-tool="([^"]+)"/g)].map(m=>m[1]);
if(toolIds.length!==25||new Set(toolIds).size!==25)fail('Expected 25 unique power tools, found '+toolIds.length);else ok('25 unique power tools registered');
const creatorCount=[...html.matchAll(/data-prompt="[^"]+"/g)].length;
if(creatorCount<15)fail('Creator toolkit prompt count is below 15');else ok(creatorCount+' creator prompts registered');
if(!css.includes('--sb-line:'))fail('Missing --sb-line theme variable');else ok('Power tools theme variables present');
const filesMatch=sw.match(/const FILES=\\[(.*?)\\];/);
if(!filesMatch)fail('Service worker asset list missing');
else{
 const assets=[...filesMatch[1].matchAll(/'([^']+)'/g)].map(m=>m[1]);
 for(const asset of assets){const local=asset.replace(/^\\.\\//,'');if(!fs.existsSync(path.join(root,local)))fail('Service worker caches missing asset '+asset)}
 ok('Service worker cache assets exist');
}
if(!workflow.includes('index.html app.js power-tools.js'))fail('Android workflow does not copy power-tools.js');else ok('Android build includes power tools');
if(!html.includes("load('app.js',()=>load('power-tools.js'"))fail('PWA does not load power-tools.js');else ok('PWA script loader includes power tools');
try{JSON.parse(read('manifest.webmanifest'));ok('Web app manifest is valid JSON')}catch(e){fail('Invalid manifest JSON: '+e.message)}
if(process.exitCode)process.exit(1);
console.log('Smart Brain static validation passed.');
