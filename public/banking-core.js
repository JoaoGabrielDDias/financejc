import {categories} from './core.js';
export const emptyBank=()=>({version:0,accounts:[],cards:[],purchases:[],payments:[],transfers:[]});
export const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
export const localToday=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo'}).format(new Date());
const requireIt=(ok,msg)=>{if(!ok)throw Error(msg);};
const str=(v,l=100)=>{requireIt(typeof v==='string'&&v.trim()&&v.trim().length<=l,'Informe um nome/descrição válido.');return v.trim();};
const cents=(n,allowNegative=false)=>{requireIt(Number.isSafeInteger(n)&&n<1e10&&n>=(allowNegative?-1e10:1),'Valor inválido.');return n;};
const int=(n,min,max)=>{requireIt(Number.isInteger(n)&&n>=min&&n<=max,'Número inválido.');return n;};
const date=d=>{requireIt(validDate(d),'Data inválida.');return d;};
const id=v=>{requireIt(typeof v==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(v),'Identificador inválido.');return v;};
const find=(arr,v)=>{const x=arr.find(r=>r.id===v);requireIt(x,'Registro não encontrado.');return x;};
const month=(d,offset)=>{const [y,m]=d.split('-').map(Number);return new Date(Date.UTC(y,m-1+offset,1)).toISOString().slice(0,7);};
export function installments(p,c){
 const shift=(Number(p.date.slice(8))>=c.closeDay?1:0)+(c.dueDay<=c.closeDay?1:0);
 const base=Math.floor(p.cents/p.parts),remain=p.cents%p.parts;
 return Array.from({length:p.parts},(_,i)=>({id:p.id+'-'+(i+1),purchaseId:p.id,cardId:c.id,date:month(p.date,shift+i)+'-'+String(c.dueDay).padStart(2,'0'),description:p.description,category:p.category,cents:base+(i<remain?1:0),number:i+1,parts:p.parts}));
}
export function invoices(s){
 const map=new Map();
 for(const p of s.purchases){const c=s.cards.find(c=>c.id===p.cardId);if(!c)continue;for(const i of installments(p,c)){const key=c.id+'|'+i.date;if(!map.has(key))map.set(key,{key,cardId:c.id,date:i.date,cents:0,items:[]});const f=map.get(key);f.cents+=i.cents;f.items.push(i);}}
 return [...map.values()].map(f=>({...f,payment:s.payments.find(p=>p.key===f.key)||null})).sort((a,b)=>a.date.localeCompare(b.date));
}
export const committed=(s,cardId)=>invoices(s).filter(f=>f.cardId===cardId&&!f.payment).reduce((a,f)=>a+f.cents,0);
export function derivedRows(s){
 return invoices(s).flatMap(f=>f.items.map(i=>({...i,id:'card-'+i.id,description:i.description+' · '+i.number+'/'+i.parts,type:'expense',status:f.payment?'paid':'pending',date:f.payment?.date||f.date,accountId:f.payment?.accountId||'',notes:'Cartão: '+(s.cards.find(c=>c.id===f.cardId)?.name||''),derived:true})));
}
export function balance(s,account,rows=[],asOf=localToday()){
 let v=account.openingCents;
 for(const r of [...rows,...derivedRows(s)])if(r.accountId===account.id&&r.status==='paid'&&r.date>=account.openingDate&&r.date<=asOf)v+=(r.type==='income'?1:-1)*r.cents;
 for(const t of s.transfers)if(t.date>=account.openingDate&&t.date<=asOf){if(t.from===account.id)v-=t.cents;if(t.to===account.id)v+=t.cents;}
 return v;
}
export function mutate(state,cmd,now=localToday()){
 requireIt(cmd&&typeof cmd==='object','Operação inválida.');const s=structuredClone(state),a=cmd.data||{};
 const add=(arr,r)=>{requireIt(!arr.some(x=>x.id===r.id),'Registro já existe.');requireIt(arr.length<3000,'Limite de registros atingido.');arr.push(r);};
 switch(cmd.action){
 case 'account-save':{const r={id:id(a.id),name:str(a.name),openingCents:cents(a.openingCents,true),openingDate:date(a.openingDate)};requireIt(r.openingDate<=now,'Data inicial não pode ser futura.');const old=s.accounts.find(x=>x.id===r.id);if(old){requireIt(old.openingDate===r.openingDate,'A data inicial não pode ser alterada.');Object.assign(old,r);}else add(s.accounts,r);break;}
 case 'card-save':{const r={id:id(a.id),name:str(a.name),limitCents:cents(a.limitCents),closeDay:int(a.closeDay,1,28),dueDay:int(a.dueDay,1,28),color:['green','blue','orange','purple'].includes(a.color)?a.color:'green'};requireIt(r.closeDay!==r.dueDay,'Fechamento e vencimento devem ser diferentes.');const old=s.cards.find(x=>x.id===r.id);if(old){requireIt(!s.purchases.some(p=>p.cardId===r.id)||(r.closeDay===old.closeDay&&r.dueDay===old.dueDay),'Não altere o ciclo de um cartão com compras registradas.');Object.assign(old,r);}else add(s.cards,r);break;}
 case 'purchase-save':{const card=find(s.cards,a.cardId);const r={id:id(a.id),cardId:card.id,description:str(a.description,120),category:a.category,cents:cents(a.cents),parts:int(a.parts,1,60),date:date(a.date)};requireIt(r.cents>=r.parts,'Valor insuficiente para dividir em parcelas.');requireIt(r.date<=now,'Data da compra não pode ser futura.');requireIt(categories.expense.includes(r.category),'Categoria inválida.');
 const old=s.purchases.find(x=>x.id===r.id);const paidKeys=new Set(s.payments.map(p=>p.key));const touches=p=>installments(p,find(s.cards,p.cardId)).some(i=>paidKeys.has(i.cardId+'|'+i.date));requireIt(!touches(r)&&(!old||!touches(old)),'Compra vinculada a fatura paga. Estorne o pagamento primeiro.');if(old)Object.assign(old,r);else add(s.purchases,r);break;}
 case 'purchase-delete':{const p=find(s.purchases,a.id);requireIt(!installments(p,find(s.cards,p.cardId)).some(i=>s.payments.some(x=>x.key===i.cardId+'|'+i.date)),'Estorne a fatura antes de excluir a compra.');s.purchases=s.purchases.filter(x=>x.id!==p.id);break;}
 case 'invoice-pay':{const f=invoices(s).find(i=>i.key===a.key);requireIt(f&&!f.payment,'Fatura já paga ou inexistente.');const acc=find(s.accounts,a.accountId);const d=date(a.date);requireIt(d>=acc.openingDate&&d<=now,'Data de pagamento fora do período da conta.');const card=find(s.cards,f.cardId);const closing=month(f.date,card.dueDay<=card.closeDay?-1:0)+'-'+String(card.closeDay).padStart(2,'0');requireIt(d>=closing,'Registre o pagamento somente após o fechamento da fatura.');requireIt(f.items.every(i=>find(s.purchases,i.purchaseId).date<=d),'Pagamento anterior à compra.');add(s.payments,{id:id(a.id),key:f.key,accountId:acc.id,date:d,cents:f.cents});break;}
 case 'invoice-undo':{requireIt(s.payments.some(p=>p.key===a.key),'Pagamento não encontrado.');s.payments=s.payments.filter(p=>p.key!==a.key);break;}
 case 'transfer-add':{const from=find(s.accounts,a.from),to=find(s.accounts,a.to),d=date(a.date);requireIt(from.id!==to.id,'Escolha contas diferentes.');requireIt(d>=from.openingDate&&d>=to.openingDate&&d<=now,'Data fora do período das contas.');add(s.transfers,{id:id(a.id),from:from.id,to:to.id,date:d,cents:cents(a.cents)});break;}
 case 'transfer-delete':{find(s.transfers,a.id);s.transfers=s.transfers.filter(t=>t.id!==a.id);break;}
 default:throw Error('Operação inválida.');
 }
 s.version=state.version+1;return s;
}
