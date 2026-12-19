import {ObjectId} from 'mongodb';
import {collection} from '../lib/db.js';
import {authorized,safeOrigin} from '../lib/auth.js';
import {validate} from '../public/core.js';
export default async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 if(!authorized(req))return res.status(401).json({error:'Faça login para acessar seus dados.'});
 if(!safeOrigin(req))return res.status(403).json({error:'Origem inválida.'});
 const method=req.method;
 if(!['GET','POST','PUT','DELETE'].includes(method))return res.status(405).json({error:'Método inválido.'});
 let data,id;
 try{if(method==='POST'||method==='PUT')data=validate(req.body);if(method==='PUT'||method==='DELETE'){if(!/^[a-f0-9]{24}$/i.test(req.query.id||''))throw Error('ID inválido.');id=new ObjectId(req.query.id);}}catch(e){return res.status(400).json({error:e.message});}
 try{
 const c=await collection();
 if(data?.accountId){const bank=await (await collection('banking')).findOne({_id:'personal-v2'});const a=bank?.accounts?.find(x=>x.id===data.accountId);if(!a||data.date<a.openingDate)return res.status(400).json({error:'Conta inválida ou data anterior à abertura.'});}
 if(method==='GET'){const rows=await c.find({}).sort({date:-1,_id:-1}).toArray();return res.json(rows.map(({_id,...r})=>({...r,id:String(_id)})));}
 if(method==='POST'){const r=await c.insertOne({...data,createdAt:new Date()});return res.status(201).json({...data,id:String(r.insertedId)});}
 if(method==='PUT'){const r=await c.updateOne({_id:id},{$set:{...data,updatedAt:new Date()}});if(!r.matchedCount)return res.status(404).json({error:'Lançamento não encontrado.'});return res.json({...data,id:String(id)});}
 const r=await c.deleteOne({_id:id});if(!r.deletedCount)return res.status(404).json({error:'Lançamento não encontrado.'});return res.json({ok:true});
 }catch(e){console.error('MongoDB operation failed',e.name);return res.status(503).json({error:'Não foi possível acessar o banco de dados. Verifique a configuração.'});}
}
