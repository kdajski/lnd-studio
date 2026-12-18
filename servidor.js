// LND Studio · Cloudflare Workers · Vincular una base de datos D1 con la variable DB.


const schema = [
  "CREATE TABLE IF NOT EXISTS accounts (\n id INTEGER PRIMARY KEY,\n name TEXT NOT NULL UNIQUE COLLATE NOCASE,\n salt TEXT NOT NULL,\n verifier TEXT NOT NULL,\n progress TEXT NOT NULL DEFAULT '{}',\n version INTEGER NOT NULL DEFAULT 0\n)",
  "CREATE TABLE IF NOT EXISTS sessions (\n digest TEXT PRIMARY KEY,\n account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,\n expires INTEGER NOT NULL\n)",
  "CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires)",
  "CREATE TABLE IF NOT EXISTS attempts (\n bucket TEXT PRIMARY KEY,\n uses INTEGER NOT NULL,\n expires INTEGER NOT NULL\n)",
  "CREATE INDEX IF NOT EXISTS attempts_expiry ON attempts(expires)"
];
let ready = false;
async function setup(db) {
  if(ready) return;
  const found=await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('accounts','sessions','attempts')").all();
  if(found.results.length!==3) await db.batch(schema.map(sql=>db.prepare(sql)));
  ready=true;
}


const enc = new TextEncoder();
const hex = data => Array.from(new Uint8Array(data), n => n.toString(16).padStart(2,'0')).join('');
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const digest = async text => hex(await crypto.subtle.digest('SHA-256',enc.encode(text)));
const lifetime = 7*86400;
const headers = {
  'Cache-Control':'private, no-store',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'; connect-src 'self'"
};
const json = (body,status=200,extra={}) => Response.json(body,{status,headers:{...headers,...extra}});
const error = (message,status=400) => json({error:message},status);

// El navegador ya ha aplicado PBKDF2 con 600 000 iteraciones. Esta segunda
// derivación añade una sal aleatoria por cuenta y evita guardar la clave recibida.
async function verifier(proof,salt) {
  const key=await crypto.subtle.importKey('raw',enc.encode(proof),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode(salt),iterations:20000},key,256));
}
async function limited(db,key,limit,seconds,now){
  const row=await db.prepare(`INSERT INTO attempts(bucket,uses,expires) VALUES(?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET uses=CASE WHEN expires<=? THEN 1 ELSE uses+1 END,
    expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING uses`)
    .bind(await digest(key),now+seconds,now,now).first();
  return row.uses>limit;
}
async function handle(request,{DB}){
  const url=new URL(request.url),path=url.pathname,now=Math.floor(Date.now()/1000);
  const local=['127.0.0.1','localhost'].includes(url.hostname);
  if(!local&&url.protocol!=='https:')return Response.redirect('https://'+url.host+path,308);
  const cookieName=local?'lnd':'__Host-lnd';
  const cookie=token=>({'Set-Cookie':`${cookieName}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${token?lifetime:0}${local?'':'; Secure'}`});
  if(request.method!=='GET'&&(request.method!=='POST'||request.headers.get('Origin')!==url.origin||
    request.headers.get('Content-Type')?.split(';')[0]!=='application/json'))return error('Solicitud inválida.',403);
  const token=request.headers.get('Cookie')?.split(/;\s*/).find(v=>v.startsWith(cookieName+'='))?.split('=')[1];
  const sid=token&&/^[a-f0-9]{64}$/.test(token)?await digest(token):null;
  const account=async fields=>sid&&DB.prepare(`SELECT ${fields} FROM sessions s JOIN accounts a ON a.id=s.account WHERE s.digest=? AND s.expires>?`).bind(sid,now).first();

  if(request.method==='GET'){
    if(path!=='/')return new Response(null,{status:path==='/favicon.ico'?204:404,headers});
    const user=await account('a.id,a.name,a.progress,a.version');
    const page=user?studio.replace('/*ACCOUNT*/null',()=>JSON.stringify(user).replaceAll('<','\\u003c')):login;
    return new Response(page,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
  }
  if(path==='/api/logout'){
    if(sid)await DB.prepare('DELETE FROM sessions WHERE digest=?').bind(sid).run();
    return json({ok:true},200,cookie(''));
  }
  const max=path==='/api/save'?750000:1024;
  if(Number(request.headers.get('Content-Length'))>max)return error('Datos demasiado grandes.',413);
  const raw=await request.text();
  if(enc.encode(raw).length>max)return error('Datos demasiado grandes.',413);
  let body;
  try{body=JSON.parse(raw)}catch{return error('Datos inválidos.')}
  if(!body||typeof body!=='object')return error('Datos inválidos.');
  if(path==='/api/save'){
    const user=await account('a.id');
    if(!user||body.id!==user.id)return error('Sesión finalizada. Exporta tu progreso y vuelve a entrar.',401);
    if(!Number.isSafeInteger(body.version)||!body.progress||!Number.isInteger(body.progress.last))return error('Progreso inválido.');
    const saved=await DB.prepare('UPDATE accounts SET progress=?,version=version+1 WHERE id=? AND version=? RETURNING version')
      .bind(JSON.stringify(body.progress),user.id,body.version).first();
    return saved?json(saved):error('Hay otra versión. Exporta tus cambios antes de recargar.',409);
  }
  const register=path==='/api/register';
  if(!register&&path!=='/api/login')return error('Ruta desconocida.',404);
  const {name,proof}=body;
  if(typeof name!=='string'||!/^[a-zA-Z0-9_-]{3,24}$/.test(name)||typeof proof!=='string'||!/^[a-f0-9]{64}$/.test(proof))return error('Comprueba el usuario y la contraseña.');
  const ip=request.headers.get('CF-Connecting-IP')||'local';
  if(await limited(DB,path+ip,register?12:40,600,now)||(!register&&await limited(DB,'user:'+name.toLowerCase(),10,300,now)))
    return error('Demasiados intentos. Espera unos minutos.',429);
  let user;
  if(register){
    const salt=random();
    user=await DB.prepare('INSERT INTO accounts(name,salt,verifier) VALUES(?,?,?) ON CONFLICT(name) DO NOTHING RETURNING id')
      .bind(name,salt,await verifier(proof,salt)).first();
    if(!user)return error('Ese usuario ya existe. Prueba con otro.',409);
  }else{
    user=await DB.prepare('SELECT id,salt,verifier FROM accounts WHERE name=?').bind(name).first();
    const expected=await verifier(proof,user?.salt||random());
    if(!user||!crypto.subtle.timingSafeEqual(enc.encode(expected),enc.encode(user.verifier)))
      return error('Usuario o contraseña incorrectos.',401);
  }
  const session=random();
  await DB.batch([
    DB.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
    DB.prepare('DELETE FROM attempts WHERE expires<=?').bind(now),
    DB.prepare('INSERT INTO sessions(digest,account,expires) VALUES(?,?,?)').bind(await digest(session),user.id,now+lifetime)
  ]);
  return json({ok:true},200,cookie(session));
}
export default {async fetch(request,env){
  try{await setup(env.DB);return await handle(request,env)}catch{return error('No se pudo conectar con la base de datos. Inténtalo de nuevo.',503)}
}};

