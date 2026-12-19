import {authorized,configured,equal,token,cookie,safeOrigin} from '../lib/auth.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(!configured())return res.status(503).json({error:'Configure APP_PASSWORD e SESSION_SECRET no Vercel.'});
 if(req.method==='GET')return res.json({authenticated:authorized(req)});
 if(!safeOrigin(req))return res.status(403).json({error:'Origem inválida.'});
 if(req.method==='DELETE'){res.setHeader('Set-Cookie',cookie('',0));return res.json({ok:true});}
 if(req.method!=='POST')return res.status(405).json({error:'Método inválido.'});
 if(typeof req.body?.password!=='string'||!equal(req.body.password,process.env.APP_PASSWORD))return res.status(401).json({error:'Senha incorreta.'});
 res.setHeader('Set-Cookie',cookie(token(),43200));return res.json({ok:true});
}
