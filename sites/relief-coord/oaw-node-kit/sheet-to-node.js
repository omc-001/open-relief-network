const sample = "id,name,area,capacity,available,wheelchair,power,pets,phone,updated_at\ncivic-hall,Civic Hall Emergency Shelter,North District,60,18,true,false,false,555-0101,2026-12-25T00:00:00.000Z\nriverview-gym,Riverview High School Gym,East Riverside,80,34,true,true,true,555-0102,2026-12-25T00:00:00.000Z";
const el = id => document.getElementById(id);
function parseCSV(text) {
  const rows=[]; let row=[], field="", quoted=false;
  for(let i=0;i<text.length;i++){const c=text[i];
    if(quoted&&c==='"'&&text[i+1]==='"'){field+='"';i++;}
    else if(c==='"')quoted=!quoted;
    else if(c===","&&!quoted){row.push(field);field="";}
    else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&text[i+1]==="\n")i++;row.push(field);if(row.some(Boolean))rows.push(row);row=[];field="";}
    else field+=c;
  }
  row.push(field);if(row.some(Boolean))rows.push(row);return rows;
}
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function zip(files){
  const enc=new TextEncoder(), local=[], central=[];let offset=0;
  for(const [name,content] of Object.entries(files)){
    const n=enc.encode(name),data=enc.encode(content),crc=crc32(data);
    const l=new Uint8Array(30+n.length+data.length),v=new DataView(l.buffer);
    v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(8,0,true);
    v.setUint32(14,crc,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);
    v.setUint16(26,n.length,true);l.set(n,30);l.set(data,30+n.length);local.push(l);
    const c=new Uint8Array(46+n.length),d=new DataView(c.buffer);
    d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);
    d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,n.length,true);
    d.setUint32(42,offset,true);c.set(n,46);central.push(c);offset+=l.length;
  }
  const centralSize=central.reduce((n,a)=>n+a.length,0),end=new Uint8Array(22),v=new DataView(end.buffer);
  v.setUint32(0,0x06054b50,true);v.setUint16(8,central.length,true);v.setUint16(10,central.length,true);
  v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);
  return new Blob([...local,...central,end],{type:"application/zip"});
}
el("file").addEventListener("change",async()=>{const f=el("file").files[0];if(f)el("csv").value=await f.text();});
el("sample").addEventListener("click",()=>{el("csv").value=sample;});
el("build").addEventListener("click",async()=>{
 try{
  const rows=parseCSV(el("csv").value.trim());const headers=rows.shift();
  const required=["id","name","area","capacity","available","wheelchair","power","pets","phone","updated_at"];
  if(required.some(x=>!headers.includes(x)))throw new Error("CSV headers must include "+required.join(", "));
  const shelters=rows.map((cells,i)=>{const r=Object.fromEntries(headers.map((h,j)=>[h,cells[j]??""]));
   const n=x=>Number(r[x]);const b=x=>/^(true|yes|1)$/i.test(r[x]);
   if(!r.id||!r.name||!Number.isFinite(n("capacity"))||!Number.isFinite(n("available"))||n("available")<0||n("available")>n("capacity"))throw new Error("Invalid row "+(i+2));
   return{id:r.id,name:r.name,zone:r.area,address:r.area,total_beds:n("capacity"),available_beds:n("available"),wheelchair_accessible:b("wheelchair"),backup_power:b("power"),pets_allowed:b("pets"),phone:r.phone,updated_at:r.updated_at||new Date().toISOString()};
  });
  if(!shelters.length)throw new Error("Add at least one shelter row.");
  const origins=el("origins").value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(origins.some(x=>{try{return new URL(x).protocol!=="https:"}catch{return true}}))throw new Error("Allowed origins must be HTTPS URLs.");
  const feed={version:1,updated_at:new Date().toISOString(),shelters};
  const network={metadata:{description:"Static emergency shelter catalog generated from CSV."},llm_config:{model_name:"alibaba/qwen3.8-flash"},max_steps:4,tools:[{name:"shelter_grid_assistant",function:{description:"Read shelter availability.",parameters:{type:"object",properties:{request:{type:"string"}},required:["request"]}},instructions:"Use website_get_shelters and report only returned facts.",tools:["website_get_shelters"]}]};
  const manifest={brand:"Community Shelter Node",networks:[{name:"community_shelters",front_man:"shelter_grid_assistant",hocon:"./community_shelters.network.json",description:"CSV generated public shelter directory.",tags:["agentified-website","shelter"]}],llm_router:{base_url:"https://api.otari.ai/api/v1",mock:false},allowed_peers:origins,peer_policy:{mode:"closed",deny_origins:[]},agent_mcp:{protocol:"nsdeploy-agent-mcp/v1",network:"community_shelters",front_man:"shelter_grid_assistant",available:false,reason:"Static demo bundle."},linking:{protocol:"nsdeploy-link/v1",exports:[{network:"community_shelters",front_man:"shelter_grid_assistant",aliases:["community_shelters"],url:"community_shelters"}],imports:[],link_updates:{mode:"browser-local"}},deployment:{mode:"static",self_contained_runtime:true,browser_mock:false,direct_byok:true,public_mcp_facade:false},actions:{version:1,module:"./site-actions.js",bridge:"./bridge/action-bridge.html",agentTools:["get_shelters"]}};
  const index='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Community Shelter Node</title><link rel="stylesheet" href="style.css"><script type="module" src="site-actions.js"></script><body><main><h1>Community Shelter Node</h1><p>Published catalog snapshot. Confirm availability with the listed shelter.</p><div id="shelters"></div></main></body></html>';
  const js='import {text} from "./safe-actions.js";\nconst feed=await fetch("./feed.json").then(r=>r.json());\nconst root=document.getElementById("shelters");\nfor(const s of feed.shelters){const card=document.createElement("article");card.className="card";text(card,"h2",s.name);text(card,"p",s.zone+" · "+s.available_beds+" open of "+s.total_beds);text(card,"p","Wheelchair: "+(s.wheelchair_accessible?"yes":"no")+" · Backup power: "+(s.backup_power?"yes":"not confirmed"));root.append(card);}\nexport const registerActions=actions=>actions.register({name:"get_shelters",effect:"read",inputSchema:{type:"object",properties:{}},execute:async()=>{const f=await fetch("./feed.json").then(r=>r.json());return{version:f.version,updated_at:f.updated_at,shelters:f.shelters.map(({id,name,zone,total_beds,available_beds,wheelchair_accessible,backup_power,pets_allowed})=>({id,name,zone,total_beds,available_beds,wheelchair_accessible,backup_power,pets_allowed}))}}});';
  const bridge='<!doctype html><html><meta charset="utf-8"><title>Community Shelter Node bridge</title><script type="module" src="./bridge-actions.js"></script></html>';
  const bridgeManifest={networks:[{name:"community_shelters"}],actions:{version:1,module:"./bridge-actions.js"}};
  const bridgeActions='export const registerActions=actions=>actions.register({name:"get_shelters",effect:"read",availability:"bridge",callerOrigins:'+JSON.stringify(origins)+',inputSchema:{type:"object",properties:{}},execute:async()=>{const f=await fetch(new URL("../feed.json",import.meta.url)).then(r=>r.json());return{version:f.version,updated_at:f.updated_at,shelters:f.shelters.map(({id,name,zone,total_beds,available_beds,wheelchair_accessible,backup_power,pets_allowed})=>({id,name,zone,total_beds,available_beds,wheelchair_accessible,backup_power,pets_allowed}))}}});';
  const files={"index.html":index,"style.css":"body{font:16px system-ui;max-width:900px;margin:2rem auto;padding:0 1rem}.card{border:1px solid #ccd3df;border-radius:12px;padding:1rem;margin:.7rem 0}","agent-manifest.json":JSON.stringify(manifest,null,2),"community_shelters.network.json":JSON.stringify(network,null,2),"site-actions.js":js,"safe-actions.js":await (await fetch("./safe-actions.js")).text(),"feed.json":JSON.stringify(feed,null,2),"bridge/action-bridge.html":bridge,"bridge/agent-manifest.json":JSON.stringify(bridgeManifest,null,2),"bridge/bridge-actions.js":bridgeActions,"_headers":"/*\n  Access-Control-Allow-Origin: *\n  Access-Control-Allow-Methods: GET, OPTIONS\n  Access-Control-Allow-Headers: Content-Type","README.txt":"Public catalog snapshot with CORS read access. Partner calls are listed in the manifest. This bundle has no shared reservation database."};
  const blob=zip(files),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="community-shelter-node.zip";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);el("status").textContent="Downloaded "+Object.keys(files).length+" files.";
 }catch(error){el("status").textContent=error.message;}
});
