// Linux: quatro processos reais, portas efêmeras e bancos exclusivamente temporários.
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const os = require("node:os");
const {createServer} = require("node:net");
const {spawn, execFileSync} = require("node:child_process");
const {once} = require("node:events");
const {randomUUID,randomBytes} = require("node:crypto");
const {setTimeout:delay} = require("node:timers/promises");
const repo=path.resolve(__dirname,"..");
const {Wallet,hexlify}=require(path.join(repo,"imperio-frontend/node_modules/ethers"));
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
async function localPort() {
  const server = createServer();
  await new Promise((resolve,reject)=>server.once("error",reject).listen(0,"127.0.0.1",resolve));
  const port = server.address().port;
  await new Promise(resolve=>server.close(resolve));
  return port;
}
async function browserTest(token,author) {
  const port = await localPort();
  const cwd = path.join(repo,"imperio-frontend");
  const child = spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--host","127.0.0.1","--port",String(port),"--strictPort"],
    {cwd,env:{...process.env,CADASTRO_URL:url(1),EDITORIAL_URL:url(0),COMPARTILHAMENTO_URL:url(2),NOTIFICACAO_URL:url(3)},stdio:"ignore"});
  running.set("vite",child);
  try {
    const portal = `http://127.0.0.1:${port}`;
    await waitFor(()=>fetch(portal).then(response=>response.ok,()=>false),"Vite");
    await require("./browser-live.cjs")({portal,token,png,author,evidence:process.env.BROWSER_EVIDENCE});
  } finally {
    await stop("vite");
  }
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
  tmp=await fs.mkdtemp(path.join(os.tmpdir(),"imperivm-v-test-"));
  const internal=randomBytes(32).toString("hex");
  for(let i=0;i<projects.length;i++)envs.push({...process.env,SERVER_PORT:String(ports[i]),SERVER_ADDRESS:"127.0.0.1",
    DATABASE_URL:"jdbc:h2:file:"+path.join(tmp,"db"+i),DATABASE_USER:"sa",DATABASE_PASSWORD:"",
    IMPERIO_INTERNAL_KEY:internal,IMPERIO_AUTHOR_ACCOUNTS:"",CADASTRO_URL:url(1),NOTIFICACAO_URL:url(3),EDITORIAL_URL:url(0),
    IMPERIO_PUBLICATIONS:path.join(tmp,"documents"),IMPERIO_CATALOG:path.join(repo,"imperio-frontend/src/content/posts.compiled.json")});
}
async function academicAdministrator() {
  const username = "operador_teste";
  const wallet = new Wallet(hexlify(randomBytes(32)));
  await start(1);
  await sign(username, wallet, "cadastro", 201);
  await stop(1);
  // O Cadastro está fechado e o único banco acessado é o fixture temporário.
  const h2 = execFileSync("jar", ["tf", jars[1]], {encoding:"utf8"}).split("\n")
    .find(entry => /^BOOT-INF\/lib\/h2-[\d.]+\.jar$/.test(entry));
  assert(h2, "driver H2 no JAR de Cadastro");
  execFileSync("jar", ["xf", jars[1], h2], {cwd: tmp});
  execFileSync("java", ["-cp", path.join(tmp,h2), "org.h2.tools.Shell",
    "-url", envs[1].DATABASE_URL + ";IFEXISTS=TRUE", "-user", "sa", "-password", "", "-sql",
    `INSERT INTO founding_account SELECT 1,id FROM accounts WHERE username='${username}'`], {stdio:"ignore"});
  await start(1);
  return sign(username, wallet, "login");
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
  const wallet=new Wallet(hexlify(randomBytes(32)));
  await sign(name,wallet,"cadastro",201);
  return sign(name,wallet,"login");
}
const editorial=(p,token,body,status)=>api(0,"/api/editorial"+p,{token,body,method:body?"POST":"GET",status});
const candidate=name=>({name,bio:"Demonstração IFBA",areas:["bitcoin"],payment:"LATER",commitment:true,specialty:"Bitcoin",sources:"Fontes primárias",opinion:"Distinguir evidências",sample:"## Notas"});
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY1sAAAAASUVORK5CYII=", "base64");
async function upload(token, name, bytes=png, status=200) {
  const body = new FormData();
  body.set("file",new Blob([bytes], {type:"image/png"}),name);
  const headers = token ? {Authorization:"Bearer "+token} : {};
  const response = await fetch(url(0)+"/api/editorial/media", {method:"POST", body, headers, signal:AbortSignal.timeout(10000)});
  assert.equal(response.status,status,"upload de "+name);
  return status===200 ? response.json() : null;
}
async function assertImage(route,status,token) {
  const headers = token ? {Authorization:"Bearer "+token} : {};
  const response = await fetch(url(0)+route,{headers,signal:AbortSignal.timeout(6000)});
  assert.equal(response.status,status,route);
  if(status===200) {
    assert.equal(response.headers.get("content-type"),"image/png");
    assert.equal(response.headers.get("x-content-type-options"),"nosniff");
    assert.equal(response.headers.get("cache-control"),"no-store");
    assert.deepEqual(Buffer.from(await response.arrayBuffer()).subarray(0,8),png.subarray(0,8));
  }
}
async function testProfiles(member, token, admin) {
  const update = (id, body, auth=token, status=200) => api(0,`/api/editorial/authors/${id}/profile`,
    {token:auth,method:"PUT",body,status});
  const profile = {name:"Colunista da Curia", biography:"Biografia de ensaio acadêmico",
    website:"https://example.org/", avatarBase64:png.toString("base64")};
  await update("arthur",profile,token,403);
  await update(member.authorId,{...profile,name:"Arthur Sandes"},token,409);
  const edited = await update(member.authorId, profile);
  assert.equal(edited.id,member.authorId);
  assert.equal(edited.bio,profile.biography);
  await assertImage(edited.avatar,200);
  await update("arthur",profile,admin,409);
  assert.equal((await editorial("/me", token)).publicName, profile.name);
  assert.equal((await api(0,"/api/posts/celular-velho-cold-wallet")).authorId,"arthur");
  await waitFor(async()=>{
    const json=await fs.readFile(path.join(tmp,"documents/authors.json"),"utf8").catch(()=>null);
    return json && JSON.parse(json).authors.some(a=>a.id===member.authorId && a.name===profile.name && a.avatar===edited.avatar);
  }, "exportação authors.json atualizada");
}
async function testRevision(draft, token, admin, body, original, canonical, individual) {
  const revision = `/api/editorial/articles/${draft.id}/revision`;
  const getPost = () => api(0,"/api/posts/"+draft.slug);
  await api(0,revision,{status:401});
  await api(0,revision,{token:admin,status:403});
  const base = await api(0,revision,{token});
  const replacement = await upload(token,"Imagem da revisão.png");
  const corrected = {...body,title:"Caderno de Bitcoin revisado",markdown:`## Correção\n\n![Atualizada](${replacement.url})`,
    version:base.version,reviewVersion:base.reviewVersion};
  const attempts = await Promise.all(Array.from({length:2},()=>fetch(url(0)+revision,{
    method:"PUT",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
    body:JSON.stringify(corrected),signal:AbortSignal.timeout(6000)
  })));
  assert.deepEqual(attempts.map(response=>response.status).sort(),[200,409]);
  assert.equal((await getPost()).title,body.title);
  await assertImage(replacement.url,404);
  await stop(0);
  await start(0);
  const saved = await api(0,revision,{token});
  assert.equal(saved.markdown,corrected.markdown);
  assert.equal((await getPost()).markdown,body.markdown);
  const version = {version:saved.version,reviewVersion:saved.reviewVersion};
  await api(0,revision+"/publish",{token,method:"POST",body:{...version,reviewVersion:0},status:409});
  const after = await api(0,revision+"/publish",{token,method:"POST",body:version});
  assert.equal(after.id,base.id);
  assert.equal(after.slug,base.slug);
  assert.equal(after.authorId,base.authorId);
  assert.equal(after.version,base.version+1);
  assert.equal((await getPost()).title,corrected.title);
  await assertImage(original.url,404);
  await assertImage(replacement.url,200);
  const shares = await api(2,"/api/compartilhamentos/meus",{token});
  assert(shares.some(share=>share.id===canonical.id && share.totalViews===1));
  const history = await api(0,`/api/editorial/articles/${draft.id}/history`,{token});
  assert(history.some(item=>item.version===base.version && item.markdown===body.markdown));
  assert.equal(history[0].markdown,corrected.markdown);
  await waitFor(async()=> {
    const markdown = await fs.readFile(individual+".md","utf8");
    const article = JSON.parse(await fs.readFile(individual+".json","utf8"));
    const catalog = JSON.parse(await fs.readFile(path.join(tmp,"documents/posts.json"),"utf8"));
    return markdown.includes(replacement.url) && article.version===after.version &&
      catalog.posts.some(post=>post.id===after.id && post.version===after.version);
  },"exportação da revisão");
  return replacement;
}
async function main(){
  await setup();
  const [{token:admin}]=await Promise.all([academicAdministrator(),start(0),start(2)]);
  assert.equal((await editorial("/me",admin)).rank,"IMPERATOR");
  assert.equal((await api(0,"/api/posts/celular-velho-cold-wallet")).id,"p014");
  const edict=await editorial("/admin/notices",admin,{title:"Admissão acadêmica",purpose:"Colunistas",criteria:"Fontes",modalities:"Examen e convite",commitments:"Integridade",areas:["bitcoin"],open:true});
  const joao=await register("Joãozinho33".normalize("NFD").replace(/\p{M}/gu,""));
  const normalized=await sign(" JOAOZINHO33 ",new Wallet(hexlify(randomBytes(32))),"cadastro",409);
  assert(normalized);
  assert.equal((await editorial("/me",joao.token)).rank,"CIVIS");
  await editorial("/media/mine",joao.token,null,403);
  await editorial("/admin/applications",joao.token,null,403);
  const app=await editorial("/admission/applications",joao.token,{...candidate("Joãozinho33"),noticeId:edict.id});
  assert((await editorial("/admin/applications",admin)).some(a=>a.id===app.id));
  await editorial("/admin/applications/"+app.id+"/approve",admin,{areas:["bitcoin"]});
  const member=await editorial("/me",joao.token);assert.equal(member.rank,"CENTURIO");
  await testProfiles(member, joao.token, admin);
  await editorial("/admin/invites",joao.token,{areas:["bitcoin"]},403);
  const cover = await upload(joao.token, "Capa.png");
  const inline = await upload(joao.token, "Interna.png");
  const example = await upload(joao.token, "Exemplo privado.png");
  await upload(joao.token, "invalida.png", "<svg onload='throw 1'/>", 400);
  await upload(joao.token, "acima-do-limite.png", Buffer.alloc(2 * 1024 * 1024 + 1), 413);
  await upload(null, "anonima.png", png, 401);
  assert.deepEqual((await editorial("/media/mine", joao.token)).map(media=>media.id).sort(),
    [cover.id, inline.id, example.id].sort());
  assert.deepEqual(await editorial("/media/mine", admin), []);
  await editorial("/media/mine", null, null, 401);
  await assertImage(cover.url, 404);
  await assertImage(cover.url + "/draft", 401);
  await assertImage(cover.url + "/draft", 404, admin);
  await assertImage(cover.url + "/draft", 200, joao.token);
  const markdown = `## Fontes verificadas\n\n![Interna](${inline.url})\n\n\`\`\`md\n![Exemplo](${example.url})\n\`\`\`\n\n${example.url}`;
  const body={title:"Caderno de Bitcoin",excerpt:"Verificação editorial",coverImage:cover.url,markdown,area:"bitcoin",category:"noticias",tags:["TagNova","TAGNOVA"]};
  await editorial("/articles",joao.token,{...body,authorId:"imperivm"},403);
  await editorial("/articles",admin,body,403);
  const draft=await editorial("/articles",joao.token,body);
  assert.equal((await editorial("/articles/"+draft.id,joao.token)).markdown, markdown);
  await api(0,"/api/posts/"+draft.slug,{status:404});
  await editorial("/articles/"+draft.id+"/publish",joao.token,{});
  assert.equal((await api(0,"/api/posts/"+draft.slug)).authorId,member.authorId);
  await assertImage(cover.url, 200);
  await assertImage(inline.url, 200);
  await assertImage(example.url, 404);
  assert((await editorial("/tags")).includes("TagNova"));
  const share=(slug,token,parentId)=>api(2,"/api/compartilhamentos",{method:"POST",token,body:{slug,parentId}});
  const root=await share(draft.slug,joao.token);const kid=await share(draft.slug,admin,root.id);
  const view=()=>api(2,"/api/compartilhamentos/"+kid.id+"/views",{method:"POST",body:{slug:draft.slug,visitorId}});
  const visitorId=randomUUID();assert((await view()).counted);assert(!(await view()).counted);
  const stats=(await api(2,"/api/compartilhamentos/meus",{token:joao.token})).find(s=>s.id===root.id);
  assert.equal(stats.views,0);assert.equal(stats.totalViews,1);
  const historical=await share("imperio-bitcoin-em-desenvolvimento",admin);assert.equal(historical.parentId,null);
  const individual = path.join(tmp,"documents/posts/noticias",draft.slug);
  await waitFor(async()=> {
    const [markdown,article,catalog] = await Promise.all([individual+".md",individual+".json",path.join(tmp,"documents/posts.json")]
      .map(file=>fs.readFile(file,"utf8").catch(()=>null)));
    return markdown?.includes(inline.url) && article && JSON.parse(article).coverImage===cover.url &&
      catalog && JSON.parse(catalog).posts.some(post=>post.slug===draft.slug && post.coverImage===cover.url);
  },"exportações do artigo ilustrado");
  const people=await Promise.all(["civis_1","civis_2"].map(register));const invite=await editorial("/admin/invites",admin,{areas:["bitcoin"]});
  const results=await Promise.all(people.map(async person=>(await fetch(url(0)+"/api/editorial/admission/invites/redeem",{method:"POST",headers:{Authorization:"Bearer "+person.token,"Content-Type":"application/json"},body:JSON.stringify({...candidate(person.account.username),code:invite.code})})).status));
  assert.deepEqual(results.sort(),[200,409]);
  // O produtor reinicia antes do consumidor. Nesse momento todo evento ainda precisa estar no outbox.
  await stop(0);
  await start(0);
  assert.equal((await api(0,"/api/posts/"+draft.slug)).id,draft.id);
  await start(3);
  await waitFor(async()=>{
    const notices = await api(3,"/api/notificacoes",{token:joao.token});
    return notices.some(n=>n.type==="ARTICLE_PUBLISHED") && notices.some(n=>n.type==="ADMISSION_APPROVED");
  },"reentrega de eventos");
  await waitFor(async()=>(await api(3,"/api/notificacoes",{token:admin})).some(n=>n.shareId===kid.id),"notificação SCAR");
  for(const i of [0,1,2,3]){await stop(i);if(i===1){
    await editorial("/me",joao.token,null,503);
    assert.equal((await api(0,"/api/posts/"+draft.slug)).slug,draft.slug);
  } await start(i);}
  assert.equal((await editorial("/me",joao.token)).rank,"CENTURIO");
  assert.equal((await share("imperio-bitcoin-em-desenvolvimento",admin)).id,historical.id);
  assert.equal((await api(0,"/api/posts/"+draft.slug)).slug,draft.slug);
  assert.equal((await api(3,"/api/notificacoes",{token:joao.token})).filter(n=>n.type==="ARTICLE_PUBLISHED").length,1);
  await assertImage(cover.url, 200);
  await assertImage(inline.url, 200);
  const revisedImage = await testRevision(draft,joao.token,admin,body,inline,root,individual);
  await editorial("/articles/"+draft.id+"/archive",joao.token,{});
  await assertImage(cover.url, 404);
  await assertImage(inline.url, 404);
  await assertImage(revisedImage.url, 404);
  await assertImage(inline.url+"/draft", 200, joao.token);
  console.log("PASS · REST, perfis, Tabularium, Revisio, SCAR, outbox e reinícios de JVMs");
  if (process.env.PLAYWRIGHT_MODULE) await browserTest(joao.token,member.authorId);
  else await api(1,"/api/auth/logout",{method:"POST",token:joao.token});
  await editorial("/me",joao.token,null,401);
  console.log("PASS · REST real, admissão, perfis, mídia, publicação, SCAR, concorrência, recuperação e reinícios");
}
main().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(async()=>{
  await Promise.all([...running.keys()].map(stop));
  if(tmp)await fs.rm(tmp,{recursive:true,force:true});
});
