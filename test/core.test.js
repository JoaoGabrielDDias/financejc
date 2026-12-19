import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validate,totals} from '../public/core.js';
import {authorized,token} from '../lib/auth.js';
const entry={type:'income',description:' Salário ',category:'Salário',date:'2026-12-18',status:'paid',cents:150000};
test('valida e normaliza lançamento',()=>assert.equal(validate(entry).description,'Salário'));
test('rejeita valores, datas e categorias inválidos',()=>{for(const mod of [{cents:-1},{cents:1.5},{date:'2026-02-30'},{category:'Alimentação'},{type:'fake'}])assert.throws(()=>validate({...entry,...mod}));});
test('separa realizados de pendentes',()=>assert.deepEqual(totals([entry,{...entry,type:'expense',cents:25000},{...entry,type:'expense',status:'pending',cents:3000}]),{income:150000,expense:25000,balance:125000,pendingIncome:0,pendingExpense:3000}));
test('sessão assinada aceita apenas cookie válido',()=>{process.env.APP_PASSWORD='test';process.env.SESSION_SECRET='x'.repeat(32);assert.equal(authorized({headers:{cookie:'finance_session='+token()}}),true);assert.equal(authorized({headers:{cookie:'finance_session=123.invalid'}}),false);});
