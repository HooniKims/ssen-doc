'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),asar=require('@electron/asar');
const releaseDir=process.env.SSENDOC_RELEASE_DIR||'release',version=require('../package.json').version;const root=path.resolve(releaseDir,'win-unpacked'),archive=path.join(root,'resources/app.asar'),entries=asar.listPackage(archive);let checked=0;
for(const entry of entries){const relative=entry.replace(/^\\/,'').replaceAll('\\','/'),nativePath=path.normalize(relative);if(!/^(app|src|assets|modules)\//.test(relative)||asar.statFile(archive,nativePath).files)continue;const file=path.resolve(relative);if(fs.existsSync(file)&&fs.statSync(file).isFile()){assert.deepEqual(asar.extractFile(archive,nativePath),fs.readFileSync(file),`Packaged file differs: ${relative}`);checked++;}}
const p=JSON.parse(asar.extractFile(archive,'package.json'));assert.equal(p.main,'app/main.cjs');assert.equal(p.version,version);assert.deepEqual(JSON.parse(asar.extractFile(archive,path.normalize('src/ai/models.json'))).models.map(m=>m.id),['qwen3-0.6b']);assert.ok(checked>50);assert.ok(!entries.some(e=>/\.gguf$/i.test(e)));const native=path.join(root,'resources/native/ssen-hwpx.exe');assert.ok(fs.statSync(native).size>10000);
assert.ok(!entries.some(e=>/auth-launch|[\\/]tests[\\/]fixtures/.test(e)),'Test auth fixture must never be packaged');
for(const file of ['src/checker.cjs','src/knowledge/retrieve.cjs','src/knowledge/korean-rules.json','app/issue-view.mjs','app/proofreading.css','assets/Pretendard-Regular.woff2','assets/Pretendard-SemiBold.woff2'])assert.deepEqual(asar.extractFile(archive,path.normalize(file)),fs.readFileSync(file),`Missing or outdated correction resource: ${file}`);
assert.ok(!entries.some(e=>/Ghanachocolate\.ttf$/i.test(e)),'Logo source font must not be bundled');
for(const font of ['A2Z-4Regular.ttf','A2Z-6SemiBold.ttf','A2Z-OFL.txt']){
 const file=path.normalize('assets/fonts/'+font);
 assert.deepEqual(asar.extractFile(archive,file),fs.readFileSync(file),`Missing or outdated UI font resource: ${font}`);
}
assert.ok(!entries.some(e=>/[/\\]assets[/\\]fonts[/\\](Cafe24|Hakgyoansim)/i.test(e)),'Legacy UI fonts must not be bundled');
const logo=asar.extractFile(archive,path.normalize('assets/logo.svg')).toString('utf8');assert.ok(logo.includes('<path'));assert.ok(!logo.includes('<text'));
for(const file of fs.readdirSync('app/auth'))assert.deepEqual(asar.extractFile(archive,path.normalize('app/auth/'+file)),fs.readFileSync('app/auth/'+file));
const license=fs.readFileSync('LICENSE','utf8');assert.equal(asar.extractFile(archive,'LICENSE').toString('utf8'),license);assert.equal(p.license,'SEE LICENSE IN LICENSE');
const installedLicense=fs.readFileSync(path.join(root,'LICENSE.txt'));assert.deepEqual(installedLicense,fs.readFileSync('build/LICENSE.txt'));assert.equal(installedLicense.toString('utf16le',2),license.replace(/\r?\n/g,'\r\n'));
const variants=fs.readdirSync(path.join(root,'resources/app.asar.unpacked/node_modules/@node-llama-cpp'));assert.deepEqual(variants,['win-x64']);
const artifacts=fs.readdirSync(releaseDir).filter(f=>[`SsenDoc-Setup-${version}.exe`,`SsenDoc-${version}-x64.zip`].includes(f)).map(name=>({name,bytes:fs.statSync(path.join(releaseDir,name)).size,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(releaseDir,name))).digest('hex')}));
assert.equal(artifacts.length,2);const report={version,date:new Date().toISOString(),checkedFiles:checked,nativeVariants:variants,modelsBundled:false,artifacts};fs.writeFileSync('docs/PACKAGE-VERIFICATION.json',JSON.stringify(report,null,2));fs.writeFileSync(path.join(releaseDir,'SHA256SUMS.txt'),artifacts.map(a=>`${a.sha256}  ${a.name}`).join('\n')+'\n');console.log(report);
