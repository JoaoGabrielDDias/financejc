import {createHmac,timingSafeEqual,createHash} from 'node:crypto';
export const equal=(a,b)=>timingSafeEqual(createHash('sha256').update(String(a)).digest(),createHash('sha256').update(String(b)).digest());
export const configured=()=>Boolean(process.env.APP_PASSWORD && process.env.SESSION_SECRET?.length>=32);
const sign=s=>createHmac('sha256',process.env.SESSION_SECRET).update(s).digest('hex');
export function token(){const exp=String(Date.now()+12*3600000);return exp+'.'+sign(exp);}
export function authorized(req){if(!configured())return false;const t=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('finance_session='))?.slice(16)||'';const [exp,sig]=t.split('.');return /^\d+$/.test(exp||'')&&Number(exp)>Date.now()&&!!sig&&equal(sig,sign(exp));}
export const cookie=(value,maxAge)=>'finance_session='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+maxAge+(process.env.VERCEL?' ; Secure':'');
export function safeOrigin(req){const origin=req.headers.origin;return !origin||(()=>{try{return new URL(origin).host===req.headers.host;}catch{return false;}})();}
