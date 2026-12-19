export const categories={income:['Salário','Renda extra','Comissão','Reembolso','Outros'],expense:['Moradia','Alimentação','Transporte','Saúde','Educação','Lazer','Compras','Contas domésticas','Assinaturas','Outros']};
export function validate(input){
  if(!input || typeof input!=='object') throw Error('Dados inválidos.');
  const {type,date,category,status}=input;
  const description=typeof input.description==='string'?input.description.trim():'';
  const cents=Number(input.cents);
  if(!['income','expense'].includes(type)||!categories[type].includes(category)) throw Error('Tipo ou categoria inválida.');
  if(!description||description.length>120) throw Error('Informe uma descrição de até 120 caracteres.');
  if(!Number.isSafeInteger(cents)||cents<1||cents>10000000000) throw Error('Valor inválido.');
  if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date) throw Error('Data inválida.');
  if(!['paid','pending'].includes(status)) throw Error('Status inválido.');
  const accountId=typeof input.accountId==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(input.accountId)?input.accountId:'';
  return {type,date,category,status,description,cents,accountId,notes:typeof input.notes==='string'?input.notes.trim().slice(0,500):''};
}
export function totals(rows){
 return rows.reduce((a,r)=>{if(r.status==='paid'){a[r.type]+=r.cents;a.balance+=r.type==='income'?r.cents:-r.cents;}else a[r.type==='income'?'pendingIncome':'pendingExpense']+=r.cents;return a;},{income:0,expense:0,balance:0,pendingIncome:0,pendingExpense:0});
}
