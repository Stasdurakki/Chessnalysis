/* Permanent public player numbers and server-owned cosmetic identity.
   777 is reserved for an explicitly assigned owner. Deleted IDs are tombstoned. */
export const IDENTITY_TABLE=`CREATE TABLE IF NOT EXISTS ca_player_ids (
 player_id INTEGER PRIMARY KEY CHECK(player_id>0),
 account_id TEXT UNIQUE REFERENCES ca_accounts(id) ON DELETE SET NULL,
 role TEXT NOT NULL DEFAULT 'player' CHECK(role IN ('player','owner')),
 color TEXT NOT NULL DEFAULT 'lavender' CHECK(color IN ('lavender','gold','blue','rose','emerald','silver')),
 piece TEXT NOT NULL DEFAULT 'knight' CHECK(piece IN ('knight','king','queen','rook','bishop')),
 effect TEXT NOT NULL DEFAULT 'gradient' CHECK(effect IN ('solid','gradient','glow')),
 CHECK((role='owner' AND player_id=777) OR (role='player' AND player_id<>777))
)`;
export const IDENTITY_TRIGGER=`CREATE TRIGGER IF NOT EXISTS ca_player_number AFTER INSERT ON ca_accounts
 BEGIN
  INSERT INTO ca_player_ids(player_id,account_id)
  SELECT CASE WHEN COALESCE(MAX(player_id),0)=776 THEN 778 ELSE COALESCE(MAX(player_id),0)+1 END,NEW.id
  FROM ca_player_ids WHERE player_id<>777;
 END`;
export const IDENTITY_BACKFILL=`INSERT INTO ca_player_ids(player_id,account_id)
 WITH base AS (SELECT COALESCE(MAX(player_id),0) AS n FROM ca_player_ids WHERE player_id<>777),
 missing AS (SELECT a.id,ROW_NUMBER() OVER(ORDER BY a.created_at,a.id) AS seq
 FROM ca_accounts a WHERE NOT EXISTS(SELECT 1 FROM ca_player_ids p WHERE p.account_id=a.id))
 SELECT n+seq+CASE WHEN n<777 AND n+seq>=777 THEN 1 ELSE 0 END,id FROM missing CROSS JOIN base`;
export const OWNER_UNLOCK_TABLE=`CREATE TABLE IF NOT EXISTS ca_owner_unlocks (
 token_hash TEXT PRIMARY KEY REFERENCES ca_sessions(token_hash) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
)`;
export const ROOM_ID_TABLE=`CREATE TABLE IF NOT EXISTS ca_room_identities (
 code TEXT NOT NULL REFERENCES chessalytic_rooms(code) ON DELETE CASCADE,
 side TEXT NOT NULL CHECK(side IN ('w','b')),
 account_id TEXT REFERENCES ca_accounts(id) ON DELETE SET NULL,
 PRIMARY KEY(code,side)
)`;
export const OWNER_ELO_TABLE=`CREATE TABLE IF NOT EXISTS ca_owner_display_elo(
 account_id TEXT PRIMARY KEY REFERENCES ca_accounts(id) ON DELETE CASCADE,
 rating INTEGER NOT NULL CHECK(rating BETWEEN 100 AND 9999)
)`;
let ready=null;
export async function identitySchema(db){
 if(!ready)ready=db.batch([IDENTITY_TABLE,IDENTITY_TRIGGER,IDENTITY_BACKFILL,OWNER_UNLOCK_TABLE,OWNER_ELO_TABLE].map(s=>db.prepare(s))).catch(e=>{ready=null;throw e;});
 await ready;
}
export const PUBLIC_COLUMNS='a.username,p.player_id,p.role,p.color,p.piece,p.effect';
export function publicIdentity(row){
 if(!row?.username||!Number.isInteger(row.player_id))return null;
 const owner=row.role==='owner'&&row.player_id===777;
 return {username:row.username,playerId:row.player_id,role:owner?'owner':'player',...(owner?{flair:{color:row.color,piece:row.piece,effect:row.effect},...(Number.isInteger(row.owner_display_elo)?{ownerDisplayElo:row.owner_display_elo}:{})}:{})};
}
export async function playerIdentity(db,id){
 const row=await db.prepare('SELECT '+PUBLIC_COLUMNS+',e.rating AS owner_display_elo FROM ca_accounts a JOIN ca_player_ids p ON p.account_id=a.id LEFT JOIN ca_owner_display_elo e ON e.account_id=a.id WHERE a.id=?').bind(id).first();
 return publicIdentity(row);
}
export async function rankedIdentities(db,match){
 const rows=await db.prepare('SELECT a.id,'+PUBLIC_COLUMNS+',e.rating AS owner_display_elo FROM ca_accounts a JOIN ca_player_ids p ON p.account_id=a.id LEFT JOIN ca_owner_display_elo e ON e.account_id=a.id WHERE a.id IN (?,?)').bind(match.white_id,match.black_id).all();
 return {w:publicIdentity(rows.results.find(r=>r.id===match.white_id)),b:publicIdentity(rows.results.find(r=>r.id===match.black_id))};
}
export async function roomIdentities(db,code){
 const rows=await db.prepare('SELECT r.side,'+PUBLIC_COLUMNS+',e.rating AS owner_display_elo FROM ca_room_identities r JOIN ca_accounts a ON a.id=r.account_id JOIN ca_player_ids p ON p.account_id=a.id LEFT JOIN ca_owner_display_elo e ON e.account_id=a.id WHERE r.code=?').bind(code).all();
 return {w:publicIdentity(rows.results.find(r=>r.side==='w')),b:publicIdentity(rows.results.find(r=>r.side==='b'))};
}
export function validFlair(b){
 return ['lavender','gold','blue','rose','emerald','silver'].includes(b.color)&&['knight','king','queen','rook','bishop'].includes(b.piece)&&['solid','gradient','glow'].includes(b.effect);
}
