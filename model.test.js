const {test}=require('node:test');const assert=require('node:assert/strict');const M=require('./model');
test('paper snapshot preserves missing dates and latest actual observations',()=>{assert.equal(M.latest(M.seed,'wpi').current.value,12.29);assert.equal(M.latest(M.seed,'transport').current.month,'2026-07');assert.equal(M.latest(M.seed,'fx').current,null);});
test('all business profiles have valid indicators and 100% cost shares',()=>{for(const s of Object.values(M.sectors)){assert.equal(s.mix.reduce((a,b)=>a+b),100);assert.ok(s.priority.every(id=>M.indicators[id]));}});
test('valid CSV merges and replaces existing readings',()=>{const rows=M.parseCSV('month,indicator,value\n2026-10,wpi,12.5\n2026-11,wpi,13');assert.equal(M.latest(M.merge(M.seed,rows),'wpi').current.value,13);assert.equal(M.records(M.merge(M.seed,rows),'wpi').length,8);});
test('invalid CSV is rejected',()=>{for(const csv of ['x,y,z','month,indicator,value\n2026-13,cpi,2','month,indicator,value\n2026-12,bad,2','month,indicator,value\n2026-12,cpi,NaN','month,indicator,value\n2026-12,cpi,2\n2026-12,cpi,3','month,indicator,value\n2026-12,fx,-1'])assert.throws(()=>M.parseCSV(csv));});
test('paper cost example and invalid shares',()=>{const d=M.scenario(1200000,1000000,[60,10,15,10,5],[8,25,10,4.4,0]);assert.equal(d.extra,92400);assert.equal(d.newProfit,107600);assert.equal(M.scenario(1200000,1000000,[99],[5]),null);});

test('business outlook translates comparable readings and deduplicates cost categories',()=>{
 const data=[{indicator:'food',month:'2026-10',value:6,source:'MoSPI'},{indicator:'food',month:'2026-11',value:9,source:'MoSPI'},{indicator:'energy',month:'2026-10',value:8,source:'MoSPI'},{indicator:'energy',month:'2026-11',value:7,source:'MoSPI'}];
 const d=M.businessOutlook(data,'food','micro',{},Date.parse('2026-12-01'));
 assert.equal(d.cards[0].title,'Food & ingredients');assert.equal(d.cards[0].state,'rising');assert.equal(d.rising,1);assert.equal(d.known,2);assert.equal(d.cards.length,4);assert.equal(new Set(d.cards.map(x=>x.group)).size,d.cards.length);assert.match(d.scaleGuidance,/cash flow/);
});
test('business outlook excludes stale, failed and different-source readings from summary',()=>{
 const data=[{indicator:'fx',month:'2026-01',value:80,source:'Fed'},{indicator:'fx',month:'2026-02',value:85,source:'Fed'},{indicator:'cpi',month:'2026-10',value:6,source:'Research paper'},{indicator:'cpi',month:'2026-11',value:9,source:'MoSPI'},{indicator:'repo',month:'2026-10',value:5,source:'BIS'},{indicator:'repo',month:'2026-11',value:6,source:'BIS'}];
 const d=M.businessOutlook(data,'technology','small',{repo:{state:'error'}},Date.parse('2026-12-01'));
 assert.equal(d.rising,0);assert.equal(d.known,0);assert.equal(d.cards[0].uncertain,true);assert.equal(d.cards[1].state,'unknown');assert.equal(d.cards[2].uncertain,true);
});
