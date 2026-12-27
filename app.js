const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "minerads.saved.v1";
const BLOCKED = ["santander","itaú","itau","nubank","magazine luiza","magalu","mercado livre","amazon","casas bahia","americanas"];
let saved = loadSaved();
let results = [];
let visible = 30;

function loadSaved(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")}catch{return []}}
function persist(){localStorage.setItem(STORAGE_KEY,JSON.stringify(saved));renderSaved()}
function escapeHtml(value){return String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function duration(ad){
  if(!ad.firstShown) return 0;
  const start = new Date(ad.firstShown + "T00:00:00Z");
  const end = new Date((ad.lastShown || new Date().toISOString().slice(0,10)) + "T00:00:00Z");
  return Math.max(0, Math.floor((end-start)/86400000));
}
function isBlocked(ad){
  const name = String(ad.advertiserName || "").toLowerCase();
  return BLOCKED.some(term => name.includes(term));
}
function renderResults(){
  const days = Number($("days").value) || 0;
  const filtered = results.filter(ad => !isBlocked(ad) && duration(ad) >= days);
  $("results-panel").hidden = false;
  $("results-count").textContent = filtered.length + " anúncios";
  const shown = filtered.slice(0, visible);
  if(!shown.length){
    $("results-list").innerHTML = '<div class="empty"><span>⌕</span><p>Nenhum anúncio passou pelos filtros.</p><small>Tente reduzir o tempo mínimo ou usar outra palavra-chave.</small></div>';
  } else {
    $("results-list").innerHTML = shown.map((ad,index)=>{
      const image = ad.imageUrl || ad.previewUrl || (Array.isArray(ad.videoUrls) ? ad.videoUrls[0] : "");
      const title = ad.title || ad.advertiserName || "Anúncio da Meta";
      const body = ad.body || ad.description || "";
      const url = ad.adLibraryUrl || "#";
      const daysActive = duration(ad);
      return '<article class="ad-card">'+(image?'<img class="ad-image" src="'+escapeHtml(image)+'" loading="lazy" alt="Criativo do anúncio">':'<div class="ad-image ad-placeholder">MINER ADS</div>')+
        '<div class="ad-content"><div class="ad-meta"><strong>'+escapeHtml(ad.advertiserName || "Anunciante")+'</strong><span>'+(daysActive ? daysActive+" dias ativo" : "Duração indisponível")+'</span></div>'+
        '<h3>'+escapeHtml(title)+'</h3><p>'+escapeHtml(body)+'</p>'+
        '<div class="ad-actions"><a href="'+escapeHtml(url)+'" target="_blank" rel="noopener noreferrer">Ver na Meta ↗</a>'+
        '<button type="button" data-save="'+index+'">＋ Salvar</button></div></div></article>';
    }).join("");
    $("results-list").querySelectorAll("[data-save]").forEach(button=>button.addEventListener("click",()=>{
      const ad = shown[Number(button.dataset.save)];
      saved.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name:ad.advertiserName || ad.title || "Anúncio",url:ad.adLibraryUrl || "",days:duration(ad),createdAt:new Date().toISOString()});
      persist(); button.textContent="Salvo ✓"; button.disabled=true;
    }));
  }
  $("load-more").hidden = filtered.length <= visible;
}
$("days").addEventListener("input",e=>{$("days-value").textContent=e.target.value+" dias";if(results.length)renderResults()});

$("search-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const query=$("keyword").value.trim();
  if(!query)return;
  const button=e.submitter || $("search-form").querySelector('button[type="submit"]');
  button.disabled=true; button.textContent="Garimpando...";
  $("results-panel").hidden=false;
  $("results-list").innerHTML='<div class="empty"><span>⌕</span><p>Buscando anúncios na Biblioteca da Meta...</p><small>Isso pode levar alguns segundos.</small></div>';
  try{
    const response=await fetch("/api/search",{method:"POST",cache:"no-store",headers:{"content-type":"application/json"},body:JSON.stringify({query,country:$("country").value,maxResults:1000})});
    const started=await response.json();
    if(!response.ok)throw new Error(started.error || "Não foi possível iniciar a pesquisa.");
    if(!started.jobId)throw new Error("O servidor não retornou o código da pesquisa.");
    let data=null;
    const deadline=Date.now()+8*60*1000;
    while(Date.now()<deadline){
      await new Promise(resolve=>setTimeout(resolve,3000));
      const check=await fetch("/api/search/"+encodeURIComponent(started.jobId),{cache:"no-store"});
      const status=await check.json();
      if(!check.ok)throw new Error(status.error || "A coleta falhou.");
      if(status.status==="complete"){data=status;break;}
      $("results-list").innerHTML='<div class="empty"><span>⌕</span><p>Garimpando anúncios...</p><small>A coleta continua no servidor. Pode levar alguns minutos.</small></div>';
    }
    if(!data)throw new Error("A coleta ainda está demorando. Tente novamente em instantes.");
    results=data.ads || []; visible=30;
    $("results-count").textContent=(data.count || 0)+" anúncios";
    renderResults();
  }catch(error){
    $("results-list").innerHTML='<div class="empty"><span>!</span><p>'+escapeHtml(error.message)+'</p><small>O servidor precisa estar publicado e configurado com a chave do provedor.</small></div>';
  }finally{button.disabled=false;button.textContent="Pesquisar ↗"}
});
$("load-more").addEventListener("click",()=>{visible+=30;renderResults()});

$("save-form").addEventListener("submit",e=>{
  e.preventDefault();
  const name=$("ad-name").value.trim(),url=$("ad-url").value.trim(),days=Number($("ad-days").value)||0;
  if(!name||!url)return;
  try{const parsed=new URL(url);if(!/^https?:$/.test(parsed.protocol))throw new Error("URL inválida")}catch{alert("Cole um link válido do anúncio.");return}
  saved.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name,url,days,createdAt:new Date().toISOString()});
  persist();e.target.reset();
});
function renderSaved(){
  $("saved-count").textContent=saved.length+" salvos";
  if(!saved.length){$("saved-list").innerHTML='<div class="empty"><span>◇</span><p>Nenhum anúncio salvo ainda.</p><small>Salve os anúncios promissores nos resultados.</small></div>';return}
  $("saved-list").innerHTML=saved.map(item=>'<div class="saved-item"><div class="saved-info"><strong>'+escapeHtml(item.name)+'</strong><small>'+(item.days?escapeHtml(item.days)+" dias ativo":"Tempo não informado")+'</small><br><a href="'+escapeHtml(item.url)+'" target="_blank" rel="noopener noreferrer">Abrir anúncio ↗</a></div><button class="remove" data-remove="'+escapeHtml(item.id)+'" aria-label="Remover anúncio">×</button></div>').join("");
  $("saved-list").querySelectorAll("[data-remove]").forEach(button=>button.addEventListener("click",()=>{saved=saved.filter(item=>item.id!==button.dataset.remove);persist()}));
}
renderSaved();
