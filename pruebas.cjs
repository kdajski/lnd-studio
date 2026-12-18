const {getWorker,DB}=require('./local.cjs'),{worker,studio}=getWorker(),assert=require('node:assert/strict')
const script=studio.split('<script>\nconst source=')[1]||studio.slice(studio.indexOf('<script>')+8)
const app=(script.startsWith('"')?'const source=':'')+script.slice(0,script.lastIndexOf('home();'))
let {all,bank,exhibits,extra,solution,types,plans,tasks}=new Function('document','window','getComputedStyle',app.replace('/*ACCOUNT*/null','{progress:"{}",name:"Alex"}')+'\nreturn {all,bank,exhibits,extra,solution,types,plans,tasks}')({body:{style:{setProperty(){}},dataset:{}},addEventListener(){},querySelectorAll:()=>[]},{addEventListener(){}},()=>({getPropertyValue:()=>'#aabbcc'}))
console.log(all.length,bank.length,exhibits.length,plans.length,tasks.length)
for(let x of all){
 assert.ok(extra(x)&&solution(x)&&x.n&&types[x.k],x.n)
 if(x.k!=='T')assert.ok(x.samples.every(Boolean)&&x.samples.length===3,x.n)
}
for(let x of bank){
 assert.ok(x.u&&x.opts.every(o=>o.a&&o.why)&&x.opts.length===(x.kind==='V'?2:3),x.q)
 assert.equal(new Set(x.opts.map(o=>o.a)).size,x.opts.length)
}
for(let g of exhibits){
 for(let notes of Object.values(g.notes))assert.ok(notes.every(([x,y])=>x&&y),g.title)
}
console.log('gallery lines',exhibits.reduce((n,g)=>n+g.notes.HTML.length+g.notes.CSS.length,0))
console.log('theory units',Array.from({length:7},(_,i)=>bank.filter(x=>x.u===i+1).length))
async function test(){
 let origin='http://127.0.0.1',cookie=''
 const send=async(path,data)=>{const r=await worker.fetch(new Request(origin+path,{method:data?'POST':'GET',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify(data)}),{DB});cookie=r.headers.get('set-cookie')?.split(';')[0]??cookie;return r}
 let user={name:'Local',proof:'a'.repeat(64)}
 assert.equal((await send('/api/register',user)).status,200)
 let old={last:12,done:{'1-0':true},draft:{'1-0':{HTML:'<p>marcaPruebaLocal42</p>'}}}
 let data={id:1,version:0,progress:old}
 assert.equal((await send('/api/save',data)).status,200)
 assert.equal((await send('/api/save',data)).status,409)
 await send('/api/logout',{})
 assert.equal((await send('/api/login',user)).status,200)
 assert.ok((await (await send('/')).text()).includes('marcaPruebaLocal42'))
 console.log('register, save, conflict, logout, login, reload OK')
}
test()
