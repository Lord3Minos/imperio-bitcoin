// Linux: quatro processos reais, portas efêmeras e bancos exclusivamente temporários.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const {createServer} = require("node:net");
const {spawn} = require("node:child_process");
const {once} = require("node:events");
const {randomUUID,randomBytes} = require("node:crypto");
const {setTimeout:delay} = require("node:timers/promises");
const repo=path.resolve(__dirname,"..");
const {HDNodeWallet,Mnemonic}=require(path.join(repo,"imperio-frontend/node_modules/ethers"));
const projects=["imperio-back-end","cadastro-back-end","Compartilhamento-back-end","notificacao-back-end"];
const running=new Map(),ports=[],jars=[],envs=[];
let tmp;
const url=i=>"http://127.0.0.1:"+ports[i];
async function waitFor(check,label) {
  for(let i=0;i<150;i++){if(await check())return;await delay(200);}
  throw Error("Tempo excedido: "+label);
}
async function start(i) {
  const child=spawn("java",["-jar",jars[i]],{cwd:path.join(repo,projects[i]),env:envs[i],stdio:"ignore"});
  running.set(i,child);
  await waitFor(async()=>{
    if(child.exitCode!==null)throw Error("Falha ao iniciar "+projects[i]);
    return fetch(url(i)+"/health").then(r=>r.ok,()=>false);
  },projects[i]);
}
async function stop(i) {
  const child=running.get(i);if(!child)return;
  if(child.exitCode===null && child.signalCode===null){const done=once(child,"exit");child.kill("SIGTERM");await done;}
  running.delete(i);
}
async function setup(){
  const sockets=[];
  try{
    for(const project of projects){
      const server=createServer();await new Promise((res,rej)=>server.once("error",rej).listen(0,"127.0.0.1",res));
      sockets.push(server);ports.push(server.address().port);
      const files=await fs.readdir(path.join(repo,project,"target"));
      const jar=files.find(f=>f.endsWith(".jar"));assert(jar,"Execute scripts/test-curia.sh");
      jars.push(path.join(repo,project,"target",jar));
    }
  }finally{await Promise.all(sockets.map(s=>new Promise(resolve=>s.close(resolve))));}
  tmp=await fs.mkdtemp(path.join(os.tmpdir(),"imperivm-iv-test-"));
  const internal=randomBytes(32).toString("hex");
  for(let i=0;i<projects.length;i++)envs.push({...process.env,SERVER_PORT:String(ports[i]),SERVER_ADDRESS:"127.0.0.1",
    DATABASE_URL:"jdbc:h2:file:"+path.join(tmp,"db"+i),DATABASE_USER:"sa",DATABASE_PASSWORD:"",
    IMPERIO_INTERNAL_KEY:internal,IMPERIO_AUTHOR_ACCOUNTS:"",CADASTRO_URL:url(1),NOTIFICACAO_URL:url(3),EDITORIAL_URL:url(0),
    IMPERIO_PUBLICATIONS:path.join(tmp,"documents"),IMPERIO_CATALOG:path.join(repo,"imperio-frontend/src/content/posts.compiled.json")});
}
async function disposableFounder(){
  // util-linux script fornece um TTY privado. A transcrição é descartada, a frase vive só neste processo.
  const child=spawn("script",["-qefc",'exec java -jar "$CURIA_TEST_JAR" --provision-founder',"/dev/null"],
    {cwd:tmp,env:{...envs[1],CURIA_TEST_JAR:jars[1]},stdio:["pipe","pipe","ignore"]});
  let buffer="",phrase;
  const timer=setTimeout(()=>child.kill("SIGTERM"),30000);
  child.stdout.on("data",chunk=>{
    buffer+=chunk.toString();
    if(!phrase && buffer.includes("Confirme as 12 palavras")){
      phrase=buffer.split(/\r?\n/).map(l=>l.trim()).find(l=>/^(?:[a-z]+ ){11}[a-z]+$/.test(l));
      if(phrase && Mnemonic.isValidMnemonic(phrase))child.stdin.write(phrase+"\n");
    }
  });
  try {const [exit]=await once(child,"exit");assert.equal(exit,0,"Provisionamento descartável");assert(phrase);return HDNodeWallet.fromPhrase(phrase,"","m");}
  finally{clearTimeout(timer);buffer="";}
}
async function api(i,route,{token,method="GET",body,status}={}){
  const headers={"Content-Type":"application/json"};if(token)headers.Authorization="Bearer "+token;
  const res=await fetch(url(i)+route,{method,headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(6000)});
  if(status)assert.equal(res.status,status,method+" "+route);
  else assert(res.ok,method+" "+route+" HTTP "+res.status);
  return res.status===204?null:res.json().catch(()=>null);
}
async function sign(name,wallet,operation,status) {
  const challenge=await api(1,"/api/auth/desafio",{method:"POST",body:{username:name}});
  return api(1,"/api/auth/"+operation,{method:"POST",status,body:{username:name,publicAddress:wallet.address,nonce:challenge.nonce,signature:await wallet.signMessage(challenge.message)}});
}
async function register(name){
  const wallet=HDNodeWallet.fromPhrase(Mnemonic.entropyToPhrase(randomBytes(16)),"","m");
  await sign(name,wallet,"cadastro",201);
  return sign(name,wallet,"login");
}
const editorial=(p,token,body,status)=>api(0,"/api/editorial"+p,{token,body,method:body?"POST":"GET",status});
const candidate=name=>({name,bio:"Demonstração IFBA",areas:["bitcoin"],payment:"LATER",commitment:true,specialty:"Bitcoin",sources:"Fontes primárias",opinion:"Distinguir evidências",sample:"## Notas"});
async function main(){
  await setup();
  const wallet=await disposableFounder();await Promise.all([0,1,2].map(start));
  const {token:admin}=await sign("arthur_sandes",wallet,"login");
  assert.equal((await editorial("/me",admin)).rank,"IMPERATOR");
  assert.equal((await api(0,"/api/posts/celular-velho-cold-wallet")).id,"p014");
  const edict=await editorial("/admin/notices",admin,{title:"Admissão acadêmica",purpose:"Colunistas",criteria:"Fontes",modalities:"Examen e convite",commitments:"Integridade",areas:["bitcoin"],open:true});
  const joao=await register("Joãozinho33".normalize("NFD").replace(/\p{M}/gu,""));
  const normalized=await sign(" JOAOZINHO33 ",wallet,"cadastro",409);
  assert(normalized);
  assert.equal((await editorial("/me",joao.token)).rank,"CIVIS");
  await editorial("/admin/applications",joao.token,null,403);
  const app=await editorial("/admission/applications",joao.token,{...candidate("Joãozinho33"),noticeId:edict.id});
  assert((await editorial("/admin/applications",admin)).some(a=>a.id===app.id));
  await editorial("/admin/applications/"+app.id+"/approve",admin,{areas:["bitcoin"]});
  const member=await editorial("/me",joao.token);assert.equal(member.rank,"CENTURIO");
  await editorial("/admin/invites",joao.token,{areas:["bitcoin"]},403);
  const body={title:"Caderno de Bitcoin",excerpt:"Verificação editorial",markdown:"## Fontes verificadas",area:"bitcoin",category:"noticias",tags:["TagNova","TAGNOVA"]};
  await editorial("/articles",joao.token,{...body,authorId:"imperivm"},403);
  const draft=await editorial("/articles",joao.token,body);
  await api(0,"/api/posts/"+draft.slug,{status:404});
  await editorial("/articles/"+draft.id+"/publish",joao.token,{});
  assert.equal((await api(0,"/api/posts/"+draft.slug)).authorId,member.authorId);
  assert((await editorial("/tags")).includes("TagNova"));
  const share=(slug,token,parentId)=>api(2,"/api/compartilhamentos",{method:"POST",token,body:{slug,parentId}});
  const root=await share(draft.slug,joao.token);const kid=await share(draft.slug,admin,root.id);
  const view=()=>api(2,"/api/compartilhamentos/"+kid.id+"/views",{method:"POST",body:{slug:draft.slug,visitorId}});
  const visitorId=randomUUID();assert((await view()).counted);assert(!(await view()).counted);
  const stats=(await api(2,"/api/compartilhamentos/meus",{token:joao.token})).find(s=>s.id===root.id);
  assert.equal(stats.views,0);assert.equal(stats.totalViews,1);
  const historical=await share("imperio-bitcoin-em-desenvolvimento",admin);assert.equal(historical.parentId,null);
  await waitFor(()=>fs.access(path.join(tmp,"documents/posts/noticias",draft.slug+".md")).then(()=>true,()=>false),"Markdown");
  const people=await Promise.all(["civis_1","civis_2"].map(register));const invite=await editorial("/admin/invites",admin,{areas:["bitcoin"]});
  const results=await Promise.all(people.map(async person=>(await fetch(url(0)+"/api/editorial/admission/invites/redeem",{method:"POST",headers:{Authorization:"Bearer "+person.token,"Content-Type":"application/json"},body:JSON.stringify({...candidate(person.account.username),code:invite.code})})).status));
  assert.deepEqual(results.sort(),[200,409]);
  await start(3);
  await waitFor(async()=>(await api(3,"/api/notificacoes",{token:joao.token})).some(n=>n.type==="ARTICLE_PUBLISHED"),"reentrega de eventos");
  for(const i of [0,1,2,3]){await stop(i);if(i===1){
    await editorial("/me",joao.token,null,503);
    assert.equal((await api(0,"/api/posts/"+draft.slug)).slug,draft.slug);
  } await start(i);}
  assert.equal((await editorial("/me",joao.token)).rank,"CENTURIO");
  assert.equal((await share("imperio-bitcoin-em-desenvolvimento",admin)).id,historical.id);
  assert.equal((await api(0,"/api/posts/"+draft.slug)).slug,draft.slug);
  assert.equal((await api(3,"/api/notificacoes",{token:joao.token})).filter(n=>n.type==="ARTICLE_PUBLISHED").length,1);
  await api(1,"/api/auth/logout",{method:"POST",token:joao.token});
  await editorial("/me",joao.token,null,401);
  console.log("PASS · REST real, admissão, publicação, SCAR, concorrência, recuperação e reinícios");
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{
  await Promise.all([...running.keys()].map(stop));
  if(tmp)await fs.rm(tmp,{recursive:true,force:true});
});
