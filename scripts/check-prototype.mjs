// Behaviour checks without a browser. These do not replace visual/accessibility QA.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const listeners = {};
const nodes = new Map();
function element(id) {
  if (!nodes.has(id)) nodes.set(id, { innerHTML:'', textContent:'', classList:{add(){},remove(){}}, showModal(){this.open=true}, close(){this.open=false} });
  return nodes.get(id);
}
const sandbox = vm.createContext({
  document:{getElementById:element,addEventListener:(name,fn)=>listeners[name]=fn},
  window:{scrollTo(){}}, setTimeout:()=>0,clearTimeout(){},
  FormData:class {constructor(form){this.values=form.data||{}}[Symbol.iterator](){return Object.entries(this.values)[Symbol.iterator]()}}
});
vm.runInContext(readFileSync(new URL('../app.js',import.meta.url),'utf8'),sandbox);
const run = code => vm.runInContext(code,sandbox);
const submit = (id,data={}) => listeners.submit({preventDefault(){},target:{id,data}});
assert.match(element('app').innerHTML,/This prototype does not authenticate users/);
submit('login-form');
assert.match(element('app').innerHTML,/Your clinics, at a glance/);
let screens=0;
for (const profile of ['super','assistant','branch','reception','doctor','cashier']) {
  run(`state.profile='${profile}';state.branch=current().central?'all':current().branch;state.loggedIn=true;`);
  const pages=run('visibleNav().map(n=>n[0])');
  for (const page of pages) {
    run(`state.page='${page}';render()`);
    assert.ok(element('app').innerHTML.includes('main-content'));
    assert.ok(!element('app').innerHTML.includes('undefined'),`${profile}/${page} has undefined content`);
    screens++;
  }
}
run("state.profile='branch';state.branch='B2';state.page='patients';render()");
assert.equal(run('state.branch'),'B1','Branch role must remain in its assigned branch');
assert.ok(!element('app').innerHTML.includes('Sujata Gurung'),'Other branch patient must not appear');
run("state.patient='ALE-000101';state.page='patient';state.tab='Visits';render()");
assert.match(element('app').innerHTML,/Root canal · follow-up visit/);
assert.ok(!element('app').innerHTML.includes('Initial consultation'),'Other branch notes must not appear');
run("state.profile='assistant';state.branch='all';render()");
assert.match(element('app').innerHTML,/Initial consultation/,'Assistant should see both branches');
const invoiceBefore=run("invoices.find(i=>i.id==='INV-001').total");
submit('payment-form',{id:'INV-001',amount:'3000',method:'Cash'});
assert.equal(run("balance(invoices.find(i=>i.id==='INV-001'))"),3000);
assert.equal(run("invoices.find(i=>i.id==='INV-001').total"),invoiceBefore);
submit('payment-form',{id:'INV-001',amount:'99999',method:'Cash'});
assert.match(element('form-error').textContent,/no more than the balance/);
assert.equal(run("balance(invoices.find(i=>i.id==='INV-001'))"),3000);
const apCount=run('appointments.length');
submit('appointment-form',{branch:'B1',patient:'ALE-000101',doctor:'D1',date:'2026-09-23',time:'09:15',service:'Follow-up'});
assert.equal(run('appointments.length'),apCount,'Overlapping slot should be rejected');
submit('appointment-form',{branch:'B1',patient:'ALE-000101',doctor:'D1',date:'2026-09-23',time:'14:00',service:'Follow-up'});
assert.equal(run('appointments.length'),apCount+1);
submit('price-form',{id:'2',price:'11000'});
assert.equal(run("invoices.find(i=>i.id==='INV-001').total"),invoiceBefore,'Old invoices must retain prices');
submit('invoice-form',{branch:'B1',patient:'ALE-000101',doctor:'D1',service:'2'});
assert.equal(run('invoices.at(-1).total'),11000,'New invoice should use updated standard price');
const patientCount=run('patients.length');
submit('lookup-form',{patientId:'ALE-000101',branch:'B3',verified:'on'});
assert.equal(run('patients.length'),patientCount,'Linking existing identity should not create a duplicate');
assert.ok(run("patient('ALE-000101').branches.includes('B3')"));
run("state.page='patients';state.branch='B1'");
submit('patient-form',{name:'<script>demo</script>',age:'25',gender:'Female',phone:'9800000000',branch:'B1'});
assert.ok(!element('app').innerHTML.includes('<script>demo</script>'));
assert.match(element('app').innerHTML,/&lt;script&gt;demo&lt;\/script&gt;/);
run("onAction('logout',{dataset:{}})");
assert.match(element('app').innerHTML,/Welcome back/);
console.log(`PASS: ${screens} role/page renders; branch filtering; shared patient identity; appointment conflicts; partial payments; overpayment rejection; price snapshots; input escaping; sign-out.`);
