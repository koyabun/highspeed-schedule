let events=[],cur=new Date(),sel=null;const openSet=new Set();cur.setDate(1);
const $=id=>document.getElementById(id),pad=n=>String(n).padStart(2,"0");
const key=(y,m,d)=>y+"-"+pad(m+1)+"-"+pad(d);
const T=new Date(),todayK=key(T.getFullYear(),T.getMonth(),T.getDate());
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const fmt=k=>{const d=new Date(k+"T00:00:00");return (d.getMonth()+1)+"/"+d.getDate()+"（"+"日月火水木金土"[d.getDay()]+"）"};
const sorted=()=>events.slice().sort((a,b)=>(a.date+(a.time||"")).localeCompare(b.date+(b.time||"")));
function renderCal(){
  const y=cur.getFullYear(),m=cur.getMonth();$("ym").textContent=y+"年"+(m+1)+"月";
  const first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate();
  let h="日月火水木金土".split("").map(w=>'<div class="dow">'+w+'</div>').join("");
  for(let i=0;i<first;i++)h+="<div></div>";
  for(let d=1;d<=days;d++){const k=key(y,m,d),has=events.some(e=>e.date===k);
    h+='<div class="d'+(has?" ev":"")+(k===todayK?" today":"")+'" data-k="'+k+'">'+d+(has?'<span class="dot"></span>':"")+'</div>'}
  $("grid").innerHTML=h;
  $("grid").querySelectorAll(".d.ev").forEach(el=>el.onclick=()=>{sel=sel===el.dataset.k?null:el.dataset.k;if(sel)events.filter(e=>e.date===sel).forEach(e=>openSet.add(e.id));renderList()});
}
function renderList(){
  const y=cur.getFullYear(),m=cur.getMonth(),pre=y+"-"+pad(m+1);
  const list=sorted().filter(e=>e.date.startsWith(pre));$("lt").textContent=(m+1)+"月のスケジュール（日付順）";
  if(!list.length){$("list").innerHTML='<div class="empty">この月の予定はまだありません</div>';return}
  $("list").innerHTML=list.map(e=>'<div class="card'+(sel===e.date?" hl":"")+(openSet.has(e.id)?" open":"")+'" data-id="'+esc(e.id)+'">'+(e.img?'<img class="img zoom" src="'+esc(e.img)+'" alt="">':"")+'<div class="hd"><span class="chev">▾</span><div class="date">'+fmt(e.date)+" "+esc(e.time)+'</div><div class="t">'+esc(e.title)+'</div>'+(e.place?'<div class="m">📍 '+esc(e.place)+'</div>':"")+'</div><div class="more">'+(e.desc?'<div class="desc">'+esc(e.desc)+'</div>':"")+(/^https?:\/\//.test(e.url||"")?'<div class="row"><a class="btn" href="'+esc(e.url)+'" target="_blank" rel="noopener">詳細リンク</a></div>':"")+'</div></div>').join("");
  $("list").querySelectorAll(".hd").forEach(h=>h.onclick=()=>{const c=h.parentNode;c.classList.toggle("open");c.classList.contains("open")?openSet.add(c.dataset.id):openSet.delete(c.dataset.id)});
  $("list").querySelectorAll(".zoom").forEach(i=>i.onclick=()=>{$("lb").querySelector("img").src=i.src;$("lb").style.display="flex"});
}
$("lb").onclick=()=>{$("lb").style.display="none"};
$("prev").onclick=()=>{cur.setMonth(cur.getMonth()-1);sel=null;renderCal();renderList()};
$("next").onclick=()=>{cur.setMonth(cur.getMonth()+1);sel=null;renderCal();renderList()};
let ssIdx=0,ssTouch=0,ssTimer=null;
function renderSlides(){
  const box=$("ss");clearInterval(ssTimer);
  const items=sorted().filter(e=>e.img&&e.date>=todayK).slice(0,5);
  if(!items.length){box.innerHTML="";return}
  box.innerHTML='<div class="ss"><div class="track" id="trk">'+items.map(e=>'<div class="slide" data-id="'+esc(e.id)+'"><img src="'+esc(e.img)+'" alt=""><div class="cap"><small>'+fmt(e.date)+" "+esc(e.time)+'</small>'+esc(e.title)+'</div></div>').join("")+'</div><div class="dots">'+items.map((_,i)=>'<i'+(i?"":' class="on"')+'></i>').join("")+'</div></div>';
  const trk=$("trk"),dots=box.querySelectorAll(".dots i");ssIdx=0;
  trk.onscroll=()=>{ssIdx=Math.round(trk.scrollLeft/trk.clientWidth);dots.forEach((d,i)=>d.classList.toggle("on",i===ssIdx))};
  ["pointerdown","wheel","touchstart"].forEach(t=>trk.addEventListener(t,()=>{ssTouch=Date.now()},{passive:true}));
  trk.querySelectorAll(".slide").forEach(el=>el.onclick=()=>{
    const e=events.find(x=>x.id===el.dataset.id);if(!e)return;
    const d=new Date(e.date+"T00:00:00");cur=new Date(d.getFullYear(),d.getMonth(),1);sel=e.date;openSet.add(e.id);
    renderCal();renderList();const c=document.querySelector('.card[data-id="'+e.id+'"]');if(c)c.scrollIntoView({behavior:"smooth",block:"center"})
  });
  if(items.length>1&&!matchMedia("(prefers-reduced-motion: reduce)").matches)ssTimer=setInterval(()=>{
    if(Date.now()-ssTouch<8000)return;
    trk.scrollTo({left:((ssIdx+1)%items.length)*trk.clientWidth,behavior:"smooth"})
  },4000);
}
renderCal();renderList();
fetch("/api/events").then(r=>r.json()).then(d=>{if(!Array.isArray(d)){$("list").innerHTML='<div class="empty">'+esc(d.error||"読み込めませんでした")+'</div>';return}events=d;renderCal();renderList();renderSlides()}).catch(()=>{$("list").innerHTML='<div class="empty">読み込めませんでした</div>'});
