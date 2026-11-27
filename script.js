const $=id=>document.getElementById(id);
let photos=[],filter=null,db=null;

// storage (IndexedDB) — falls back to memory-only if unavailable
function openDB(){return new Promise(r=>{try{const q=indexedDB.open("friendphotos",1);q.onupgradeneeded=()=>q.result.createObjectStore("p",{keyPath:"id"});q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch(e){r(null)}})}
function tx(mode,fn){return new Promise(r=>{if(!db)return r([]);try{const s=db.transaction("p",mode).objectStore("p");const q=fn(s);q.onsuccess=()=>r(q.result);q.onerror=()=>r([])}catch(e){r([])}})}
const save=p=>tx("readwrite",s=>s.put({id:p.id,blob:p.blob,friends:p.friends}));
const del=id=>tx("readwrite",s=>s.delete(id));

const allFriends=()=>[...new Set(photos.flatMap(p=>p.friends))].sort();

function render(){
 const list=filter?photos.filter(p=>p.friends.includes(filter)):photos;
 $("count").textContent=photos.length?`${list.length} of ${photos.length} photos`:"";
 const bar=$("bar");bar.innerHTML="";
 if(photos.length){
  const all=mk("button","chip","Everyone");all.setAttribute("aria-pressed",!filter);all.onclick=()=>{filter=null;render()};bar.append(all);
  allFriends().forEach(f=>{const b=mk("button","chip",f);b.setAttribute("aria-pressed",filter===f);b.onclick=()=>{filter=f;render()};bar.append(b)});
 }
 const add=mk("button","add","Add photos");add.onclick=()=>$("file").click();bar.append(add);
 const g=$("grid");g.innerHTML="";
 if(!list.length){
  g.innerHTML=`<div class="empty">${photos.length?"No photos with "+filter+" yet.":"No photos yet. Choose Add photos to pick some from your device."}</div>`;return;
 }
 list.forEach(p=>{
  const c=mk("button","card");const i=new Image();i.src=p.url;i.alt="Photo with "+(p.friends.join(", ")||"friends");c.append(i);
  const t=mk("div","tags",p.friends.join(", ")||"Add names");c.append(t);
  c.onclick=()=>openPhoto(p);g.append(c);
 });
}
function mk(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!=null)e.textContent=txt;return e}

// chip picker for choosing who is in a photo
function picker(selected,onChange){
 const box=mk("div");
 const row=mk("div","row");
 const draw=()=>{row.innerHTML="";
  [...new Set([...allFriends(),...selected])].sort().forEach(f=>{
   const b=mk("button","chip"+(selected.has(f)?" on":""),f);b.type="button";
   b.onclick=()=>{selected.has(f)?selected.delete(f):selected.add(f);onChange&&onChange();draw()};row.append(b)});
 };
 const inRow=mk("div","row");const inp=mk("input");inp.type="text";inp.placeholder="Add a friend's name";inp.setAttribute("aria-label","Friend's name");
 const ad=mk("button","","Add");ad.type="button";
 const go=()=>{const n=inp.value.trim();if(n){selected.add(n);inp.value="";onChange&&onChange();draw()}};
 ad.onclick=go;inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();go()}};
 inRow.append(inp,ad);box.append(row,inRow);draw();return box;
}

function show(node){const b=$("dlgBody");b.innerHTML="";b.append(node);if(!$("dlg").open)$("dlg").showModal()}

// adding photos
$("file").onchange=e=>{
 const files=[...e.target.files];e.target.value="";if(!files.length)return;
 const sel=new Set();const w=mk("div");
 w.append(mk("h2",null,`Who is in ${files.length===1?"this photo":"these "+files.length+" photos"}?`),picker(sel));
 const a=mk("div","actions");const c=mk("button","","Cancel");c.onclick=()=>$("dlg").close();
 const s=mk("button","add","Save");s.style.marginLeft="0";
 s.onclick=async()=>{
  for(const f of files){const p={id:Date.now()+"-"+Math.random().toString(36).slice(2),blob:f,friends:[...sel]};p.url=URL.createObjectURL(f);photos.unshift(p);await save(p)}
  $("dlg").close();render();
 };
 a.append(c,s);w.append(a);show(w);
};

// viewing / editing one photo
function openPhoto(p){
 const sel=new Set(p.friends);const w=mk("div");
 const i=new Image();i.src=p.url;i.alt="Selected photo";
 w.append(i,mk("h2",null,"Who is in this photo?"),picker(sel,()=>{p.friends=[...sel];save(p);render()}));
 const a=mk("div","actions");
 const d=mk("button","danger","Delete photo");d.onclick=async()=>{if(!confirm("Delete this photo from your gallery?"))return;
  photos=photos.filter(x=>x!==p);URL.revokeObjectURL(p.url);await del(p.id);if(filter&&!allFriends().includes(filter))filter=null;$("dlg").close();render()};
 const c=mk("button","","Close");c.onclick=()=>$("dlg").close();
 a.append(d,c);w.append(a);show(w);
}
$("dlg").addEventListener("click",e=>{if(e.target===$("dlg"))$("dlg").close()});

(async()=>{
 db=await openDB();
 const rows=await tx("readonly",s=>s.getAll());
 photos=(rows||[]).map(r=>({...r,url:URL.createObjectURL(r.blob)})).reverse();
 render();
})();
