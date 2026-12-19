import {collection} from '../lib/db.js';
import {authorized,safeOrigin} from '../lib/auth.js';
import {emptyBank,mutate} from '../public/banking-core.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(!authorized(req))return res.status(401).json({error:'Faça login.'});
 if(!safeOrigin(req))return res.status(403).json({error:'Origem inválida.'});
 if(!['GET','POST'].includes(req.method))return res.status(405).json({error:'Método inválido.'});
 try{
 const c=await collection('banking');await c.updateOne({_id:'personal-v2'},{$setOnInsert:emptyBank()},{upsert:true});
 const {_id,...state}=await c.findOne({_id:'personal-v2'});
 if(req.method==='GET')return res.json(state);
 if(req.body?.version!==state.version)return res.status(409).json({error:'Dados atualizados em outro dispositivo. Recarregue e tente novamente.'});
 let next;try{next=mutate(state,req.body);}catch(e){return res.status(400).json({error:e.message});}
 const result=await c.updateOne({_id,version:state.version},{$set:next});if(!result.modifiedCount)return res.status(409).json({error:'Dados alterados simultaneamente. Recarregue.'});
 return res.json(next);
 }catch(e){console.error('Banking operation failed',e.name);return res.status(503).json({error:'Falha ao consultar dados bancários. Verifique o MongoDB.'});}
}
