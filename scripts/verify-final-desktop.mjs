import {readFile,writeFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const {record:c}=JSON.parse(await readFile(process.argv[2],'utf8'));
const {record:before}=JSON.parse(await readFile('.artifacts/desktop-before-v2.json','utf8'));
const p=c.proposals.findLast(p=>p.origin==='analysis'&&p.status==='pending_confirmation');assert.ok(p);
const r=p.change.research;assert.ok(r.summary.length<=240);assert.ok(r.positives.length<=5&&r.risks.length<=5);assert.ok([...r.positives,...r.risks].every(x=>x.text.length<=180&&x.evidenceIds.length));
assert.ok(r.events.length>0);for(const e of r.events){assert.ok(c.events.some(v=>v.id===e.eventId&&v.bodyStatus==='retrieved'));assert.ok(e.evidenceIds.includes(e.eventId));}
assert.equal(c.revision,before.revision);assert.deepEqual(c.framework,before.framework);assert.equal(c.research.summary,before.research.summary);assert.equal(c.activeSkillId,'legacy-framework-v3');
const result={at:new Date().toISOString(),schemaVersion:c.schemaVersion,model:c.analyses.at(-1).model,researchRevision:c.revision,pendingProposal:p.id,summary:r.summary,positiveCount:r.positives.length,riskCount:r.risks.length,newsLabels:r.events.map(e=>({eventId:e.eventId,sentiment:e.sentiment,evidenceIds:e.evidenceIds})),subjectiveReviews:r.reviews.length,previousFormalResearchPreserved:true,previousFrameworkPreserved:true,migrationArchived:Boolean(c.migration),testSkillProposal:c.proposals.findLast(p=>p.origin==='discussion'&&p.change.skill?.definition.version==='1.1.0')?.status};
await writeFile('.artifacts/final-desktop-acceptance.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
