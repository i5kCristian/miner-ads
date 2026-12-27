const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "minerads.saved.v1";
let saved = loadSaved();

function loadSaved(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]")}catch{return []}}
function persist(){localStorage.setItem(STORAGE_KEY,JSON.stringify(saved));renderSaved()}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}

$("days").addEventListener("input",e=>{$("days-value").textContent=e.target.value+" dias"});

$("search-form").addEventListener("submit",e=>{
  e.preventDefault();
  const term=$("keyword").value.trim();
  if(!term)return;
  const country=$("country").value;
  const url=new URL("https://www.facebook.com/ads/library/");
  url.searchParams.set("active_status","active");
  url.searchParams.set("ad_type","ALL");
  url.searchParams.set("country",country);
  url.searchParams.set("q",term);
  url.searchParams.set("search_type","keyword_unordered");
  window.open(url.toString(),"_blank","noopener,noreferrer");
});

$("save-form").addEventListener("submit",e=>{
  e.preventDefault();
  const name=$("ad-name").value.trim();
  const url=$("ad-url").value.trim();
  const days=Number($("ad-days").value)||0;
  if(!name||!url)return;
  try{const parsed=new URL(url);if(!/^https?:$/.test(parsed.protocol))throw new Error("URL inválida")}catch{alert("Cole um link válido do anúncio.");return}
  saved.unshift({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name,url,days,createdAt:new Date().toISOString()});
  persist();e.target.reset();
});

function renderSaved(){
  $("saved-count").textContent=saved.length+" salvos";
  if(!saved.length){$("saved-list").innerHTML='<div class="empty"><span>◇</span><p>Nenhum anúncio salvo ainda.</p><small>Pesquise na Meta e guarde aqui os anúncios promissores.</small></div>';return}
  $("saved-list").innerHTML=saved.map(item=>'<div class="saved-item"><div class="saved-info"><strong>'+escapeHtml(item.name)+'</strong><small>'+(item.days?escapeHtml(item.days)+" dias ativo":"Tempo não informado")+'</small><br><a href="'+escapeHtml(item.url)+'" target="_blank" rel="noopener noreferrer">Abrir anúncio ↗</a></div><button class="remove" data-remove="'+escapeHtml(item.id)+'" aria-label="Remover anúncio">×</button></div>').join("");
  $("saved-list").querySelectorAll("[data-remove]").forEach(button=>button.addEventListener("click",()=>{saved=saved.filter(item=>item.id!==button.dataset.remove);persist()}));
}
renderSaved();