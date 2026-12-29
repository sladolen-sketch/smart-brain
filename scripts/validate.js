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
const localEngine=read('local-engine.js');
const nativeAutomation=read('plugins/android-automation/android/src/main/java/com/smartbrain/automation/SmartBrainAutomationPlugin.java');
const nativeService=read('plugins/android-automation/android/src/main/java/com/smartbrain/automation/SmartBrainAccessibilityService.java');
const nativeAgent=read('plugins/android-automation/android/src/main/java/com/smartbrain/automation/SmartBrainBackgroundService.java');
if(!nativeAutomation.includes('void openUrl(PluginCall c)')||!nativeAgent.includes('"open_url".equals(type)')||!read('app.js').includes("case 'open_url'"))fail('Website navigation must be available in foreground and background Android agents');else ok('Android agent supports validated website navigation');
if(!nativeAutomation.includes('void shareText(PluginCall c)')||!nativeAgent.includes('"share_text".equals(type)')||!read('app.js').includes("case 'share_text'"))fail('System share-sheet integration must be available in foreground and background Android agents');else ok('Android agent supports user-mediated sharing into installed apps');
if(!read('index.html').includes('Прозрачность и контроль'))fail('Automation disclosure must be visible before enabling device control');else ok('Automation disclosure is visible in the device-control interface');
if(!nativeService.includes('boolean match=(text.isEmpty()||text.equals(t))&&(id.isEmpty()||id.equals(v))&&(desc.isEmpty()||desc.equals(d))'))fail('Accessibility selectors must match all supplied fields, not any one field');else ok('Accessibility selectors require all supplied fields to match');
if(!localEngine.includes("id: 'qwen3-0.6b-q4_0'")||!localEngine.includes('expectedMinBytes: 400 * 1024 * 1024'))fail('Local model must use the A52 smoke-test Qwen3 0.6B Q4_0 profile');else ok('Local model profile matches the 429 MB A52 smoke-test target');
if(localEngine.includes('Qwen3-4B-Q4_K_M.gguf')||html.includes('Qwen3 4B · Q4_K_M')||html.includes('2,5 ГБ'))fail('Legacy 4B local model references remain in the active UI/runtime');else ok('No legacy 4B model references remain in the active UI/runtime');
const extract=(source,token)=>source.split(token).slice(1).map(part=>part.split('"')[0]);
const ids=extract(html,'id="');
const duplicateIds=ids.filter((id,i)=>ids.indexOf(id)!==i);
if(duplicateIds.length)fail('Duplicate HTML ids: '+[...new Set(duplicateIds)].join(', '));else ok('HTML ids are unique');
const toolIds=extract(html,'data-power-tool="');
if(toolIds.length!==25||new Set(toolIds).size!==25)fail('Expected 25 unique power tools, found '+toolIds.length);else ok('25 unique power tools registered');
const creatorCount=html.split('data-prompt="').length-1;
if(creatorCount<15)fail('Creator toolkit prompt count is below 15');else ok(creatorCount+' creator prompts registered');
if(!css.includes('--sb-line:'))fail('Missing --sb-line theme variable');else ok('Power tools theme variables present');
const start=sw.indexOf('const FILES=['),end=sw.indexOf('];',start);
if(start<0||end<0)fail('Service worker asset list missing');
else{
 const assets=sw.slice(start+'const FILES=['.length,end).split("'").filter((_,i)=>i%2===1);
 for(const asset of assets){const local=asset.startsWith('./')?asset.slice(2):asset;if(!fs.existsSync(path.join(root,local)))fail('Service worker caches missing asset '+asset)}
 ok('Service worker cache assets exist');
}
if(!workflow.includes('index.html app.js power-tools.js'))fail('Android workflow does not copy power-tools.js');else ok('Android build includes power tools');
if(!workflow.includes('applicationIdSuffix ".beta"')||!workflow.includes('minSdkVersion = 24'))fail('Android beta build must use an isolated package ID and Shizuku-compatible minimum SDK');else ok('Android beta build is isolated from existing installs and targets API 24+');
if(!html.includes("load('app.js',()=>load('power-tools.js'"))fail('PWA does not load power-tools.js');else ok('PWA script loader includes power tools');
try{JSON.parse(read('manifest.webmanifest'));ok('Web app manifest is valid JSON')}catch(e){fail('Invalid manifest JSON: '+e.message)}
if(process.exitCode)process.exit(1);
console.log('Smart Brain static validation passed.');
