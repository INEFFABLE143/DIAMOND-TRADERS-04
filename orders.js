const crypto=require('crypto'),webpush=require('web-push');
const STATUS={received:'Order received',confirmed:'Order confirmed',packed:'Packed',out:'Out for delivery',delayed:'Delivery delayed',postponed:'Delivery postponed',delivered:'Delivered',cancelled:'Cancelled'};
const PUSH=/^https:\/\/([\w-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)\//;
const hits=new Map();
const limit=(key,max,ms)=>{const now=Date.now(),a=(hits.get(key)||[]).filter(t=>now-t<ms);a.push(now);hits.set(key,a);return a.length>max};
let db,keys;
async function setup(pool){db=pool;
 await db.query('CREATE TABLE IF NOT EXISTS settings (key text PRIMARY KEY, value jsonb NOT NULL)');
 await db.query("CREATE TABLE IF NOT EXISTS orders (id serial PRIMARY KEY, token text NOT NULL, shop text NOT NULL, area text NOT NULL, items text NOT NULL, status text NOT NULL DEFAULT 'received', note text NOT NULL DEFAULT '', new_date text NOT NULL DEFAULT '', sub jsonb, created timestamptz NOT NULL DEFAULT now(), updated timestamptz NOT NULL DEFAULT now())");
 for(const c of ["phone text NOT NULL DEFAULT ''","address text NOT NULL DEFAULT ''","payment text NOT NULL DEFAULT 'Cash on delivery'","slot text NOT NULL DEFAULT ''","amount text NOT NULL DEFAULT ''","lines jsonb"])await db.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS '+c);
 const {VAPID_PUBLIC_KEY:pu,VAPID_PRIVATE_KEY:pr}=process.env;
 if(pu&&pr)keys={publicKey:pu,privateKey:pr};
 else{await db.query("INSERT INTO settings VALUES ('vapid',$1) ON CONFLICT DO NOTHING",[webpush.generateVAPIDKeys()]);keys=(await db.query("SELECT value FROM settings WHERE key='vapid'")).rows[0].value}
 webpush.setVapidDetails(process.env.VAPID_SUBJECT||'https://wa.me/919900029404',keys.publicKey,keys.privateKey);
}
const text=(v,n)=>String(v??'').trim().slice(0,n);
const view=r=>({id:r.id,status:r.status,label:STATUS[r.status],note:r.note,date:r.new_date,items:r.items,lines:r.lines||[],payment:r.payment,slot:r.slot,amount:r.amount,created:r.created,canCancel:['received','confirmed'].includes(r.status),updated:r.updated});
const json=(res,code,o)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(o))};
// Returns true when the request was one of the order routes.
async function handle(req,res,url,body,allowed){
 const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',').pop().trim();
 const read=async()=>JSON.parse(await body(req,2e4));
 const own=async(id,token)=>(await db.query('SELECT * FROM orders WHERE id=$1 AND token=$2',[id|0,text(token,64)])).rows[0];
 const k=req.method+' '+url;
 if(k==='GET /api/vapid')return json(res,200,{key:keys.publicKey}),true;
 if(k==='POST /api/order'){
  if(limit('o'+ip,10,36e5))return json(res,429,{}),true;
  const b=await read(),shop=text(b.shop,80),area=text(b.area,80),address=text(b.address,200),phone=String(b.phone||'').replace(/\D/g,'').slice(-10);
  const {rows:[c]}=await db.query('SELECT products FROM catalog WHERE id=1'),by=new Map(c.products.map(p=>[p.n,p]));
  const lines=(Array.isArray(b.lines)?b.lines:[]).slice(0,200).map(l=>({n:String(l.n),q:Math.min(9999,l.q|0),u:text(l.u,12)})).filter(l=>l.q>0&&by.has(l.n)&&!by.get(l.n).o);
  if(!shop||!area||phone.length!==10||!lines.length)return json(res,400,{}),true;
  const items=lines.map((l,i)=>`${i+1}. ${l.n} x ${l.q} ${l.u}`.trim()).join('\n');
  const token=crypto.randomBytes(24).toString('hex');
  const {rows:[r]}=await db.query('INSERT INTO orders (token,shop,area,items,phone,address,payment,slot,lines) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id',[token,shop,area,items,phone,address,b.payment==='UPI on delivery'?b.payment:'Cash on delivery',text(b.slot,40),JSON.stringify(lines)]);
  return json(res,200,{id:r.id,token,items}),true}
 if(k==='POST /api/cancel'){
  const b=await read();
  if(!await own(b.id,b.token))return json(res,404,{}),true;
  // Status is checked inside the update so a dispatched order cannot be cancelled.
  const {rows:[r]}=await db.query("UPDATE orders SET status='cancelled',note=$1,updated=now() WHERE id=$2 AND status IN ('received','confirmed') RETURNING *",['Cancelled by customer: '+(text(b.reason,120)||'no reason given'),b.id|0]);
  return r?json(res,200,view(r)):json(res,409,{}),true}
 if(k==='POST /api/status'){
  const list=((await read()).orders||[]).slice(0,20),out=[];
  for(const o of list){const r=await own(o.id,o.token);if(r)out.push(view(r))}
  return json(res,200,out),true}
 if(k==='POST /api/subscribe'){
  const b=await read(),s=b.sub;
  if(!s||!PUSH.test(s.endpoint)||!await own(b.id,b.token))return json(res,400,{}),true;
  await db.query('UPDATE orders SET sub=$1 WHERE id=$2',[JSON.stringify(s),b.id|0]);
  return json(res,200,{}),true}
 if(url!=='/api/orders')return false;
 if((hits.get('p'+ip)||[]).filter(t=>Date.now()-t<9e5).length>=8)return json(res,429,{}),true;
 if(!allowed(req)){limit('p'+ip,8,9e5);return json(res,401,{}),true}
 if(req.method==='GET'){const {rows}=await db.query('SELECT * FROM orders ORDER BY id DESC LIMIT 200');
  return json(res,200,rows.map(r=>({...view(r),shop:r.shop,area:r.area,phone:r.phone,address:r.address,push:!!r.sub}))),true}
 if(req.method==='PATCH'){
  const b=await read();if(!Object.hasOwn(STATUS,b.status))return json(res,400,{}),true;
  const {rows:[r]}=await db.query('UPDATE orders SET status=$1,note=$2,new_date=$3,amount=$5,updated=now() WHERE id=$4 RETURNING *',[b.status,text(b.note,200),text(b.date,20),b.id|0,text(b.amount,20)]);
  if(!r)return json(res,404,{}),true;
  let notified=false;
  if(r.sub)try{await webpush.sendNotification(r.sub,JSON.stringify({title:`Order #${r.id}: ${STATUS[r.status]}`,body:[r.new_date&&'New date: '+r.new_date,r.note].filter(Boolean).join('. ')||'Diamond Traders, Tannery Road',tag:'order-'+r.id}),{TTL:86400});notified=true}
  catch(e){console.error('Push failed',e.statusCode);if(e.statusCode===404||e.statusCode===410)await db.query('UPDATE orders SET sub=NULL WHERE id=$1',[r.id])}
  return json(res,200,{notified}),true}
 return false}
module.exports={setup,handle};
