/* Server half of the password verifier. The browser stretches the password with
   PBKDF2-HMAC-SHA256 (600k iterations); the submitted proof is itself a credential.
   Never log the proof, password, recovery key, pepper, or session cookie. */
const SCHEMAS=[
 `CREATE TABLE IF NOT EXISTS ca_passwords (
 account_id TEXT PRIMARY KEY REFERENCES ca_accounts(id) ON DELETE CASCADE,
 client_salt TEXT NOT NULL, server_salt TEXT NOT NULL, verifier TEXT NOT NULL,
 scheme TEXT NOT NULL, changed_at INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS ca_auth_limits (
 bucket TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
 `CREATE INDEX IF NOT EXISTS ca_auth_limits_expiry ON ca_auth_limits(expires_at)`
];
const SCHEME='pbkdf2-sha256-600k+hmac-sha256-v1';
const bytes=s=>new TextEncoder().encode(s);
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const unhex=s=>new Uint8Array(s.match(/../g).map(x=>parseInt(x,16)));
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
export const passwordEnabled=pepper=>typeof pepper==='string'&&pepper.length>=32&&pepper.length<=1024;
export const validProof=(p,s)=>typeof p==='string'&&/^[0-9a-f]{64}$/.test(p)&&typeof s==='string'&&/^[0-9a-f]{32}$/.test(s);
export const validUsername=u=>typeof u==='string'&&/^[A-Za-z0-9_]{3,20}$/.test(u);
let schemaPromise=null;
export async function passwordSchema(db){
 if(!schemaPromise)schemaPromise=db.batch(SCHEMAS.map(s=>db.prepare(s))).catch(e=>{schemaPromise=null;throw e;});
 await schemaPromise;
}
async function hmacKey(pepper){
 if(!passwordEnabled(pepper))throw Error('Password sign-in is not configured');
 return crypto.subtle.importKey('raw',bytes(pepper),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
}
async function mac(pepper,value){return hex(await crypto.subtle.sign('HMAC',await hmacKey(pepper),bytes(value)));}
const message=(accountId,clientSalt,serverSalt,proof)=>[`chessalytic-password-v1`,accountId,clientSalt,serverSalt,proof].join('\0');
export async function prepareVerifier(pepper,accountId,proof,clientSalt,now){
 if(!validProof(proof,clientSalt))throw Error('Invalid password proof');
 const serverSalt=random(32),verifier=await mac(pepper,message(accountId,clientSalt,serverSalt,proof));
 return {accountId,clientSalt,serverSalt,verifier,scheme:SCHEME,now};
}
export function saveVerifier(db,v){
 return db.prepare(`INSERT INTO ca_passwords(account_id,client_salt,server_salt,verifier,scheme,changed_at) VALUES(?,?,?,?,?,?)
  ON CONFLICT(account_id) DO UPDATE SET client_salt=excluded.client_salt,server_salt=excluded.server_salt,verifier=excluded.verifier,scheme=excluded.scheme,changed_at=excluded.changed_at`)
  .bind(v.accountId,v.clientSalt,v.serverSalt,v.verifier,v.scheme,v.now);
}
export async function passwordParams(db,pepper,username){
 const row=await db.prepare('SELECT p.client_salt FROM ca_accounts a JOIN ca_passwords p ON p.account_id=a.id WHERE a.username=? COLLATE NOCASE').bind(username).first();
 // Unknown usernames get a stable, indistinguishable dummy salt.
 return {salt:row?.client_salt||(await mac(pepper,'chessalytic-dummy-salt-v1\0'+username.toLowerCase())).slice(0,32),iterations:600000};
}
export async function verifyPassword(db,pepper,username,proof,clientSalt){
 if(!validProof(proof,clientSalt)||!validUsername(username))return null;
 const row=await db.prepare('SELECT a.id,a.username,a.created_at,p.client_salt,p.server_salt,p.verifier,p.scheme FROM ca_accounts a JOIN ca_passwords p ON p.account_id=a.id WHERE a.username=? COLLATE NOCASE').bind(username).first();
 // Use WebCrypto's constant-time HMAC verification, including on unknown users.
 const signature=row?.verifier&&/^[a-f0-9]{64}$/.test(row.verifier)?unhex(row.verifier):new Uint8Array(32);
 const ok=await crypto.subtle.verify('HMAC',await hmacKey(pepper),signature,bytes(message(row?.id||'missing',clientSalt,row?.server_salt||'0'.repeat(64),proof)));
 return ok&&row&&row.scheme===SCHEME&&row.client_salt===clientSalt?{id:row.id,username:row.username,created_at:row.created_at}:null;
}
/* Fixed, short windows limit guessing and signup abuse. Bucket identifiers are
   keyed hashes: no plaintext IP addresses or usernames in the rate-limit table. */
export async function authAllowed(db,pepper,request,kind,username=''){
 const ip=request.headers.get('CF-Connecting-IP')||'unknown';
 const u=username.toLowerCase().slice(0,20),now=Date.now();
 const rules=kind==='signup'?[['signup-ip:'+ip,8,3600000]]:
  kind==='params'?[['params-ip:'+ip,120,3600000]]:
  [['login-ip:'+ip,40,600000],['login-user:'+u,30,600000],['login-pair:'+ip+':'+u,10,600000]];
 const buckets=await Promise.all(rules.map(async ([scope,max,window])=>({bucket:await mac(pepper,'chessalytic-rate-v1\0'+scope+'\0'+Math.floor(now/window)),max,expires:(Math.floor(now/window)+1)*window})));
 await db.batch([
  ...buckets.map(b=>db.prepare('INSERT INTO ca_auth_limits(bucket,hits,expires_at) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1').bind(b.bucket,b.expires)),
  db.prepare('DELETE FROM ca_auth_limits WHERE bucket IN (SELECT bucket FROM ca_auth_limits WHERE expires_at<=? LIMIT 40)').bind(now)
 ]);
 const counts=await Promise.all(buckets.map(b=>db.prepare('SELECT hits FROM ca_auth_limits WHERE bucket=?').bind(b.bucket).first()));
 return buckets.every((b,i)=>counts[i]&&counts[i].hits<=b.max);
}
