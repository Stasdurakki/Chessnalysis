import {identitySchema,playerIdentity,validFlair} from './_identity.js';
import {ownerSchema,ownerTools,styleAudit,publicSiteStatus,accountSuspension} from './_owner.js';
import {passwordSchema,passwordEnabled,validProof,validUsername,prepareVerifier,saveVerifier,passwordParams,verifyPassword,authAllowed} from './_passwords.js';
/* Chessalytic accounts and rating foundation. Server-only module. */
export const RATING_CATEGORIES=Object.freeze(['bullet','blitz','rapid','classical']);
export const START_RATING=1000;
export const RATING_K=32;
const SESSION_MS=30*86400000, COOKIE='__Host-chessalytic_session';
const SCHEMAS=[
 `CREATE TABLE IF NOT EXISTS ca_accounts (
 id TEXT PRIMARY KEY, username TEXT NOT NULL COLLATE NOCASE UNIQUE,
 key_hash TEXT NOT NULL UNIQUE, created_at INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS ca_sessions (
 token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES ca_accounts(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL)`,
 `CREATE INDEX IF NOT EXISTS ca_sessions_expiry ON ca_sessions(expires_at)`,
 `CREATE TABLE IF NOT EXISTS ca_ratings (
 account_id TEXT NOT NULL REFERENCES ca_accounts(id) ON DELETE CASCADE,
 category TEXT NOT NULL CHECK(category IN ('bullet','blitz','rapid','classical')),
 rating INTEGER NOT NULL DEFAULT 1000 CHECK(rating>=100),
 games INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0,
 draws INTEGER NOT NULL DEFAULT 0, losses INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(account_id,category))`,
 `CREATE TABLE IF NOT EXISTS ca_rating_events (
 game_id TEXT PRIMARY KEY, category TEXT NOT NULL, white_id TEXT NOT NULL, black_id TEXT NOT NULL,
 outcome TEXT NOT NULL CHECK(outcome IN ('1-0','0-1','1/2-1/2')),
 white_before INTEGER NOT NULL, black_before INTEGER NOT NULL,
 white_delta INTEGER NOT NULL, black_delta INTEGER NOT NULL,
 applied INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`,
 `CREATE INDEX IF NOT EXISTS ca_rating_events_white ON ca_rating_events(white_id,created_at)`,
 `CREATE INDEX IF NOT EXISTS ca_rating_events_black ON ca_rating_events(black_id,created_at)`
];
let schemaPromise=null;
export async function accountSchema(db){
 if(!schemaPromise)schemaPromise=db.batch(SCHEMAS.map(s=>db.prepare(s))).catch(e=>{schemaPromise=null;throw e;});
 await schemaPromise;await passwordSchema(db);await identitySchema(db);await ownerSchema(db);
}
export async function digest(value){const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));return hex(bytes);}
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export const randomHex=(n=32)=>hex(crypto.getRandomValues(new Uint8Array(n)));
const validKey=k=>typeof k==='string'&&/^[a-f0-9]{64}$/.test(k);
const json=(data,status=200,cookie=null)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(cookie?{'Set-Cookie':cookie}:{})}});
const error=(message,status=400)=>json({ok:false,error:message},status);
const cookieValue=(token,age=SESSION_MS/1000)=>`${COOKIE}=${token}; Max-Age=${Math.floor(age)}; Path=/; Secure; HttpOnly; SameSite=Strict`;
function sessionToken(request){const match=(request.headers.get('Cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='));const token=match?.slice(COOKIE.length+1);return validKey(token)?token:null;}
export async function signedInAccount(db,request){
 const token=sessionToken(request);if(!token)return null;
 return db.prepare('SELECT a.id,a.username,a.created_at FROM ca_accounts a JOIN ca_sessions s ON s.account_id=a.id WHERE s.token_hash=? AND s.expires_at>?').bind(await digest(token),Date.now()).first();
}
export async function unlockedOwner(db,request){
 const account=await signedInAccount(db,request);
 if(!account)return null;
 const identity=await playerIdentity(db,account.id);
 if(identity?.role!=='owner'||identity.playerId!==777)return null;
 const unlock=await db.prepare('SELECT expires_at FROM ca_owner_unlocks WHERE token_hash=? AND expires_at>?').bind(await digest(sessionToken(request)),Date.now()).first();
 return unlock?account:null;
}
export async function accountProfile(db,account){
 const rows=await db.prepare('SELECT category,rating,games,wins,draws,losses FROM ca_ratings WHERE account_id=?').bind(account.id).all();
 const password=await db.prepare('SELECT account_id FROM ca_passwords WHERE account_id=?').bind(account.id).first();
 const identity=await playerIdentity(db,account.id);
 return {...(identity||{username:account.username,role:'player'}),createdAt:account.created_at,suspension:await accountSuspension(db,account.id),hasPassword:!!password,ratings:RATING_CATEGORIES.map(category=>rows.results.find(r=>r.category===category)||{category,rating:START_RATING,games:0,wins:0,draws:0,losses:0})};
}
async function newSession(db,account,request,now,clientSalt){
 const token=randomHex(),tokenHash=await digest(token),previous=sessionToken(request);
 const guard='EXISTS(SELECT 1 FROM ca_passwords WHERE account_id=? AND client_salt=?)';
 const args=[account.id,clientSalt];
 const statements=[
  db.prepare('DELETE FROM ca_sessions WHERE token_hash IN (SELECT token_hash FROM ca_sessions WHERE expires_at<=? LIMIT 100)').bind(now),
  db.prepare("UPDATE ca_accounts SET key_hash='disabled:'||id WHERE id=? AND key_hash<>'disabled:'||id AND "+guard).bind(account.id,...args)
 ];
 if(previous)statements.push(db.prepare('DELETE FROM ca_sessions WHERE token_hash=? AND '+guard).bind(await digest(previous),...args));
 statements.push(db.prepare('INSERT INTO ca_sessions(token_hash,account_id,expires_at) SELECT ?,?,? WHERE '+guard).bind(tokenHash,account.id,now+SESSION_MS,...args));
 const result=await db.batch(statements);
 return result.at(-1)?.meta?.changes===1?token:null;
}
/* Password change and one-time legacy conversion share the same guarded,
   atomic credential rotation. A concurrent change cannot create a session
   or revoke sessions unless its own verifier was successfully installed. */
async function rotatePassword(db,account,verifier,change,now){
 const token=randomHex(),tokenHash=await digest(token);
 const guard='EXISTS(SELECT 1 FROM ca_passwords WHERE account_id=? AND verifier=?)';
 const args=[account.id,verifier.verifier];
 const result=await db.batch([change,
  db.prepare("UPDATE ca_accounts SET key_hash='disabled:'||id WHERE id=? AND "+guard).bind(account.id,...args),
  db.prepare('DELETE FROM ca_owner_unlocks WHERE token_hash IN (SELECT token_hash FROM ca_sessions WHERE account_id=?) AND '+guard).bind(account.id,...args),
  db.prepare('DELETE FROM ca_sessions WHERE account_id=? AND '+guard).bind(account.id,...args),
  db.prepare('INSERT INTO ca_sessions(token_hash,account_id,expires_at) SELECT ?,?,? WHERE '+guard).bind(tokenHash,account.id,now+SESSION_MS,...args)]);
 if(result[0]?.meta?.changes!==1)return error('Credentials changed. Sign in again and retry.',409);
 return json({ok:true,passwordEnabled:true,account:await accountProfile(db,account)},200,cookieValue(token));
}
export async function accountAction(db,request,b,pepper){
 await accountSchema(db);
 const now=Date.now(),passwords=passwordEnabled(pepper);
 if(b.action==='account_me'){
  const account=await signedInAccount(db,request);
  return json({ok:true,passwordEnabled:passwords,account:account?await accountProfile(db,account):null,site:await publicSiteStatus(db,now)});
 }
 if(typeof b.action==='string'&&b.action.startsWith('account_owner_')){
  const account=await signedInAccount(db,request);
  if(!account)return error('Sign in first.',401);
  const identity=await playerIdentity(db,account.id);
  if(identity?.role!=='owner'||identity.playerId!==777)return error('Owner access required.',403);
  if(!passwords)return error('Owner access requires password authentication.',503);
  const tokenHash=await digest(sessionToken(request));
  if(b.action==='account_owner_unlock'){
   if(!validProof(b.proof,b.salt))return error('Invalid password.',401);
   if(!await authAllowed(db,pepper,request,'login',account.username))return error('Too many attempts. Try again later.',429);
   const verified=await verifyPassword(db,pepper,account.username,b.proof,b.salt);
   if(verified?.id!==account.id)return error('Invalid password.',401);
   await db.prepare('INSERT INTO ca_owner_unlocks(token_hash,expires_at) VALUES(?,?) ON CONFLICT(token_hash) DO UPDATE SET expires_at=excluded.expires_at').bind(tokenHash,now+15*60000).run();
   return json({ok:true});
  }
  if(b.action==='account_owner_lock'){
   await db.prepare('DELETE FROM ca_owner_unlocks WHERE token_hash=?').bind(tokenHash).run();
   return json({ok:true});
  }
  const unlock=await db.prepare('SELECT expires_at FROM ca_owner_unlocks WHERE token_hash=? AND expires_at>?').bind(tokenHash,now).first();
  if(!unlock)return json({ok:false,locked:true,error:'Confirm your password to unlock owner tools.'},403);
  if(b.action==='account_owner_fun_status')return json({ok:true,unlockUntil:unlock.expires_at});
  if(b.action==='account_owner_display_elo'){
   if(b.rating!==null&&(!Number.isInteger(b.rating)||b.rating<100||b.rating>9999))return error('Choose an Owner Elo between 100 and 9999, or reset it.');
   const change=b.rating===null?db.prepare('DELETE FROM ca_owner_display_elo WHERE account_id=?').bind(account.id):db.prepare('INSERT INTO ca_owner_display_elo(account_id,rating) VALUES(?,?) ON CONFLICT(account_id) DO UPDATE SET rating=excluded.rating').bind(account.id,b.rating);
   await db.batch([change,db.prepare("INSERT INTO ca_owner_audit(action,target_id,detail,created_at) VALUES('owner_display_elo',777,?,?)").bind(b.rating===null?'Owner Elo reset':'Owner Elo set to '+b.rating,now)]);
   return json({ok:true,account:await accountProfile(db,account)});
  }
  if(b.action==='account_owner_customize'){
   if(!validFlair(b))return error('Choose a valid appearance preset.');
   await db.batch([db.prepare("UPDATE ca_player_ids SET color=?,piece=?,effect=? WHERE account_id=? AND player_id=777 AND role='owner'").bind(b.color,b.piece,b.effect,account.id),styleAudit(db,now)]);
   return json({ok:true,account:await accountProfile(db,account)});
  }
  return ownerTools(db,b,account,unlock,now);
 }
 if(b.action==='account_password_params'){
  if(!passwords)return error('Password sign-in is not enabled yet.',503);
  const username=typeof b.username==='string'?b.username.trim():'';
  if(!validUsername(username))return error('Invalid username or password.',401);
  if(!await authAllowed(db,pepper,request,'params',username))return error('Too many attempts. Try again later.',429);
  return json({ok:true,...await passwordParams(db,pepper,username)});
 }
 if(b.action==='account_password_login'){
  if(!passwords)return error('Password sign-in is temporarily unavailable. Try again later.',503);
  const username=typeof b.username==='string'?b.username.trim():'';
  if(!validUsername(username)||!validProof(b.proof,b.salt))return error('Invalid username or password.',401);
  if(!await authAllowed(db,pepper,request,'login',username))return error('Too many attempts. Try again in a few minutes.',429);
  const account=await verifyPassword(db,pepper,username,b.proof,b.salt);
  if(!account)return error('Invalid username or password.',401);
  const token=await newSession(db,account,request,now,b.salt);
  if(!token)return error('Credentials changed. Sign in again.',401);
  return json({ok:true,passwordEnabled:true,account:await accountProfile(db,account)},200,cookieValue(token));
 }
 if(b.action==='account_password_set'){
  if(!passwords)return error('Password sign-in is temporarily unavailable.',503);
  const account=await signedInAccount(db,request);
  if(!account)return error('Sign in first.',401);
  if(!validProof(b.proof,b.salt)||!validProof(b.currentProof,b.currentSalt)||b.salt===b.currentSalt)return error('Enter your current password and a new password.',400);
  if(!await authAllowed(db,pepper,request,'login',account.username))return error('Too many attempts. Try again later.',429);
  const verified=await verifyPassword(db,pepper,account.username,b.currentProof,b.currentSalt);
  if(verified?.id!==account.id)return error('Incorrect current password.',401);
  const v=await prepareVerifier(pepper,account.id,b.proof,b.salt,now);
  const change=db.prepare('UPDATE ca_passwords SET client_salt=?,server_salt=?,verifier=?,scheme=?,changed_at=? WHERE account_id=? AND client_salt=?')
   .bind(v.clientSalt,v.serverSalt,v.verifier,v.scheme,v.now,account.id,b.currentSalt);
  return rotatePassword(db,account,v,change,now);
 }
 if(b.action==='account_migrate'){
  if(!passwords)return error('Password sign-in is temporarily unavailable.',503);
  const username=typeof b.username==='string'?b.username.trim():'';
  const key=typeof b.key==='string'?b.key.toLowerCase().replace(/[\s-]/g,''):'';
  if(!validUsername(username)||!validKey(key)||!validProof(b.proof,b.salt))return error('Enter your legacy username, key and new password.',400);
  if(!await authAllowed(db,pepper,request,'login',username))return error('Too many attempts. Try again later.',429);
  const keyHash=await digest(key);
  const account=await db.prepare('SELECT a.id,a.username,a.created_at FROM ca_accounts a WHERE a.username=? COLLATE NOCASE AND a.key_hash=? AND NOT EXISTS(SELECT 1 FROM ca_passwords p WHERE p.account_id=a.id)').bind(username,keyHash).first();
  if(!account)return error('Invalid legacy account or key, or the account already has a password.',401);
  const signedIn=await signedInAccount(db,request);
  if(signedIn&&signedIn.id!==account.id)return error('Sign out before upgrading another account.',409);
  const v=await prepareVerifier(pepper,account.id,b.proof,b.salt,now);
  // Conditional insert prevents a legacy key from ever replacing an existing
  // password, even when two conversion requests race.
  const change=db.prepare('INSERT INTO ca_passwords(account_id,client_salt,server_salt,verifier,scheme,changed_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM ca_accounts WHERE id=? AND key_hash=?) ON CONFLICT(account_id) DO NOTHING')
   .bind(v.accountId,v.clientSalt,v.serverSalt,v.verifier,v.scheme,v.now,account.id,keyHash);
  return rotatePassword(db,account,v,change,now);
 }
 if(b.action==='account_create'){
  if(await signedInAccount(db,request))return error('Sign out before creating another account.',409);
  const username=typeof b.username==='string'?b.username.trim():'';
  if(!/^[A-Za-z0-9_]{3,20}$/.test(username))return error('Use 3–20 letters, numbers or underscores for your username.');
  if(!passwords)return error('Account registration is temporarily unavailable.',503);
  if(!validProof(b.proof,b.salt))return error('A password is required.',400);
  if(!await authAllowed(db,pepper,request,'signup',username))return error('Too many new accounts. Try again later.',429);
  if(username.toLowerCase()==='bloomxd')return error('That username is reserved.',409);
  const occupied=await db.prepare('SELECT id FROM ca_accounts WHERE username=? COLLATE NOCASE').bind(username).first();
  if(occupied)return error('That username is already taken.',409);
  const id=randomHex(16),token=randomHex();
  // Keep the old NOT NULL column compatible without issuing any secret key.
  const keyHash='disabled:'+id,tokenHash=await digest(token);
  const verifier=await prepareVerifier(pepper,id,b.proof,b.salt,now);
  try{
   await db.batch([
    db.prepare('INSERT INTO ca_accounts(id,username,key_hash,created_at) VALUES(?,?,?,?)').bind(id,username,keyHash,now),
    saveVerifier(db,verifier),
    ...RATING_CATEGORIES.map(c=>db.prepare('INSERT INTO ca_ratings(account_id,category,rating) VALUES(?,?,?)').bind(id,c,START_RATING)),
    db.prepare('INSERT INTO ca_sessions(token_hash,account_id,expires_at) VALUES(?,?,?)').bind(tokenHash,id,now+SESSION_MS)
   ]);
  }catch(e){
   if(await db.prepare('SELECT id FROM ca_accounts WHERE username=? COLLATE NOCASE').bind(username).first())return error('That username is already taken.',409);
   throw e;
  }
  return json({ok:true,passwordEnabled:true,account:await accountProfile(db,{id,username,created_at:now})},201,cookieValue(token));
 }
 // Reject old clients as well: legacy keys can only perform a one-time
 // password conversion, never sign in or reset a password-enabled account.
 if(b.action==='account_login')return error('Key sign-in has been retired. Sign in with your username and password, or upgrade an old key-only account.',410);
 if(b.action==='account_logout'){
  const token=sessionToken(request);
  if(token)await db.prepare('DELETE FROM ca_sessions WHERE token_hash=?').bind(await digest(token)).run();
  return json({ok:true,passwordEnabled:passwords,account:null},200,cookieValue('',0));
 }
 return error('Unknown account action.',404);
}
export function ratingCategory(control){
 return ({'1+0':'bullet','3+2':'blitz','5+0':'blitz','5+3':'blitz','10+0':'rapid','15+10':'rapid','30+0':'classical'})[control]||null;
}
export function eloChanges(white,black,outcome){
 const score=({'1-0':1,'0-1':0,'1/2-1/2':0.5})[outcome];
 if(score===undefined||![white,black].every(x=>Number.isInteger(x)&&x>=100))throw Error('Invalid ranked result');
 const expected=1/(1+10**((black-white)/400));
 const delta=Math.round(RATING_K*(score-expected));
 return {white:Math.max(100-white,delta),black:Math.max(100-black,-delta)||0};
}
/* Called only by trusted server match-finalization code, never by account API.
   Optimistic snapshots + an atomic D1 batch make repeated/cross-game settlement safe. */
export async function recordRankedResult(db,{gameId,control,whiteId,blackId,outcome}){
 await accountSchema(db);
 const category=ratingCategory(control);
 if(!category||whiteId===blackId||typeof gameId!=='string'||!gameId||!['1-0','0-1','1/2-1/2'].includes(outcome))throw Error('Invalid ranked game');
 for(let attempt=0;attempt<5;attempt++){
  const existing=await db.prepare('SELECT * FROM ca_rating_events WHERE game_id=?').bind(gameId).first();
  if(existing){
   if(existing.category!==category||existing.white_id!==whiteId||existing.black_id!==blackId||existing.outcome!==outcome)throw Error('Conflicting ranked result');
   if(existing.applied)return existing;
  }
  const [white,black]=await Promise.all([whiteId,blackId].map(id=>db.prepare('SELECT rating,games FROM ca_ratings WHERE account_id=? AND category=?').bind(id,category).first()));
  if(!white||!black)throw Error('Ranked player not found');
  const change=eloChanges(white.rating,black.rating,outcome);
  const guard='EXISTS(SELECT 1 FROM ca_rating_events WHERE game_id=? AND applied=0 AND white_id=? AND black_id=? AND outcome=?)';
  function update(id,delta,win,draw,loss){
   return db.prepare('UPDATE ca_ratings SET rating=rating+?,games=games+1,wins=wins+?,draws=draws+?,losses=losses+? WHERE account_id=? AND category=? AND '+guard)
    .bind(delta,+win,+draw,+loss,id,category,gameId,whiteId,blackId,outcome);
  }
  const draw=outcome==='1/2-1/2';
  await db.batch([
   db.prepare(`INSERT OR IGNORE INTO ca_rating_events(game_id,category,white_id,black_id,outcome,white_before,black_before,white_delta,black_delta,created_at)
    SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM ca_ratings WHERE account_id=? AND category=? AND rating=? AND games=?)
    AND EXISTS(SELECT 1 FROM ca_ratings WHERE account_id=? AND category=? AND rating=? AND games=?)`)
    .bind(gameId,category,whiteId,blackId,outcome,white.rating,black.rating,change.white,change.black,Date.now(),whiteId,category,white.rating,white.games,blackId,category,black.rating,black.games),
   update(whiteId,change.white,outcome==='1-0',draw,outcome==='0-1'),
   update(blackId,change.black,outcome==='0-1',draw,outcome==='1-0'),
   db.prepare('UPDATE ca_rating_events SET applied=1 WHERE game_id=? AND applied=0 AND white_id=? AND black_id=? AND outcome=?').bind(gameId,whiteId,blackId,outcome)
  ]);
  const event=await db.prepare('SELECT * FROM ca_rating_events WHERE game_id=?').bind(gameId).first();
  if(event?.applied&&event.category===category&&event.white_id===whiteId&&event.black_id===blackId&&event.outcome===outcome)return event;
 }
 throw Error('Could not settle ranked game');
}
