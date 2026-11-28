'use strict';
(function(root){
class IVYProfiles {
 constructor({storage,key,defaults,normalize}){this.storage=storage;this.key=key;this.defaults=defaults;this.normalize=normalize;this.entries=new Map();this.current={...defaults};this.mirror={};this.seen=new Set();this.error='';try{const raw=storage().getItem(key);if(raw){const d=JSON.parse(raw);this.current={...defaults,...this.clean(d.current)};this.mirror=this.clean(d.mirror);for(const [n,p] of Object.entries(d.profiles||{})){const name=this.name(n);if(name&&this.entries.size<200)this.entries.set(name,{...defaults,...this.clean(p)});}}}catch(e){this.error='Lokaler Speicher nicht verfügbar';}}
 name(n){return typeof n==='string'?n.trim().slice(0,80):'';}
 clean(o){const out={};if(!o||typeof o!=='object'||Array.isArray(o))return out;for(const k of Object.keys(this.defaults)){if(Object.prototype.hasOwnProperty.call(o,k)){const v=this.normalize(k,o[k]);if(v!==undefined)out[k]=v;}}return out;}
 names(){return [...this.entries.keys()].sort((a,b)=>a.localeCompare(b,'de'));}
 has(n){return this.entries.has(n);}
 get(n){const p=this.entries.get(n);return p?{...p}:null;}
 save(n,o){n=this.name(n);if(!n)throw Error('Profilname fehlt.');if(!this.has(n)&&this.entries.size>=200)throw Error('Maximal 200 Profile.');this.entries.set(n,{...this.defaults,...this.clean(o)});return this.flush();}
 remove(n){this.entries.delete(n);return this.flush();}
 native(k,v){const first=!this.seen.has(k);this.seen.add(k);const replay=first&&Object.prototype.hasOwnProperty.call(this.mirror,k)&&this.mirror[k]===v;this.mirror[k]=v;return !replay;}
 resetMirror(){this.mirror={};this.seen.clear();}
 backup(o=this.current){return {format:'ivy-profile-backup',version:1,current:this.clean(o),profiles:Object.fromEntries(this.entries)};}
 importBackup(d){if(!d||d.format!=='ivy-profile-backup'||d.version!==1||!d.profiles||typeof d.profiles!=='object'||Array.isArray(d.profiles))throw Error('Ungültige Sicherung.');const next=new Map(this.entries);for(const [raw,p] of Object.entries(d.profiles)){const n=this.name(raw);if(!n||!p||typeof p!=='object'||Array.isArray(p))throw Error('Ungültiger Profileintrag.');next.set(n,{...this.defaults,...this.clean(p)});}if(next.size>200)throw Error('Maximal 200 Profile.');this.entries=next;this.current={...this.defaults,...this.clean(d.current)};return this.flush();}
 flush(){try{this.storage().setItem(this.key,JSON.stringify({...this.backup(),mirror:this.mirror}));this.error='';return true;}catch(e){this.error='Lokaler Speicher nicht verfügbar oder voll; bitte Backup exportieren.';return false;}}
}
root.IVYProfiles=IVYProfiles;
if(typeof module!=='undefined')module.exports=IVYProfiles;
})(typeof window==='undefined'?globalThis:window);
