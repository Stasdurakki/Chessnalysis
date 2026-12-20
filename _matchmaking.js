import {rankRestriction} from './_owner.js';
import {rankedIdentities} from './_identity.js';
/* Ranked matchmaking. Only authenticated accounts can join a ranked queue. */
import {accountSchema,signedInAccount,accountProfile,ratingCategory,recordRankedResult,randomHex} from './_accounts.js';
const ALPHABET='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',LEASE=24000;
const SCHEMA=[
 `CREATE TABLE IF NOT EXISTS ca_queue (
 account_id TEXT PRIMARY KEY, control TEXT NOT NULL, queued_at INTEGER NOT NULL, touched_at INTEGER NOT NULL)`,
 `CREATE INDEX IF NOT EXISTS ca_queue_control ON ca_queue(control,touched_at)`,
 `CREATE TABLE IF NOT EXISTS ca_ranked_matches (
 code TEXT PRIMARY KEY, control TEXT NOT NULL, category TEXT NOT NULL,
 white_id TEXT NOT NULL, black_id TEXT NOT NULL, white_rating INTEGER NOT NULL,
 black_rating INTEGER NOT NULL, created_at INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS ca_ranked_locks (account_id TEXT PRIMARY KEY, code TEXT NOT NULL)`,
 `CREATE INDEX IF NOT EXISTS ca_ranked_locks_code ON ca_ranked_locks(code)`
];
let schemaPromise=null;
async function schema(db){await accountSchema(db);if(!schemaPromise)schemaPromise=db.batch(SCHEMA.map(s=>db.prepare(s))).catch(e=>{schemaPromise=null;throw e;});await schemaPromise;}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const error=(message,status=400)=>json({ok:false,error:message},status);
const idHash=id=>'acct:'+id;
const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>ALPHABET[x&31]).join('');
const getMatch=(db,c)=>db.prepare('SELECT * FROM ca_ranked_matches WHERE code=?').bind(c).first();
const getLock=(db,id)=>db.prepare('SELECT code FROM ca_ranked_locks WHERE account_id=?').bind(id).first();
const getQueue=(db,id)=>db.prepare('SELECT * FROM ca_queue WHERE account_id=?').bind(id).first();
const members=(r,id)=>r&&(r.white_id===id||r.black_id===id);
const maxDiff=(wait)=>Math.min(100000,180+Math.floor(Math.max(0,wait)/10000)*100+(wait>=90000?100000:0));

async function finalize(db,match,room){
 if(!match||room.status!=='ended')return null;
 const result=await recordRankedResult(db,{gameId:'ranked:'+match.code,control:match.control,whiteId:match.white_id,blackId:match.black_id,outcome:room.outcome});
 await db.prepare('DELETE FROM ca_ranked_locks WHERE code=?').bind(match.code).run();
 return result;
}
async function decorate(db,roomView,match,id,roomRow){
 const white=match.white_id===id;
 const result=roomRow.status==='ended'?await finalize(db,match,roomRow):null;
 return {...roomView,players:await rankedIdentities(db,match),ranked:true,category:match.category,myRating:white?match.white_rating:match.black_rating,opponentRating:white?match.black_rating:match.white_rating,
  ratingDelta:result?(white?result.white_delta:result.black_delta):null,
  newRating:result?(white?result.white_before+result.white_delta:result.black_before+result.black_delta):null};
}
async function resume(db,account,core){
 const lock=await getLock(db,account.id);if(!lock)return null;
 const m=await getMatch(db,lock.code);let r=await core.readRoom(db,lock.code);
 if(!members(m,account.id)||!r){await db.prepare('DELETE FROM ca_ranked_locks WHERE account_id=? AND code=?').bind(account.id,lock.code).run();return null;}
 if(r.status==='active')r=await core.settleClock(db,r,Date.now());
 if(!r)return null;
 return decorate(db,core.view(r,idHash(account.id)),m,account.id,r);
}
async function pair(db,account,queue){
 const now=Date.now(),cat=ratingCategory(queue.control);
 if(!cat)return;
 const own=await db.prepare('SELECT rating FROM ca_ratings WHERE account_id=? AND category=?').bind(account.id,cat).first();
 if(!own)return;
 const candidate=await db.prepare(`SELECT q.account_id,q.queued_at,r.rating FROM ca_queue q JOIN ca_ratings r ON r.account_id=q.account_id AND r.category=?
  WHERE q.account_id<>? AND q.control=? AND q.touched_at>? AND NOT EXISTS(SELECT 1 FROM ca_ranked_locks l WHERE l.account_id=q.account_id)
  AND NOT EXISTS(SELECT 1 FROM ca_ranked_suspensions s WHERE s.account_id=q.account_id AND (s.until_at=0 OR s.until_at>?))
  AND ABS(r.rating-?)<=? ORDER BY ABS(r.rating-?),q.queued_at LIMIT 1`)
  .bind(cat,account.id,queue.control,now-LEASE,now,own.rating,maxDiff(now-queue.queued_at),own.rating).first();
 if(!candidate)return;
 // Both queue rows, current ratings, and both active-game locks are checked again inside one transaction.
 const currentCode=code(),whiteFirst=!!(crypto.getRandomValues(new Uint8Array(1))[0]&1);
 const white=whiteFirst?account.id:candidate.account_id,black=whiteFirst?candidate.account_id:account.id;
 const [minutes,increment]=queue.control.split('+').map(Number);
 const continuation=`SELECT ?,?, ?, a.account_id,b.account_id,ra.rating,rb.rating,?
  FROM ca_queue a JOIN ca_queue b ON b.account_id=? JOIN ca_ratings ra ON ra.account_id=a.account_id AND ra.category=?
  JOIN ca_ratings rb ON rb.account_id=b.account_id AND rb.category=?
  WHERE a.account_id=? AND a.account_id<>b.account_id AND a.control=? AND b.control=?
  AND a.touched_at>? AND b.touched_at>? AND ABS(ra.rating-rb.rating)<=?
  AND NOT EXISTS(SELECT 1 FROM ca_ranked_locks l WHERE l.account_id IN (a.account_id,b.account_id))
  AND EXISTS(SELECT 1 FROM ca_site_control WHERE id=1 AND ranked_open=1)
  AND NOT EXISTS(SELECT 1 FROM ca_ranked_suspensions s WHERE s.account_id IN (a.account_id,b.account_id) AND (s.until_at=0 OR s.until_at>?))`;
 await db.batch([
  db.prepare('INSERT INTO ca_ranked_matches(code,control,category,white_id,black_id,white_rating,black_rating,created_at) '+continuation)
   .bind(currentCode,queue.control,cat,now,black,cat,cat,white,queue.control,queue.control,now-LEASE,now-LEASE,maxDiff(now-queue.queued_at),now),
  db.prepare(`INSERT INTO chessalytic_rooms(code,host_hash,guest_hash,host_side,control,status,white_ms,black_ms,increment_ms,turn_since,created_at,expires_at)
   SELECT code,'acct:'||white_id,'acct:'||black_id,'w',control,'active',?,?,?,?,?,? FROM ca_ranked_matches WHERE code=?`)
   .bind(minutes*60000,minutes*60000,increment*1000,now,now,now+2*86400000,currentCode),
  db.prepare('INSERT INTO ca_ranked_locks(account_id,code) SELECT white_id,code FROM ca_ranked_matches WHERE code=? UNION ALL SELECT black_id,code FROM ca_ranked_matches WHERE code=?').bind(currentCode,currentCode),
  db.prepare('DELETE FROM ca_queue WHERE account_id IN (SELECT white_id FROM ca_ranked_matches WHERE code=? UNION ALL SELECT black_id FROM ca_ranked_matches WHERE code=?)').bind(currentCode,currentCode)
 ]);
}
export async function settleAccountRanked(db,request,core){
 await schema(db);const account=await signedInAccount(db,request);if(account)await resume(db,account,core);
}
export async function matchAction(db,request,b,core){
 await schema(db);
 const account=await signedInAccount(db,request);
 if(!account)return error('Sign in to play ranked games.',401);
 const now=Date.now();
 if(b.action==='rank_resume'||b.action==='rank_join'||b.action==='rank_poll'||b.action==='rank_cancel'){
  const room=await resume(db,account,core);
  if(room)return json({ok:true,room,queue:null});
  if(b.action==='rank_resume'){
   const restriction=await rankRestriction(db,account.id,now);
   const queue=await getQueue(db,account.id);
   return json({ok:true,account:await accountProfile(db,account),restriction,queue:!restriction&&queue&&queue.touched_at>now-LEASE?{control:queue.control,startedAt:queue.queued_at}:null});
  }
  if(b.action==='rank_cancel'){
   await db.prepare('DELETE FROM ca_queue WHERE account_id=?').bind(account.id).run();
   const matched=await resume(db,account,core);
   return json({ok:true,room:matched,queue:null});
  }
  const restriction=await rankRestriction(db,account.id,now);
  if(restriction){await db.prepare('DELETE FROM ca_queue WHERE account_id=?').bind(account.id).run();return json({ok:false,error:restriction,restriction},403);}
  if(b.action==='rank_join'){
   if(!ratingCategory(b.control))return error('Choose a rated time control.');
   // Bound stale-queue cleanup and prevent entering while an active match exists.
   await db.batch([
    db.prepare('DELETE FROM ca_queue WHERE account_id IN (SELECT account_id FROM ca_queue WHERE touched_at<=? LIMIT 40)').bind(now-LEASE),
    db.prepare("DELETE FROM chessalytic_rooms WHERE code IN (SELECT r.code FROM chessalytic_rooms r JOIN ca_ranked_matches m ON m.code=r.code WHERE r.status='ended' AND r.expires_at<=? AND NOT EXISTS(SELECT 1 FROM ca_ranked_locks l WHERE l.code=r.code) LIMIT 20)").bind(now),
    db.prepare('DELETE FROM ca_ranked_matches WHERE code IN (SELECT m.code FROM ca_ranked_matches m WHERE NOT EXISTS(SELECT 1 FROM chessalytic_rooms r WHERE r.code=m.code) AND NOT EXISTS(SELECT 1 FROM ca_ranked_locks l WHERE l.code=m.code) LIMIT 20)'),
    db.prepare(`INSERT INTO ca_queue(account_id,control,queued_at,touched_at) SELECT ?,?,?,?
     WHERE NOT EXISTS(SELECT 1 FROM ca_ranked_locks WHERE account_id=?)
     AND EXISTS(SELECT 1 FROM ca_site_control WHERE id=1 AND ranked_open=1)
     AND NOT EXISTS(SELECT 1 FROM ca_ranked_suspensions WHERE account_id=? AND (until_at=0 OR until_at>?))
     ON CONFLICT(account_id) DO UPDATE SET control=excluded.control,
     queued_at=CASE WHEN ca_queue.control=excluded.control AND ca_queue.touched_at>? THEN ca_queue.queued_at ELSE excluded.queued_at END,touched_at=excluded.touched_at`).bind(account.id,b.control,now,now,account.id,account.id,now,now-LEASE)
   ]);
  }else{
   await db.prepare('UPDATE ca_queue SET touched_at=? WHERE account_id=? AND touched_at>? AND touched_at<=?').bind(now,account.id,now-LEASE,now-8000).run();
  }
  const queue=await getQueue(db,account.id);
  if(queue&&queue.touched_at>now-LEASE)await pair(db,account,queue);
  const matched=await resume(db,account,core);
  const waiting=matched?null:await getQueue(db,account.id);
  return json({ok:true,room:matched,queue:waiting&&waiting.touched_at>now-LEASE?{control:waiting.control,startedAt:waiting.queued_at}:null});
 }
 if(!['state','move','resign','offer_draw','accept_draw','decline_draw'].includes(b.action))return error('Unknown ranked action.');
 const match=await getMatch(db,String(b.code||'').toUpperCase());
 if(!members(match,account.id))return error('This ranked match belongs to different players.',403);
 let room=await core.readRoom(db,match.code);
 if(!room)return error('Match no longer available.',410);
 if(room.status==='active')room=await core.settleClock(db,room,now);
 // An old, completed match remains readable while retained, even after its locks are released.
 if(room.status==='ended'){
  const view=await decorate(db,core.view(room,idHash(account.id)),match,account.id,room);
  return json({ok:true,room:view});
 }
 const response=await core.queryRoom(db,{...b,code:match.code},idHash(account.id));
 const result=await response.json();
 if(result.room){
  const row=await core.readRoom(db,match.code);
  if(row)result.room=await decorate(db,core.view(row,idHash(account.id)),match,account.id,row);
 }
 return json(result,response.status);
}
