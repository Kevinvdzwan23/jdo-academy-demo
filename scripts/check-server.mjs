import assert from 'node:assert/strict';
const base=process.argv[2]||'http://127.0.0.1:3000';
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname));
assert.match(await (await fetch(base)).text(),/Medewerkerspaneel/);
assert.equal((await (await fetch(base+'/api/health')).json()).status,'ok');
assert.equal((await fetch(base+'/api/work?scope=staff')).status,401);
for(const path of ['/favicon.svg','/fonts/inter-normal-400.ttf','/deel2-export.html'])assert.equal((await fetch(base+path)).status,200);
console.log('Website, gezondheidscontrole, afgeschermd medewerkerspaneel en assets geslaagd.');

