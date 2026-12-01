import assert from 'node:assert/strict';
import {test} from 'node:test';
import {INDICADORES, indicadoresForm, parseIndicadores, formatIndicator, formatReference, buildIndicadoresCsv} from '../../src/utils/clienteIndicadores.js';

const form=changes=>({...indicadoresForm(null),data_referencia:'2026-11-16',...changes});
test('six empty manual values remain null, zero remains informed, and a reference date is required',()=>{
  const result=parseIndicadores(form());assert.deepEqual(result.errors,{});
  assert.equal(INDICADORES.length,6);for(const i of INDICADORES)assert.equal(result.values[i.key],null);
  const zero=parseIndicadores(form(Object.fromEntries(INDICADORES.map(i=>[i.key,'0']))));
  assert.equal(zero.values.renda_parceiro,'0.00');assert.equal(zero.values.colmeias_total,0);
  assert.equal(formatIndicator(null),'Sem informação');assert.equal(formatIndicator(0),'0');assert.equal(formatIndicator('0.00',true),'R$ 0,00');
  assert.ok(parseIndicadores(indicadoresForm(null)).errors.data_referencia);
});
test('manual counts reject negative, fractional, exponent, NaN and out-of-range values',()=>{
  for(const input of ['-1','1.5','1,5','1e3','NaN','Infinity','2147483648'])assert.ok(parseIndicadores(form({familias_impactadas:input})).errors.familias_impactadas,input);
  assert.equal(parseIndicadores(form({alunos_impactados:'2147483647'})).values.alunos_impactados,2147483647);
});
test('money keeps exact cents without binary floating point rounding or thousands ambiguity',()=>{
  for(const input of ['-0.01','1.001','1,001','1.234,56','1,234.56','1e3','NaN','Infinity'])assert.ok(parseIndicadores(form({renda_parceiro:input})).errors.renda_parceiro,input);
  assert.equal(parseIndicadores(form({renda_parceiro:'001234,5'})).values.renda_parceiro,'1234.50');
  assert.equal(parseIndicadores(form({renda_parceiro:'0.01'})).values.renda_parceiro,'0.01');
  const large='9007199254740993.99';
  assert.equal(parseIndicadores(form({renda_parceiro:large})).values.renda_parceiro,large);
  assert.equal(formatIndicator(large,true),'R$ 9.007.199.254.740.993,99');
  assert.equal(indicadoresForm({renda_parceiro:'1.00'}).renda_parceiro,'1,00');
});
test('dates and authorized observation validate without inventing a value',()=>{
  for(const date of ['2026-02-30','2025-02-29','0000-01-01','2026-13-01','not-a-date'])assert.ok(parseIndicadores(form({data_referencia:date})).errors.data_referencia,date);
  assert.deepEqual(parseIndicadores(form({data_referencia:'2028-02-29'})).errors,{});
  assert.equal(parseIndicadores(form({observacao:'   '})).values.observacao,null);
  assert.ok(parseIndicadores(form({observacao:'x'.repeat(2001)})).errors.observacao);
  assert.equal(formatReference('2026-11-16'),'16/11/2026');
});
// Independent CSV reader supports delimiter, quotes and embedded line breaks.
function parseCsv(csv){
  const rows=[];let row=[],cell='',quoted=false;
  for(let n=0,s=csv.replace(/^\uFEFF/,'');n<s.length;n++){
    const char=s[n];
    if(char==='"'){if(quoted&&s[n+1]==='"'){cell+='"';n++;}else quoted=!quoted;}
    else if(!quoted&&(char===';'||char==='\r')){row.push(cell);cell='';if(char==='\r'){rows.push(row);row=[];assert.equal(s[++n],'\n');}}
    else cell+=char;
  }
  assert.equal(quoted,false);row.push(cell);rows.push(row);return rows;
}
test('CSV includes exactly one organization and six persisted values, reference and authorized note',()=>{
  const record={colmeias_total:0,individuos_protegidos:null,colmeias_multiplicadas:7,renda_parceiro:'1234.50',familias_impactadas:2,alunos_impactados:99,data_referencia:'2026-11-16',observacao:'São Paulo; "escola"\r\nVisita autorizada'};
  const csv=buildIndicadoresCsv('Instituto Ipê',record);assert.ok(csv.startsWith('\uFEFF'));
  const [headers,row]=parseCsv(csv);assert.equal(headers.length,9);assert.equal(row.length,9);
  assert.deepEqual(row,['Instituto Ipê','2026-11-16','0','','7','1234,50','2','99',record.observacao]);
  assert.equal(headers[5],'Renda gerada para o parceiro (R$)');
  const [,empty]=parseCsv(buildIndicadoresCsv('Sem lançamento',null));assert.deepEqual(empty,['Sem lançamento','','','','','','','','']);
});
test('CSV neutralizes formulas in organization and notes while preserving numeric zero',()=>{
  for(const value of ['=SUM(A1:A3)',' +cmd','\t@call','-bad']){
    const [,row]=parseCsv(buildIndicadoresCsv(value,{observacao:value,colmeias_total:0}));assert.equal(row[0],"'"+value);assert.equal(row[8],"'"+value);assert.equal(row[2],'0');
  }
});
