const test = require('node:test');
const assert = require('node:assert/strict');
require('reflect-metadata');
const { calculateSlots, intervalsOverlap } = require('../dist/api/Hashim/backend/requests/availability.js');
test('half-open intervals and working hours',()=>{
  const a={startAt:new Date('2027-01-04T04:00:00Z'),endAt:new Date('2027-01-04T05:00:00Z')};
  const b={startAt:a.endAt,endAt:new Date('2027-01-04T06:00:00Z')};
  assert.equal(intervalsOverlap(a,b),false);
  const slots=calculateSlots('2027-01-04',60,{workingDays:[1],startHour:9,endHour:12},[a],new Date('2027-01-01'));
  assert.equal(slots[0].startAt.toISOString(),a.endAt.toISOString());
  assert.equal(slots.length,3);
});
test('full marketplace workflow and access boundaries',async t=>{
  process.env.DEMO_MODE='true';delete process.env.DATABASE_URL;delete process.env.ANTHROPIC_API_KEY;process.env.DEMO_DB_PATH='memory://';
  const {NestFactory}=require('@nestjs/core');
  const {AppModule}=require('../dist/api/server/app.module.js');
  const app=await NestFactory.create(AppModule,{logger:false});
  app.setGlobalPrefix('api');await app.listen(0,'127.0.0.1');
  t.after(()=>app.close());
  const base='http://127.0.0.1:'+app.getHttpServer().address().port+'/api';
  async function req(path,{token,body,method='GET',status=200}={}){
    const res=await fetch(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
    const payload=await res.json();
    assert.equal(res.status,status,JSON.stringify(payload));
    return payload;
  }
  const post=(path,token,body,status=201)=>req(path,{token,body,method:'POST',status});
  const customer=(await post('/auth/demo',null,{role:'customer'})).token;
  const provider=(await post('/auth/demo',null,{role:'provider'})).token;
  assert.equal((await req('/auth/me',{token:customer})).profile.role,'customer');
  await req('/requests',{status:401});await req('/requests',{token:'fake',status:401});
  const directory=await req('/providers?city=Islamabad&category=Electricians');
  assert.equal(directory.length,1);const id=directory[0].id;
  assert.equal((await req('/providers/'+id)).name,'Adeel Khan');
  await post('/providers/'+id+'/view',customer,{});
  assert.equal((await post('/recommendations',customer,{city:'Islamabad',category:'Electricians',budget:3000})).results[0].provider.id,id);
  async function make(title){
    const r=await post('/requests',customer,{providerId:id,title,description:'Routine service request',budget:3000});
    await post('/requests/'+r.id+'/quote',customer,{amount:2500,note:'Test',durationMinutes:60},403);
    await post('/requests/'+r.id+'/quote',provider,{amount:2500,note:'Included service',durationMinutes:60});
    await post('/requests/'+r.id+'/accept',customer,{});
    return r.id;
  }
  const first=await make('Test service one'),second=await make('Test service two');
  // An assigned provider cannot access other providers' jobs/messages.
  const other=(await req('/providers?category=Tutors'))[0].id;
  const hidden=await post('/requests',customer,{providerId:other,title:'Tutoring job',description:'Practice mathematics',budget:2000});
  await req('/requests/'+hidden.id,{token:provider,status:404});
  await req('/requests/'+hidden.id+'/messages',{token:provider,status:404});
  let date,slots;
  for(let i=1;i<8;i++){
    date=new Date(Date.now()+i*86400000+5*3600000).toISOString().slice(0,10);
    slots=await req('/requests/'+first+'/availability?date='+date,{token:customer});if(slots.length)break;
  }
  assert.ok(slots.length);const startAt=slots[0].startAt;
  // Two simultaneous requests for the same provider and customer cannot both book.
  const calls=await Promise.allSettled([post('/requests/'+first+'/schedule',customer,{startAt},201),post('/requests/'+second+'/schedule',customer,{startAt},409)]);
  // The winning request is not predetermined; inspect actual states.
  const records=await req('/requests',{token:customer});
  const selected=records.filter(x=>[first,second].includes(x.request.id)&&x.request.status==='scheduled');
  assert.equal(selected.length,1,JSON.stringify(calls));const booked=selected[0].request.id;
  const rejected=booked===first?second:first;
  await post('/requests/'+rejected+'/schedule',customer,{startAt},409);
  await post('/requests/'+booked+'/messages',customer,{body:'Confirming the requested service.'});
  await post('/requests/'+booked+'/messages',provider,{body:'Confirmed.'});
  assert.equal((await req('/requests/'+booked+'/messages',{token:customer})).length,2);
  await post('/requests/'+booked+'/review',customer,{rating:5,body:'Too early'},409);
  const payment=await post('/requests/'+booked+'/pay',customer,{});assert.equal(payment.amount,2500);
  assert.equal((await post('/requests/'+booked+'/pay',customer,{})).id,payment.id);
  await post('/requests/'+booked+'/complete',provider,{});
  const review=await post('/requests/'+booked+'/review',customer,{rating:5,body:'Great service'});
  await post('/requests/'+booked+'/review',customer,{rating:5,body:'Duplicate'},409);
  await post('/reviews/'+review.id+'/reply',provider,{response:'Thank you'});
  assert.equal((await req('/providers/'+id+'/reviews'))[0].response,'Thank you');
  assert.equal((await req('/providers/'+id)).rating,5);
  await post('/requests/'+rejected+'/schedule',customer,{startAt});
  await post('/requests/'+rejected+'/pay',customer,{});
  await post('/requests/'+rejected+'/cancel',customer,{reason:'Change of plan'});
  assert.equal((await req('/requests/'+rejected,{token:customer})).payment.status,'simulated_refunded');
  assert.equal((await req('/providers/me/stats',{token:provider})).completed,1);
});
