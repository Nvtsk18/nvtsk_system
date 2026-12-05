import assert from 'node:assert/strict';
import {learn,predict} from '../adaptive-learning.mjs';
const base={confirmed:true,teamId:"a",workType:"PV"};
const rows=[{...base,caseId:"1",units:40,actualMinutes:2880,predictedMinutes:2400,materials:[{sku:"rail",unit:"m",planned:80,actual:84}],actions:[{id:"a1",kind:"material",outcome:"resolved"}]},{...base,caseId:"2",units:20,actualMinutes:1200,predictedMinutes:1440},{...base,caseId:"3",confirmed:false,units:100,actualMinutes:1},{...base,caseId:"4",teamId:"b",units:100,actualMinutes:1}];
const m=learn(rows,base);
assert.equal(m.cases,2);assert.equal(m.productivity.minutesPerUnit,68);assert.equal(m.forecast.meanAbsoluteErrorMinutes,360);assert.equal(m.forecast.biasMinutes,120);assert.equal(m.materials[0].variance,4);assert.equal(m.outcomes.material.resolved,1);assert.equal(predict(m,40).minutes,2720);assert.equal(predict(learn([],base),40).minutes,null);assert.throws(()=>learn([rows[0],rows[0]],base));console.log("Adaptive Learning PASS");
