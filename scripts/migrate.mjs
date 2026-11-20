import {readFile} from 'node:fs/promises';
import {migration} from '../lib/server/migration.ts';
const [file,...args]=process.argv.slice(2);
if(!file){console.error('Gebruik: node --env-file=.env.local scripts/migrate.mjs bestand.json [--vervang-beginwaarden] [--bevestig vergelijkingstoken]');process.exit(2);}
try{
 const raw=await readFile(file,'utf8'),idx=args.indexOf('--bevestig');
 if(idx!==-1&&!args[idx+1])throw Error('Geef het token van de eerdere vergelijking mee.');
 const r=await migration(raw,args.includes('--vervang-beginwaarden'),idx<0?undefined:args[idx+1]);
 console.table(r.report);console.log(r.applied?'Import afgerond.':'Vergelijking gereed. Pas dezelfde opdracht toe met --bevestig '+r.token+' om de getoonde wijzigingen op te slaan.');
}catch(e){console.error(e.message);process.exitCode=1;}

