import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyBank,mutate,installments,invoices,derivedRows,balance,committed} from '../public/banking-core.js';
import {totals,validate} from '../public/core.js';
const now='2027-06-20';
const step=(s,action,data)=>mutate(s,{action,data},now);
const card={id:'card',name:'Cartão',limitCents:100000,closeDay:20,dueDay:5,color:'blue'};
const a={id:'a',name:'Banco A',openingCents:100000,openingDate:'2026-01-01'};
const b={id:'b',name:'Banco B',openingCents:50000,openingDate:'2026-01-01'};
const p={id:'purchase',cardId:'card',description:'Tênis',category:'Compras',cents:99999,parts:3,date:'2026-12-20'};
function seed(){let s=emptyBank();for(const [action,data] of [['account-save',a],['account-save',b],['card-save',card],['purchase-save',p]])s=step(s,action,data);return s;}
test('ciclo com fechamento em dezembro atravessa ano corretamente',()=>assert.deepEqual(installments(p,card).map(i=>i.date),['2027-02-05','2027-03-05','2027-04-05']));
test('parcelas dividem centavos sem diferença',()=>{const parts=installments({...p,cents:10000},card);assert.deepEqual(parts.map(i=>i.cents),[3334,3333,3333]);assert.equal(parts.reduce((a,i)=>a+i.cents,0),10000);});
test('pagamento baixa conta e libera limite sem duplicar despesas',()=>{let s=seed();const f=invoices(s)[0];s=step(s,'invoice-pay',{id:'pay',key:f.key,accountId:a.id,date:'2027-02-05'});const rows=derivedRows(s);assert.equal(totals(rows).expense,33333);assert.equal(totals(rows).pendingExpense,66666);assert.equal(balance(s,a,[],now),66667);assert.equal(committed(s,card.id),66666);assert.throws(()=>step(s,'invoice-pay',{id:'again',key:f.key,accountId:a.id,date:'2027-02-05'}));});
test('estorno restaura saldo e pendências',()=>{let s=seed();const f=invoices(s)[0];s=step(s,'invoice-pay',{id:'pay',key:f.key,accountId:a.id,date:'2027-02-05'});s=step(s,'invoice-undo',{key:f.key});assert.equal(balance(s,a,[],now),100000);assert.equal(committed(s,card.id),99999);});
test('protege faturas pagas de alterações e pagamentos antes de fechamento',()=>{let s=seed();const f=invoices(s)[0];assert.throws(()=>step(s,'invoice-pay',{id:'early',key:f.key,accountId:a.id,date:'2027-01-01'}));s=step(s,'invoice-pay',{id:'pay',key:f.key,accountId:a.id,date:'2027-02-05'});assert.throws(()=>step(s,'purchase-delete',{id:p.id}));assert.throws(()=>step(s,'purchase-save',{...p,cents:1000}));});
test('transferência não vira receita/despesa e conserva saldo total',()=>{let s=seed();s=step(s,'transfer-add',{id:'tr',from:a.id,to:b.id,cents:22345,date:'2027-02-05'});assert.equal(balance(s,a,[],now),77655);assert.equal(balance(s,b,[],now),72345);assert.equal(totals(derivedRows(s)).expense,0);s=step(s,'transfer-delete',{id:'tr'});assert.equal(balance(s,a,[],now),100000);});
test('lançamentos V1 sem conta não alteram saldo; novos vinculados alteram',()=>{const s=seed(),r={type:'income',category:'Salário',description:'Salário',status:'paid',date:'2027-02-05',cents:50000};assert.equal(validate(r).accountId,'');assert.equal(balance(s,a,[r],now),100000);assert.equal(balance(s,a,[validate({...r,accountId:a.id})],now),150000);});
test('salva compra válida com quantidade de parcelas inteira e rejeita valor inválido',()=>{assert.throws(()=>step(seed(),'purchase-save',{...p,id:'invalid',parts:1.5}));assert.throws(()=>step(seed(),'purchase-save',{...p,id:'invalid',cents:1,parts:3}));});
