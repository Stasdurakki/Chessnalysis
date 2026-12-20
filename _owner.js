/* Owner tools. All mutating and directory actions are dispatched only after
   server-verified owner identity and password step-up in _accounts.js. */
import {publicIdentity,PUBLIC_COLUMNS} from './_identity.js';
const SCHEMA=[
 `CREATE TABLE IF NOT EXISTS ca_ranked_suspensions(
 account_id TEXT PRIMARY KEY REFERENCES ca_accounts(id) ON DELETE CASCADE,
 until_at INTEGER NOT NULL CHECK(until_at>=0),reason TEXT NOT NULL CHECK(reason IN ('fair_play','conduct','other')),
 changed_at INTEGER NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS ca_site_control(
 id INTEGER PRIMARY KEY CHECK(id=1),ranked_open INTEGER NOT NULL DEFAULT 1 CHECK(ranked_open IN (0,1)),
 announcement TEXT NOT NULL DEFAULT '',tone TEXT NOT NULL DEFAULT 'info' CHECK(tone IN ('info','success','warning')),
 announcement_until INTEGER NOT NULL DEFAULT 0,changed_at INTEGER NOT NULL DEFAULT 0)`,
 'INSERT OR IGNORE INTO ca_site_control(id) VALUES(1)',
 `CREATE TABLE IF NOT EXISTS ca_owner_audit(
 id INTEGER PRIMARY KEY AUTOINCREMENT,action TEXT NOT NULL,target_id INTEGER,detail TEXT NOT NULL DEFAULT '',created_at INTEGER NOT NULL)`
];
let ready=null;
export async function ownerSchema(db){if(!ready)ready=db.batch(SCHEMA.map(s=>db.prepare(s))).catch(e=>{ready=null;throw e;});await ready;}
export async function publicSiteStatus(db,now=Date.now()){
 const row=await db.prepare('SELECT ranked_open,announcement,tone,announcement_until FROM ca_site_control WHERE id=1').first();
 return {rankedOpen:row?.ranked_open===1,announcement:row?.announcement&&(!row.announcement_until||row.announcement_until>now)?{message:row.announcement,tone:row.tone,until:row.announcement_until}:null};
}
export async function accountSuspension(db,id,now=Date.now()){
 if(!id)return null;
 const r=await db.prepare('SELECT reason,until_at FROM ca_ranked_suspensions WHERE account_id=? AND (until_at=0 OR until_at>?)').bind(id,now).first();
 return r?{reason:r.reason,until:r.until_at}:null;
}
export async function rankRestriction(db,id,now){
 const row=await db.prepare(`SELECT ranked_open,EXISTS(SELECT 1 FROM ca_ranked_suspensions WHERE account_id=? AND (until_at=0 OR until_at>?)) AS suspended FROM ca_site_control WHERE id=1`).bind(id,now).first();
 return row?.suspended?'Ranked matchmaking is suspended for this account. Private games, analysis and training remain available.':!row?.ranked_open?'Ranked matchmaking is temporarily paused. Private games are still available.':null;
}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const error=(message,status=400)=>json({ok:false,error:message},status);
const validId=id=>Number.isSafeInteger(id)&&id>0;
const periods={hour:3600000,day:86400000,week:604800000,permanent:0};
const active=(row,now)=>row?.until_at!=null&&(row.until_at===0||row.until_at>now);
const audit=(db,action,target,detail,now)=>db.prepare('INSERT INTO ca_owner_audit(action,target_id,detail,created_at) VALUES(?,?,?,?)').bind(action,target,detail,now);
export const styleAudit=(db,now)=>audit(db,'appearance',777,'Owner appearance updated',now);
const gameSelect=`SELECT e.category,e.outcome,e.created_at,e.white_before,e.black_before,e.white_delta,e.black_delta,
 wa.username AS white_name,ba.username AS black_name,wp.player_id AS white_number,bp.player_id AS black_number,
 wp.role AS white_role,bp.role AS black_role,wp.color AS white_color,bp.color AS black_color,wp.piece AS white_piece,bp.piece AS black_piece,wp.effect AS white_effect,bp.effect AS black_effect
 FROM ca_rating_events e
 LEFT JOIN ca_accounts wa ON wa.id=e.white_id LEFT JOIN ca_accounts ba ON ba.id=e.black_id
 LEFT JOIN ca_player_ids wp ON wp.account_id=e.white_id LEFT JOIN ca_player_ids bp ON bp.account_id=e.black_id`;
const gamePlayer=(r,side)=>({...publicIdentity({username:r[side+'_name'],player_id:r[side+'_number'],role:r[side+'_role'],color:r[side+'_color'],piece:r[side+'_piece'],effect:r[side+'_effect']})||{username:'Deleted player',playerId:null},rating:r[side+'_before'],delta:r[side+'_delta']});
const gameRows=rows=>rows.map(r=>({category:r.category,outcome:r.outcome,createdAt:r.created_at,white:gamePlayer(r,'white'),black:gamePlayer(r,'black')}));
export async function ownerTools(db,b,account,unlock,now){
 // Defense in depth. A public ID is not sufficient to authorize requests.
 const guard=await db.prepare("SELECT 1 FROM ca_player_ids WHERE account_id=? AND role='owner' AND player_id=777").bind(account.id).first();
 if(!guard)return error('Owner access required.',403);
 if(b.action==='account_owner_dashboard'){
  const search=typeof b.search==='string'?b.search.trim().slice(0,20):'';
  const cursor=validId(b.cursor)?b.cursor:0,filter=['all','suspended','active'].includes(b.filter)?b.filter:'all';
  const predicate=filter==='suspended'?' AND s.account_id IS NOT NULL':filter==='active'?' AND s.account_id IS NULL':'';
  const results=await db.batch([
   db.prepare(`SELECT (SELECT count(*) FROM ca_accounts) AS accounts,(SELECT count(*) FROM ca_passwords) AS passwordAccounts,
    (SELECT count(*) FROM ca_rating_events WHERE applied=1) AS ratedGames,(SELECT count(*) FROM chessalytic_rooms WHERE status='active' AND expires_at>?) AS activeGames,
    (SELECT count(*) FROM ca_accounts WHERE created_at>?) AS newAccounts,(SELECT count(*) FROM ca_rating_events WHERE applied=1 AND created_at>?) AS recentGames,
    (SELECT count(*) FROM ca_queue WHERE touched_at>?) AS queued,(SELECT count(*) FROM ca_ranked_suspensions WHERE until_at=0 OR until_at>?) AS suspended`).bind(now,now-86400000,now-86400000,now-24000,now),
   db.prepare("SELECT "+PUBLIC_COLUMNS+",s.until_at,s.reason,COALESCE((SELECT SUM(games) FROM ca_ratings r WHERE r.account_id=a.id),0) AS games,COALESCE((SELECT rating FROM ca_ratings r WHERE r.account_id=a.id AND category='rapid'),1000) AS rapid FROM ca_player_ids p JOIN ca_accounts a ON a.id=p.account_id LEFT JOIN ca_ranked_suspensions s ON s.account_id=a.id AND (s.until_at=0 OR s.until_at>?) WHERE p.player_id>? AND (?='' OR instr(lower(a.username),lower(?))>0 OR CAST(p.player_id AS TEXT)=?)"+predicate+" ORDER BY p.player_id LIMIT 26").bind(now,cursor,search,search,search),
   db.prepare(gameSelect+' WHERE e.applied=1 ORDER BY e.created_at DESC LIMIT 20'),
   db.prepare('SELECT action,target_id,detail,created_at FROM ca_owner_audit ORDER BY id DESC LIMIT 30'),
   db.prepare('SELECT ranked_open,announcement,tone,announcement_until FROM ca_site_control WHERE id=1')
  ]);
  const rows=results[1].results,players=rows.slice(0,25).map(r=>({...publicIdentity(r),games:r.games,rapid:r.rapid,suspended:active(r,now),suspensionUntil:r.until_at??null,reason:r.reason??null}));
  const site=results[4].results[0],status={rankedOpen:site.ranked_open===1,announcement:site.announcement&&(!site.announcement_until||site.announcement_until>now)?{message:site.announcement,tone:site.tone,until:site.announcement_until}:null};
  return json({ok:true,unlockUntil:unlock.expires_at,stats:results[0].results[0],players,nextCursor:rows.length>25?players.at(-1).playerId:null,games:gameRows(results[2].results),audit:results[3].results,site:status});
 }
 if(b.action==='account_owner_player'){
  if(!validId(b.playerId))return error('Invalid player ID.');
  const row=await db.prepare('SELECT a.id,a.created_at,'+PUBLIC_COLUMNS+',s.until_at,s.reason FROM ca_accounts a JOIN ca_player_ids p ON p.account_id=a.id LEFT JOIN ca_ranked_suspensions s ON s.account_id=a.id AND (s.until_at=0 OR s.until_at>?) WHERE p.player_id=?').bind(now,b.playerId).first();
  if(!row)return error('Player not found.',404);
  const [ratings,games]=await db.batch([db.prepare('SELECT category,rating,games,wins,draws,losses FROM ca_ratings WHERE account_id=? ORDER BY category').bind(row.id),db.prepare(gameSelect+' WHERE e.applied=1 AND (e.white_id=? OR e.black_id=?) ORDER BY e.created_at DESC LIMIT 12').bind(row.id,row.id)]);
  return json({ok:true,player:{...publicIdentity(row),createdAt:row.created_at,suspended:active(row,now),suspensionUntil:row.until_at??null,reason:row.reason??null,ratings:ratings.results,games:gameRows(games.results)}});
 }
 if(b.action==='account_owner_moderate'){
  if(!validId(b.playerId)||b.playerId===777)return error('The owner cannot be suspended.');
  const target=await db.prepare("SELECT account_id FROM ca_player_ids WHERE player_id=? AND role='player' AND account_id IS NOT NULL").bind(b.playerId).first();
  if(!target)return error('Player not found.',404);
  if(b.mode==='restore'){
   await db.batch([db.prepare('DELETE FROM ca_ranked_suspensions WHERE account_id=?').bind(target.account_id),audit(db,'restore_ranked',b.playerId,'Ranked access restored',now)]);
  }else if(b.mode==='suspend'){
   if(!Object.hasOwn(periods,b.period)||!['fair_play','conduct','other'].includes(b.reason))return error('Choose a valid duration and reason.');
   const until=periods[b.period]?now+periods[b.period]:0;
   await db.batch([
    db.prepare('INSERT INTO ca_ranked_suspensions(account_id,until_at,reason,changed_at) VALUES(?,?,?,?) ON CONFLICT(account_id) DO UPDATE SET until_at=excluded.until_at,reason=excluded.reason,changed_at=excluded.changed_at').bind(target.account_id,until,b.reason,now),
    db.prepare('DELETE FROM ca_queue WHERE account_id=?').bind(target.account_id),
    audit(db,'suspend_ranked',b.playerId,b.reason+' · '+b.period,now)
   ]);
  }else return error('Unknown moderation action.');
  return json({ok:true});
 }
 if(b.action==='account_owner_ranked'){
  if(typeof b.open!=='boolean')return error('Choose whether ranked play is open.');
  await db.batch([
   db.prepare('UPDATE ca_site_control SET ranked_open=?,changed_at=? WHERE id=1').bind(+b.open,now),
   ...(!b.open?[db.prepare('DELETE FROM ca_queue')]:[]),
   audit(db,b.open?'resume_ranked':'pause_ranked',null,b.open?'Ranked matchmaking reopened':'New ranked matchmaking paused',now)
  ]);
  return json({ok:true,site:await publicSiteStatus(db,now)});
 }
 if(b.action==='account_owner_announcement'){
  const message=typeof b.message==='string'?b.message.trim().replace(/\s+/g,' '):'';
  if(message.length>240||/[\u0000-\u001f\u007f]/.test(message))return error('Use a plain-text announcement of up to 240 characters.');
  if(message&&(!['info','success','warning'].includes(b.tone)||!Object.hasOwn(periods,b.period)))return error('Choose an announcement style and duration.');
  const until=message&&periods[b.period]?now+periods[b.period]:0;
  await db.batch([db.prepare('UPDATE ca_site_control SET announcement=?,tone=?,announcement_until=?,changed_at=? WHERE id=1').bind(message,message?b.tone:'info',until,now),audit(db,message?'publish_announcement':'clear_announcement',null,message?'Announcement published':'Announcement cleared',now)]);
  return json({ok:true,site:await publicSiteStatus(db,now)});
 }
 return error('Unknown owner action.',404);
}
