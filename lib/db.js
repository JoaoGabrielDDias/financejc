import {MongoClient} from 'mongodb';
let connection;
export async function collection(name='transactions'){
 if(!process.env.MONGODB_URI)throw Error('MongoDB não configurado');
 connection??=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:8000}).connect().catch(e=>{connection=undefined;throw e;});
 return (await connection).db(process.env.MONGODB_DB||'finance_control_360').collection(name);
}
