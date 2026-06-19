
const STATUSES=[["unknown","⬜","Pas encore"],["seen","👀","Vue"],["progress","🔄","Progression"],["known","✅","Connue"],["mastered","⭐","Maîtrisée"]];
let progress=JSON.parse(localStorage.getItem("botadexProgressV20")||localStorage.getItem("botadexProgressV4")||"{}");
let notes=JSON.parse(localStorage.getItem("botadexNotesV20")||localStorage.getItem("botadexNotesV4")||"{}");
let surveys=JSON.parse(localStorage.getItem("botadexSurveysV20")||"[]");
let learning=JSON.parse(localStorage.getItem("botadexLearningV20")||"{}");
let db=null, visibleLimit=80, deferredPrompt=null;

window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;installBtn.hidden=false});
installBtn.onclick=()=>{if(deferredPrompt)deferredPrompt.prompt()};

function saveAll(){localStorage.setItem("botadexProgressV20",JSON.stringify(progress));localStorage.setItem("botadexNotesV20",JSON.stringify(notes));localStorage.setItem("botadexSurveysV20",JSON.stringify(surveys));localStorage.setItem("botadexLearningV20",JSON.stringify(learning))}
function statusOf(id){return progress[id]?.status||"unknown"}
function setStatus(id,s){progress[id]=progress[id]||{};progress[id].status=s;saveAll();renderAll()}
function em(id){return STATUSES.find(x=>x[0]===statusOf(id))?.[1]||"⬜"}
function levelName(n){if(n>=1000)return"Experte";if(n>=700)return"Solide terrain";if(n>=450)return"BE junior";if(n>=250)return"Terrain";if(n>=100)return"Naturaliste";return"Débutante"}

function openDB(){return new Promise((res,rej)=>{let r=indexedDB.open("botadexPhotosV20",1);r.onupgradeneeded=e=>e.target.result.createObjectStore("photos");r.onsuccess=e=>{db=e.target.result;res()};r.onerror=rej})}
function putPhoto(k,d){return new Promise(res=>{let tx=db.transaction("photos","readwrite");tx.objectStore("photos").put(d,k);tx.oncomplete=res})}
function getPhoto(k){return new Promise(res=>{let tx=db.transaction("photos","readonly");let r=tx.objectStore("photos").get(k);r.onsuccess=()=>res(r.result||"")})}
function resize(file){return new Promise(resolve=>{let img=new Image(),rd=new FileReader();rd.onload=e=>{img.onload=()=>{let c=document.createElement("canvas"),max=1200,sc=Math.min(1,max/Math.max(img.width,img.height));c.width=img.width*sc;c.height=img.height*sc;c.getContext("2d").drawImage(img,0,0,c.width,c.height);resolve(c.toDataURL("image/jpeg",.8))};img.src=e.target.result};rd.readAsDataURL(file)})}

function showScreen(id){document.querySelectorAll(".screen,.nav button").forEach(x=>x.classList.remove("active"));document.getElementById(id)?.classList.add("active");document.querySelector(`[data-screen="${id}"]`)?.classList.add("active");scrollTo({top:0,behavior:"smooth"})}
document.querySelectorAll(".nav button").forEach(b=>b.onclick=()=>showScreen(b.dataset.screen));

function stats(){let seen=PLANTS.filter(p=>["seen","progress","known","mastered"].includes(statusOf(p.id))).length, known=PLANTS.filter(p=>["known","mastered"].includes(statusOf(p.id))).length, master=PLANTS.filter(p=>statusOf(p.id)==="mastered").length;stTotal.textContent=PLANTS.length;stSeen.textContent=seen;stKnown.textContent=known;stMaster.textContent=master;levelName.textContent=levelName(known);levelText.textContent=`${known} / 1000 plantes connues`;levelBar.style.width=Math.min(100,known/1000*100)+"%";coachText.textContent=`${known} plantes connues. Objectif du jour : 10 minutes de défi + 5 minutes de comparaison + 5 minutes terrain.`}

function families(){let fam=[...new Set(PLANTS.map(p=>p.family).filter(Boolean))].sort();familyFilter.innerHTML='<option value="">Toutes familles</option>'+fam.map(f=>`<option>${f}</option>`).join("")}
function quickFilter(q){search.value=q;showScreen("explore");visibleLimit=80;renderList()}
function plantText(p){return `${p.fr} ${p.latin} ${p.family} ${p.habitat} ${(p.tags||[]).join(" ")} ${p.special||""} ${p.eunis||""} ${p.phytosociology||""}`.toLowerCase()}
function filtered(){let q=search.value.toLowerCase(), fam=familyFilter.value, st=statusFilter.value;return PLANTS.filter(p=>(!q||plantText(p).includes(q))&&(!fam||p.family===fam)&&(!st||statusOf(p.id)===st))}
function renderList(){let pool=filtered(), list=pool.slice(0,visibleLimit);plantList.innerHTML=list.map(p=>`<article class="plant ${p.special||''}"><div class="thumb" id="thumb-${p.id}">🌿</div><h3>${p.id}. ${p.fr}</h3><div class="latin">${p.latin}</div><div class="badges"><span class="badge">${p.family}</span>${p.special==='protected'?'<span class="badge prot">protégée</span>':''}${p.special==='invasive'?'<span class="badge inv">invasive</span>':''}${(p.tags||[]).slice(0,3).map(t=>`<span class="badge">${t}</span>`).join("")}</div><p>${p.short||""}</p><div class="status">${STATUSES.map(([s,e,l])=>`<button class="${statusOf(p.id)===s?'selected':''}" onclick="setStatus(${p.id},'${s}')">${e}</button>`).join("")}</div><button class="detail" onclick="openPlant(${p.id})">Fiche / photos / notes</button></article>`).join("");if(pool.length>visibleLimit)plantList.innerHTML+=`<button class="load-more" onclick="visibleLimit+=80;renderList()">Afficher plus (${visibleLimit}/${pool.length})</button>`;requestAnimationFrame(loadThumbs)}
async function loadThumbs(){if(!db)return;for(const el of [...document.querySelectorAll('[id^="thumb-"]')].slice(0,120)){let id=el.id.replace("thumb-",""),ph=await getPhoto(`p${id}-1`);if(ph)el.innerHTML=`<img src="${ph}">`}}
search.oninput=debounce(()=>{visibleLimit=80;renderList()},150);familyFilter.onchange=renderList;statusFilter.onchange=renderList;
function debounce(fn,d){let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),d)}}

async function openPlant(id){let p=PLANTS.find(x=>x.id===id), ph=[];for(let i=1;i<=6;i++)ph.push(await getPhoto(`p${id}-${i}`));modalContent.innerHTML=`<h2>${p.fr}</h2><p class="latin">${p.latin}</p><p><b>Famille :</b> ${p.family}</p><div class="photo-grid">${ph.map((x,i)=>`<div class="photo-box"><b>Photo ${i+1}</b>${x?`<img src="${x}">`:"<p>Aucune photo</p>"}<input type="file" accept="image/*" onchange="savePlantPhoto(${id},${i+1},this.files[0])"></div>`).join("")}</div><div class="result"><b>Critères :</b> ${p.criteria}<br><b>Confusions :</b> ${p.confusions}<br><b>Habitat :</b> ${p.habitat}<br><b>EUNIS :</b> ${p.eunis}<br><b>Phyto :</b> ${p.phytosociology}<br><b>Statut :</b> ${p.status}</div><h3>Commentaires personnels</h3><textarea oninput="notes[${id}]=this.value;saveAll()">${notes[id]||""}</textarea>`;modal.showModal()}
async function savePlantPhoto(id,n,file){if(!file)return;let data=await resize(file);await putPhoto(`p${id}-${n}`,data);openPlant(id);renderList()}

function safePool(){return PLANTS.filter(p=>p.fr&&p.latin&&!String(p.fr).toLowerCase().startsWith("taxon régional"))}
function startChallenge(){let pool=safePool(),p=pool[Math.floor(Math.random()*pool.length)],m=["family","habitat","enjeu","eunis"][Math.floor(Math.random()*4)],correct,opts,q;if(m==="family"){q=`Famille de ${p.fr} ?`;correct=p.family;opts=pool.map(x=>x.family)}else if(m==="habitat"){q=`Milieu principal de ${p.fr} ?`;correct=p.habitat;opts=pool.map(x=>x.habitat)}else if(m==="enjeu"){q=`Attention écologique/réglementaire pour ${p.fr} ?`;correct=p.special==="invasive"?"Invasive/à surveiller":p.special==="protected"?"Protégée/patrimoniale à vérifier":"Statut à vérifier";opts=[correct,"Toujours sans enjeu","Toujours protégée nationale","Toujours Natura 2000"]}else{q=`Bon raisonnement EUNIS pour ${p.fr} ?`;correct=p.eunis||"À préciser par habitat";opts=[correct,"1 plante = 1 code fixe","Uniquement par couleur de fleur","Aucun lien habitat"]}opts=[...new Set([correct,...opts.sort(()=>Math.random()-.5).slice(0,6)])].slice(0,4).sort(()=>Math.random()-.5);learnBox.innerHTML=`<div class="result"><h3>${q}</h3>${opts.map(o=>`<button onclick="answerChallenge(this, ${JSON.stringify(correct).replaceAll('"','&quot;')}, ${p.id})">${o}</button>`).join(" ")}</div>`}
function answerChallenge(btn,correct,id){let p=PLANTS.find(x=>x.id===id);if(btn.textContent===correct){btn.style.background="#1f5b3c";btn.style.color="white";learnBox.innerHTML+=`<p>✅ Oui. À retenir : ${p.criteria}</p>`}else{btn.style.background="#ffdede";learning.errors=learning.errors||{};learning.errors[p.family]=(learning.errors[p.family]||0)+1;saveAll();learnBox.innerHTML+=`<p>❌ Correction : ${correct}<br>${p.confusions}</p>`}}
async function startVisual(){let c=[];for(const p of safePool().slice(0,600)){let ph=await getPhoto(`p${p.id}-1`);if(ph)c.push({p,ph});if(c.length>=30)break}if(!c.length){learnBox.innerHTML="<p>Ajoute des photos 1 dans les fiches pour utiliser les flashcards visuelles.</p>";return}let it=c[Math.floor(Math.random()*c.length)];learnBox.innerHTML=`<div class="result"><img src="${it.ph}" style="max-width:100%;border-radius:18px;max-height:340px"><p>Quelle est cette plante ?</p><button onclick="learnBox.innerHTML+='<p><b>${it.p.fr}</b><br><i>${it.p.latin}</i><br>${it.p.family}</p>'">Voir réponse</button></div>`}
function renderWeakness(){let e=learning.errors||{},top=Object.entries(e).sort((a,b)=>b[1]-a[1]);learnBox.innerHTML=top.length?top.map(([k,v])=>`<span class="badge">${k} (${v})</span>`).join(""):"Pas encore assez d'erreurs enregistrées."}

function openModal(type){let h="";if(type==="sources")h=sourcesHTML();if(type==="glossary")h=glossaryHTML();if(type==="identify")h=identifyHTML();if(type==="eunis")h=eunisHTML();if(type==="phyto")h=phytoHTML();if(type==="enjeux")h=enjeuxHTML();if(type==="soils")h=soilsHTML();if(type==="cases")h=casesHTML();if(type==="compare")h=compareHTML();if(type==="path")h=pathHTML();modalContent.innerHTML=h;modal.showModal()}
function sourcesHTML(){return `<h2>Sources pro</h2><div class="modal-grid">${["DREAL Pays de la Loire : protections","CBN de Brest : invasives, rareté, listes rouges","INPN / TAXREF : référentiel taxonomique","OFB / EUNIS : habitats"].map(x=>`<div class="mini">${x}<p>À vérifier avant rapport officiel.</p></div>`).join("")}</div>`}
function glossaryHTML(){return `<h2>Glossaire illustré</h2><div class="svg-grid">${svgCard("Feuilles opposées",svgOpp(),"Deux feuilles au même nœud.")}${svgCard("Feuilles alternes",svgAlt(),"Une feuille par nœud.")}${svgCard("Ovaire supère/infère",svgOvary(),"Position de l’ovaire par rapport aux pièces florales.")}${svgCard("Ombelle/capitule",svgInflo(),"Apiaceae vs Asteraceae : repère majeur.")}</div>`}
function svgCard(t,s,d){return `<div class="mini"><h3>${t}</h3>${s}<p>${d}</p></div>`}
function svgOpp(){return `<svg viewBox="0 0 220 130"><line x1="110" y1="10" x2="110" y2="120" stroke="#1f5b3c" stroke-width="8"/><ellipse cx="75" cy="42" rx="34" ry="16" fill="#75a86b" transform="rotate(-25 75 42)"/><ellipse cx="145" cy="42" rx="34" ry="16" fill="#75a86b" transform="rotate(25 145 42)"/></svg>`}
function svgAlt(){return `<svg viewBox="0 0 220 130"><line x1="110" y1="10" x2="110" y2="120" stroke="#1f5b3c" stroke-width="8"/><ellipse cx="75" cy="35" rx="34" ry="16" fill="#75a86b" transform="rotate(-25 75 35)"/><ellipse cx="145" cy="70" rx="34" ry="16" fill="#75a86b" transform="rotate(25 145 70)"/></svg>`}
function svgOvary(){return `<svg viewBox="0 0 220 130"><circle cx="65" cy="70" r="22" fill="#f4d35e" stroke="#1f5b3c" stroke-width="4"/><line x1="30" y1="95" x2="100" y2="95" stroke="#1f5b3c" stroke-width="4"/><circle cx="160" cy="80" r="22" fill="#f4d35e" stroke="#1f5b3c" stroke-width="4"/><line x1="125" y1="50" x2="195" y2="50" stroke="#1f5b3c" stroke-width="4"/></svg>`}
function svgInflo(){return `<svg viewBox="0 0 220 130"><line x1="55" y1="110" x2="55" y2="55" stroke="#1f5b3c" stroke-width="5"/><line x1="55" y1="55" x2="25" y2="25" stroke="#1f5b3c" stroke-width="3"/><line x1="55" y1="55" x2="85" y2="25" stroke="#1f5b3c" stroke-width="3"/><circle cx="160" cy="60" r="32" fill="#f4d35e" stroke="#1f5b3c" stroke-width="4"/></svg>`}
function identifyHTML(){return `<h2>Identifier</h2><p>Coche mentalement : type, feuilles, fleurs, milieu. Utilise ensuite la recherche Botadex.</p><div class="modal-grid">${["🌳 Ligneux","🌿 Herbacée","🌾 Graminoïde","🌲 Conifère","↔️ Opposées","🔺 Tige trigone","🌼 Capitule","☂️ Ombelle","💧 Humide","🟣 Lande acide"].map(x=>`<div class="mini">${x}</div>`).join("")}</div>`}
function eunisHTML(){return `<h2>EUNIS simplifié</h2>${["E1 Pelouses sèches","E2 Prairies mésophiles","E3 Prairies humides","F4 Landes","G1 Forêts feuillues","D5 Roselières/magnocariçaies","C1 Eaux stagnantes"].map(x=>`<div class="mini"><b>${x}</b><p>Diagnostic = structure + cortège + sol + gestion.</p></div>`).join("")}`}
function phytoHTML(){return `<h2>Phyto pro</h2><div class="mini">Classe → ordre → alliance → association.<br>Ne jamais conclure sur une seule espèce : utiliser cortège + abondance + écologie.</div>`}
function enjeuxHTML(){return `<h2>Bioévaluation</h2><div class="mini"><b>Très fort</b> : protégée confirmée / habitat rare en bon état.</div><div class="mini"><b>Fort</b> : patrimoniale, ZNIEFF, habitat humide oligotrophe.</div><div class="mini"><b>Modéré</b> : habitat semi-naturel fonctionnel.</div><div class="mini"><b>Faible</b> : rudéral banal très dégradé.</div>`}
function soilsHTML(){return `<h2>Sols</h2>${["Texture","pH","Trophie","Hydromorphie","Humus","Gestion"].map(x=>`<div class="mini"><b>${x}</b><p>Relier le sol à la flore observée.</p></div>`).join("")}`}
function casesHTML(){return `<h2>Cas pratiques</h2><div class="mini"><b>Prairie humide oligotrophe</b><p>Molinia + Juncus acutiflorus + Succisa → penser Molinion, E3, enjeu potentiel fort.</p></div><div class="mini"><b>Friche nitrophile</b><p>Urtica + Artemisia + Cirsium → enjeu souvent faible/modéré mais surveiller invasives.</p></div>`}
function compareHTML(){return `<h2>Comparer deux espèces</h2><input id="ca" placeholder="Plante A"><input id="cb" placeholder="Plante B"><button onclick="doCompare()">Comparer</button><div id="comp"></div>`}
function doCompare(){let a=findPlant(ca.value),b=findPlant(cb.value);comp.innerHTML=(!a||!b)?"Introuvable":`<table><tr><th></th><th>${a.fr}</th><th>${b.fr}</th></tr><tr><td>Famille</td><td>${a.family}</td><td>${b.family}</td></tr><tr><td>Habitat</td><td>${a.habitat}</td><td>${b.habitat}</td></tr><tr><td>Critères</td><td>${a.criteria}</td><td>${b.criteria}</td></tr></table>`}
function findPlant(q){q=q.toLowerCase();return PLANTS.find(p=>p.fr.toLowerCase().includes(q)||p.latin.toLowerCase().includes(q))}
function pathHTML(){return `<h2>Parcours</h2>${["Morphologie","Grandes familles","Milieux","Groupes difficiles","EUNIS","Enjeux"].map(x=>`<div class="mini">⬜ ${x}</div>`).join("")}`}
function saveSurvey(){surveys.push({title:surveyTitle.value,text:surveyText.value,date:new Date().toISOString()});saveAll();renderSurveys()}
function renderSurveys(){surveyList.innerHTML=surveys.map(s=>`<div class="mini"><b>${s.title}</b><p>${s.text}</p></div>`).join("")}
function exportData(){exportBox.value=JSON.stringify({progress,notes,surveys,learning})}
function importData(){let o=JSON.parse(exportBox.value);progress=o.progress||{};notes=o.notes||{};surveys=o.surveys||[];learning=o.learning||{};saveAll();renderAll()}

function renderAll(){stats();renderList();renderSurveys()}
openDB().then(()=>{families();renderAll()});


// === Botadex v21 BE : échantillonnage, relevés, bioévaluation, rapport ===
function openModal(type){
  let h="";
  if(type==="sources")h=sourcesHTML();
  else if(type==="glossary")h=glossaryHTML();
  else if(type==="identify")h=identifyHTML();
  else if(type==="eunis")h=eunisHTML();
  else if(type==="phyto")h=phytoHTML();
  else if(type==="enjeux")h=enjeuxHTML();
  else if(type==="soils")h=soilsHTML();
  else if(type==="cases")h=casesHTML();
  else if(type==="compare")h=compareHTML();
  else if(type==="path")h=pathHTML();
  else if(type==="sampling")h=samplingHTML();
  else if(type==="releveGuide")h=releveGuideHTML();
  else if(type==="bioevalPro")h=bioevalProHTML();
  else if(type==="report")h=reportHTML();
  modalContent.innerHTML=h;
  modal.showModal();
}
function samplingHTML(){
return `<h2>📐 Échantillonnage floristique</h2>
<p>Choisis la méthode selon l’objectif, l’homogénéité, le gradient écologique, la surface et le niveau de preuve attendu.</p>
<div class="decision-tree">Site homogène ?
├─ Oui
│  ├─ Diagnostic habitat / phyto → relevé phytosociologique
│  ├─ Suivi quantitatif → quadrats / placettes permanentes
│  └─ Liste simple → prospection libre
└─ Non
   ├─ Gradient humidité / salinité / topographie → transect
   ├─ Mosaïque d’habitats → échantillonnage stratifié
   └─ Espèce rare/protégée ciblée → prospection ciblée</div>

<div class="method-card"><h3>Relevé phytosociologique</h3><p><b>Pour :</b> EUNIS, syntaxon, diagnostic habitat, bioévaluation.</p><p><b>Application :</b> station homogène, surface minimale, liste complète espèces + Braun-Blanquet.</p><p><b>Surfaces repères :</b> pelouse 4–16 m² ; prairie 16–25 m² ; mégaphorbiaie 25–50 m² ; lande 25–100 m² ; forêt 100–400 m².</p><p><b>Erreur junior :</b> mélanger deux habitats dans un même relevé.</p></div>
<div class="method-card"><h3>Quadrats</h3><p><b>Pour :</b> suivi, comparaison, statistiques.</p><p><b>Application :</b> carrés fixes ou aléatoires, recouvrement/densité par espèce.</p><p><b>Quand :</b> végétation basse, protocole répétable, suivi de restauration.</p></div>
<div class="method-card"><h3>Transect</h3><p><b>Pour :</b> gradients écologiques.</p><p><b>Application :</b> ligne perpendiculaire au gradient, points ou quadrats réguliers.</p><p><b>Exemples :</b> mare → berge → prairie ; dune mobile → dune fixée ; bas de pente → haut de pente.</p></div>
<div class="method-card"><h3>Échantillonnage stratifié</h3><p><b>Pour :</b> grand site hétérogène.</p><p><b>Application :</b> découper en unités homogènes : prairie, haie, mare, friche, boisement. Relever chaque strate.</p></div>
<div class="method-card"><h3>Prospection ciblée</h3><p><b>Pour :</b> espèces protégées, patrimoniales, invasives.</p><p><b>Application :</b> chercher les micro-habitats favorables, noter stations, effectifs, menaces, photos.</p></div>`;
}
function releveGuideHTML(){
return `<h2>🌿 Relevé floristique guidé</h2>
<div class="be-form">
<label>ID station</label><input id="rg_id" placeholder="R12">
<label>Contexte / localisation</label><input id="rg_loc" placeholder="Prairie humide en dépression bocagère">
<label>Surface</label><input id="rg_surf" placeholder="25 m²">
<label>Sol / hydrologie</label><input id="rg_sol" placeholder="hydromorphe, acide, oligotrophe">
<label>Gestion / pressions</label><input id="rg_press" placeholder="fauche tardive, fermeture légère">
<label>Strates (%)</label><input id="rg_strates" placeholder="Arborée 0 / Arbustive 5 / Herbacée 95 / Muscinale 20">
<label>Espèces + Braun-Blanquet</label><textarea id="rg_sp" placeholder="Molinia caerulea : 3
Juncus acutiflorus : 2
Succisa pratensis : 1
Carex panicea : +"></textarea>
</div>
<h3>Rappel Braun-Blanquet</h3><div class="bb-grid">
<div class="bb"><b>r</b><br>1-2 ind.</div><div class="bb"><b>+</b><br>rare</div><div class="bb"><b>1</b><br>&lt;5%</div><div class="bb"><b>2</b><br>5-25%</div><div class="bb"><b>3</b><br>25-50%</div><div class="bb"><b>4</b><br>50-75%</div><div class="bb"><b>5</b><br>75-100%</div></div>
<button onclick="generateReleveText()">Générer diagnostic</button>
<div id="rg_out" class="report-box"></div>`;
}
function generateReleveText(){
 const id=rg_id.value||"Rxx", loc=rg_loc.value||"[localisation]", surf=rg_surf.value||"[surface]", sol=rg_sol.value||"[sol/hydrologie]", press=rg_press.value||"[pressions]", str=rg_strates.value||"[strates]", sp=rg_sp.value||"[espèces]";
 rg_out.textContent=`Relevé ${id} — ${loc}

Surface : ${surf}
Conditions stationnelles : ${sol}
Strates : ${str}

Cortège relevé :
${sp}

Interprétation :
Le relevé met en évidence un cortège à interpréter en croisant la dominance des espèces, l’hydrologie, la trophie et la gestion. Le rattachement EUNIS et phytosociologique doit être proposé à partir du cortège complet, et non d’une seule espèce.

Pressions / état de conservation :
${press}

À vérifier :
- espèces protégées/patrimoniales/invasives ;
- typicité du cortège ;
- intégrité écologique ;
- connexion au réseau d’habitats.`;
}
function bioevalProHTML(){
return `<h2>📊 Bioévaluation Pro BE</h2>
<p>Score pédagogique : il aide à raisonner, mais ne remplace pas l’expertise ni les sources officielles.</p>
<div class="score-row"><span>Patrimonialité espèces</span><input id="be_pat" type="number" min="0" max="5" value="0"></div>
<div class="score-row"><span>Protection réglementaire</span><input id="be_prot" type="number" min="0" max="5" value="0"></div>
<div class="score-row"><span>Valeur habitat / Natura 2000 potentiel</span><input id="be_hab" type="number" min="0" max="5" value="0"></div>
<div class="score-row"><span>Typicité phytosociologique</span><input id="be_typ" type="number" min="0" max="4" value="0"></div>
<div class="score-row"><span>Intégrité / état conservation</span><input id="be_int" type="number" min="0" max="4" value="0"></div>
<div class="score-row"><span>Fonctionnalité écologique</span><input id="be_fun" type="number" min="0" max="3" value="0"></div>
<div class="score-row"><span>Connectivité</span><input id="be_con" type="number" min="0" max="3" value="0"></div>
<div class="score-row"><span>Pressions/dégradation à retrancher</span><input id="be_deg" type="number" min="0" max="5" value="0"></div>
<button onclick="calcBioeval()">Calculer</button>
<div id="be_out" class="report-box"></div>`;
}
function calcBioeval(){
 const vals=["pat","prot","hab","typ","int","fun","con"].map(x=>Number(document.getElementById("be_"+x).value||0));
 const deg=Number(be_deg.value||0);
 const raw=vals.reduce((a,b)=>a+b,0)-deg;
 const score=Math.max(0,Math.round(raw/29*100));
 let level="faible"; if(score>=70)level="très fort"; else if(score>=45)level="fort"; else if(score>=25)level="modéré";
 be_out.textContent=`Score : ${score}/100
Enjeu pressenti : ${level.toUpperCase()}

Lecture technique :
- Un enjeu fort à très fort doit être justifié par des statuts, un habitat rare/patrimonial, une bonne typicité, une fonctionnalité ou une connectivité forte.
- La dégradation peut abaisser l’enjeu patrimonial, mais n’annule pas une contrainte réglementaire.
- La présence d’invasives crée surtout un enjeu de gestion et de prévention de dispersion.

À rédiger :
La bioévaluation repose sur la patrimonialité du cortège floristique, la valeur de l’habitat, son état de conservation, sa fonctionnalité écologique et son insertion dans le réseau local.`;
}
function reportHTML(){
return `<h2>🧾 Rédaction technique rapport</h2>
<p>Modèles à adapter selon ton relevé.</p>
<div class="report-box"><b>Diagnostic habitat</b>

Le secteur étudié présente un habitat de type [habitat], caractérisé par un cortège dominé par [espèces dominantes]. Les conditions stationnelles observées indiquent un contexte [humidité / trophie / pH / gestion]. Au regard de la structure de végétation et du cortège floristique, un rattachement à [EUNIS / syntaxon] peut être proposé sous réserve de confirmation par relevé complet.</div>
<div class="report-box"><b>Bioévaluation</b>

L’enjeu écologique est évalué à [faible/modéré/fort/très fort]. Cette évaluation repose sur [patrimonialité des espèces], [valeur de l’habitat], [typicité phytosociologique], [état de conservation], [fonctionnalité] et [connectivité]. Les principales pressions identifiées sont [pressions].</div>
<div class="report-box"><b>Espèce protégée/patrimoniale</b>

La station de [espèce] a été localisée au sein de [habitat]. Les effectifs observés sont estimés à [effectif]. Les critères d’identification vérifiés sont [critères], permettant d’écarter les confusions avec [taxons proches]. L’état de conservation de la station est jugé [état], au regard de [pressions/gestion].</div>`;
}
