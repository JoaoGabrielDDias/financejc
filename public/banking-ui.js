import {categories} from './core.js';
import {emptyBank,localToday,invoices,committed,balance,installments,mutate} from './banking-core.js';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const fmt=c=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(c/100);
const dmy=d=>d.split('-').reverse().join('/');
const uid=()=>crypto.randomUUID();
const btn=(text,fn,cls='secondary')=>{const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;};
const section=(title,desc)=>{const p=el('section',undefined,'panel bank-section');p.append(el('h2',title),el('p',desc));return p;};
const cash=v=>Math.round(Number(v)*100);
export function bankingUI({api,notice,refresh,getRows,isDemo}){
 let state=emptyBank(),working=false,cardFilter='',monthFilter='',selectedPage='cards';
 const name=(arr,id)=>arr.find(x=>x.id===id)?.name||'Conta não identificada';
 const opt=(list)=>list.map(x=>[x.id,x.name]);
 async function load(){state=await api('banking');}
 function demo(){
  const t=localToday(),d=t.slice(0,7)+'-01';state=emptyBank();
  for(const [action,data] of [['account-save',{id:'demo-inter',name:'Inter • Corrente',openingCents:230000,openingDate:d}],['account-save',{id:'demo-cash',name:'Carteira',openingCents:25000,openingDate:d}],['card-save',{id:'demo-card',name:'Inter Platinum',limitCents:300000,closeDay:5,dueDay:12,color:'orange'}],['purchase-save',{id:'demo-purchase',cardId:'demo-card',description:'Tênis esportivo',category:'Compras',cents:59999,parts:3,date:d}]])state=mutate(state,{action,data});
 }
 async function send(action,data){
  if(working)throw Error('Aguarde a operação anterior.');
  working=true;try{state=isDemo()?mutate(state,{action,data}):await api('banking','POST',{action,data,version:state.version});refresh();notice('Alterações salvas.'+(isDemo()?' (demonstração)':''));}finally{working=false;}
 }
 function dialog(title,fields,action,initial={}){
  $('bankModalTitle').textContent=title;$('bankError').textContent='';const wrap=$('bankFields');wrap.replaceChildren();
  const fieldsMap={};for(const f of fields){const [key,label,type,value,options]=f;const lab=el('label',label);let input;
   if(type==='select'){input=el('select');for(const [v,n] of options){const o=el('option',n);o.value=v;input.append(o);}}
   else{input=el('input');input.type=type;if(type==='number'){input.step=key.toLowerCase().includes('cents')?'0.01':'1';}if(type==='text')input.maxLength=120;}
   input.name=key;input.required=true;input.value=initial[key]??value??'';lab.append(input);wrap.append(lab);fieldsMap[key]=input;
  }
  $('bankForm').onsubmit=async e=>{e.preventDefault();if(working)return;$('bankSave').disabled=true;$('bankError').textContent='';try{const data={...initial};for(const [key,input] of Object.entries(fieldsMap))data[key]=input.type==='number'?(key.toLowerCase().includes('cents')?cash(input.value):Number(input.value)):input.value;await send(action,data);$('bankModal').close();}catch(err){$('bankError').textContent=err.message;}finally{$('bankSave').disabled=false;}};
  $('bankModal').showModal();
 }
 $('bankClose').onclick=()=>{if(!working)$('bankModal').close();};
 const accountForm=(a)=>dialog(a?'Editar conta':'Nova conta',[['name','Nome da conta','text'],['openingCents','Saldo inicial (R$)','number',0],['openingDate','Data inicial (saldo antes dos lançamentos do dia)','date',localToday()]],'account-save',{id:a?.id||uid(),...(a?{...a,openingCents:a.openingCents/100}:{})});
 const cardForm=c=>dialog(c?'Editar cartão':'Novo cartão',[['name','Nome do cartão','text'],['limitCents','Limite total (R$)','number'],['closeDay','Dia de fechamento (1 a 28)','number',5],['dueDay','Dia de vencimento (1 a 28)','number',12],['color','Cor','select','green',[['green','Verde'],['blue','Azul'],['orange','Laranja'],['purple','Roxo']]]],'card-save',{id:c?.id||uid(),...(c?{...c,limitCents:c.limitCents/100}:{})});
 function purchaseForm(p){if(!state.cards.length)return notice('Cadastre um cartão primeiro.',true);dialog(p?'Editar compra':'Nova compra no cartão',[['cardId','Cartão','select',cardFilter||state.cards[0].id,opt(state.cards)],['description','Descrição','text'],['category','Categoria','select','Compras',categories.expense.map(c=>[c,c])],['cents','Valor total (R$)','number'],['parts','Número de parcelas (1 a 60)','number',1],['date','Data da compra','date',localToday()]],'purchase-save',{id:p?.id||uid(),...(p?{...p,cents:p.cents/100}:{})});}
 function transferForm(){if(state.accounts.length<2)return notice('Cadastre pelo menos duas contas.',true);dialog('Transferência entre contas',[['from','Conta de origem','select',state.accounts[0].id,opt(state.accounts)],['to','Conta de destino','select',state.accounts[1].id,opt(state.accounts)],['cents','Valor (R$)','number'],['date','Data','date',localToday()]],'transfer-add',{id:uid()});}
 function pay(f){if(!state.accounts.length)return notice('Cadastre a conta usada para pagar a fatura.',true);dialog('Registrar pagamento • '+fmt(f.cents),[['accountId','Conta utilizada','select',state.accounts[0].id,opt(state.accounts)],['date','Data de pagamento','date',localToday()]],'invoice-pay',{id:uid(),key:f.key});}
 async function confirmed(msg,action,data){if(!confirm(msg))return;try{await send(action,data);}catch(e){notice(e.message,true);}}
 function table(headers,records){const wrap=el('div',undefined,'table-wrap'),t=el('table'),head=el('thead'),h=el('tr'),body=el('tbody');headers.forEach(s=>h.append(el('th',s)));head.append(h);for(const row of records){const tr=el('tr');for(const val of row){const cell=el('td');if(val instanceof Node)cell.append(val);else cell.textContent=val;tr.append(cell);}body.append(tr);}if(!records.length){const tr=el('tr'),td=el('td','Nenhum registro.','empty');td.colSpan=headers.length;tr.append(td);body.append(tr);}t.append(head,body);wrap.append(t);return wrap;}
 function actions(...buttons){const r=el('div',undefined,'bank-actions');r.append(...buttons);return r;}
 function render(page){
  selectedPage=page;const target=$('bankView');target.replaceChildren();
  if(page==='accounts'){
   const top=section('Minhas contas','Saldo calculado a partir do saldo inicial, lançamentos realizados, pagamentos e transferências.');const grid=el('div',undefined,'bank-grid');
   for(const a of state.accounts){const p=el('article',undefined,'account-card'),v=balance(state,a,getRows());p.append(el('small','CONTA BANCÁRIA / CARTEIRA'),el('h2',a.name),el('strong',fmt(v),v<0?'negative':'positive'),el('p','Base em '+dmy(a.openingDate)+' · '+fmt(a.openingCents)),btn('Editar',()=>accountForm(a)));grid.append(p);}
   if(!state.accounts.length)grid.append(el('p','Nenhuma conta cadastrada.','empty'));top.append(el('h3','Saldo total: '+fmt(state.accounts.reduce((n,a)=>n+balance(state,a,getRows()),0))),grid);target.append(top);
   const tx=section('Transferências','Transferências entre suas contas não são receitas nem despesas.');tx.append(btn('+ Transferência',transferForm,'primary'),table(['Origem','Destino','Data','Valor','Ação'],state.transfers.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(t=>[name(state.accounts,t.from),name(state.accounts,t.to),dmy(t.date),fmt(t.cents),btn('Excluir',()=>confirmed('Excluir esta transferência?','transfer-delete',{id:t.id}))])));target.append(tx);
   const unlinked=getRows().filter(r=>r.status==='paid'&&!r.accountId).length;if(unlinked)target.append(el('p',unlinked+' lançamento(s) realizado(s) sem conta vinculada. Edite em Lançamentos para incluir no saldo bancário.','bank-hint'));
  }else if(page==='cards'){
   const top=section('Meus cartões','Limite comprometido = todas as parcelas ainda não pagas.');const grid=el('div',undefined,'bank-grid');
   for(const c of state.cards){const used=committed(state,c.id),p=el('article',undefined,'credit-card '+c.color),line=el('div',undefined,'credit-line'),track=el('div',undefined,'credit-track'),fill=el('i');fill.style.width=Math.min(100,used/c.limitCents*100)+'%';track.append(fill);line.append(el('h2',c.name),el('span','▰'));p.append(line,el('small','LIMITE DISPONÍVEL'),el('strong',fmt(c.limitCents-used)),track,el('p',fmt(used)+' de '+fmt(c.limitCents)+' comprometidos'),el('p','Fecha dia '+c.closeDay+' · vence dia '+c.dueDay),btn('Editar cartão',()=>cardForm(c)));grid.append(p);}
   if(!state.cards.length)grid.append(el('p','Cadastre seu primeiro cartão.','empty'));top.append(grid);target.append(top);
   const p=section('Compras e parcelamentos','As parcelas são distribuídas automaticamente nas faturas.');const f=el('select');for(const [v,n] of [['','Todos os cartões'],...opt(state.cards)]){const o=el('option',n);o.value=v;f.append(o);}f.value=cardFilter;f.onchange=()=>{cardFilter=f.value;render(page);};const tools=actions(f,btn('+ Nova compra',()=>purchaseForm(),'primary'));p.append(tools,table(['Compra','Cartão','Data','Parcelas','Total','Ações'],state.purchases.filter(x=>!cardFilter||x.cardId===cardFilter).sort((a,b)=>b.date.localeCompare(a.date)).map(x=>[x.description,name(state.cards,x.cardId),dmy(x.date),x.parts+'x de ≈ '+fmt(Math.floor(x.cents/x.parts)),fmt(x.cents),actions(btn('Editar',()=>purchaseForm(x)),btn('Excluir',()=>confirmed('Excluir compra e suas parcelas?','purchase-delete',{id:x.id})))])));target.append(p);
  }else{
   const fs=invoices(state),p=section('Faturas','Registre o pagamento integral após o fechamento da fatura, na conta utilizada. Este registro não realiza pagamento ao banco.');const stats=el('div',undefined,'bank-grid');for(const [label,c] of [['Total em aberto',fs.filter(f=>!f.payment).reduce((s,f)=>s+f.cents,0)],['Vencidas',fs.filter(f=>!f.payment&&f.date<localToday()).reduce((s,f)=>s+f.cents,0)],['Pagas',fs.filter(f=>f.payment).reduce((s,f)=>s+f.cents,0)]]){const box=el('div',undefined,'account-card');box.append(el('small',label),el('strong',fmt(c)));stats.append(box);}p.append(stats);const filt=el('input');filt.type='month';filt.value=monthFilter;filt.onchange=()=>{monthFilter=filt.value;render(page);};const filterLabel=el('label','Mês de vencimento');filterLabel.append(filt);p.append(actions(filterLabel,btn('Todos os meses',()=>{monthFilter='';render(page);})));for(const f of fs.filter(f=>!monthFilter||f.date.startsWith(monthFilter))){const details=el('details',undefined,'invoice'),summary=el('summary'),info=el('div'),right=el('div',undefined,'invoice-total');info.append(el('strong',name(state.cards,f.cardId)),el('small','Vencimento '+dmy(f.date)));right.append(el('strong',fmt(f.cents)),el('span',f.payment?'Paga':f.date<localToday()?'Vencida':'Em aberto','pill '+(f.payment?'':'pending')));summary.append(info,right);details.append(summary,table(['Descrição','Parcela','Categoria','Valor'],f.items.map(i=>[i.description,i.number+'/'+i.parts,i.category,fmt(i.cents)])));if(f.payment){details.append(el('p','Pago em '+dmy(f.payment.date)+' · '+name(state.accounts,f.payment.accountId)),btn('Estornar registro de pagamento',()=>confirmed('Estornar somente o registro do pagamento?','invoice-undo',{key:f.key})));}else details.append(btn('Registrar pagamento',()=>pay(f),'primary'));p.append(details);}if(!fs.some(f=>!monthFilter||f.date.startsWith(monthFilter)))p.append(el('p','Nenhuma fatura no período.','empty'));target.append(p);
  }
 }
 function mainAction(page){if(page==='accounts')accountForm();else if(page==='cards')cardForm();else purchaseForm();}
 function accountOptions(selected=''){const s=$('accountId');s.replaceChildren();for(const [id,label] of [['','Sem conta vinculada'],...opt(state.accounts)]){const o=el('option',label);o.value=id;s.append(o);}s.value=selected;}
 return {load,demo,render,mainAction,accountOptions,reset:()=>{state=emptyBank();cardFilter='';monthFilter='';},state:()=>state};
}
