const $ = id => document.getElementById(id)
const words = {
 demo:'デモ記録|Demo record',generated:'AI生成・デモ用|AI demo image',
 choose:'写真を選択|Choose photo',noFile:'未選択|No file selected',
 about:'概要|About',developer:'開発者|Developer',
 purpose:'工場の設備を3Dで確認し、点検結果・保全履歴・写真を設備ごとに管理できる個人制作のアプリです。|An independent portfolio application for exploring a factory in 3D and managing inspections, maintenance records and photos for each asset.',
 storage:'データはこのPCのSQLiteデータベースに保存されます。|Records and photos are stored in SQLite on this PC.',
 limit:'静止画像・5 MiB以下・2000万画素以下|Still images up to 5 MiB and 20 MP',
 subtitle:'3D現場点検・管理システム|3D Site Inspection & Management',title:'ダッシュボード|Dashboard',
 csv:'CSV出力|Export CSV',add:'設備登録|Add equipment',view:'3D現場ビュー|3D site view',labels:'ラベル|Labels',
 site:'第1工場 / A棟|Plant 01 / Building A',hint:'左ドラッグ：回転　 右ドラッグ：移動　 ホイール：ズーム|Drag to rotate   ·   Right-drag to pan   ·   Scroll to zoom',
 list:'設備一覧|Equipment',query:'設備名・ID・エリアで検索|Search name, ID, area',all:'すべて|All',total:'総設備数|Total equipment',
 normal:'正常|Normal',check:'要点検|Inspection required',alarm:'異常|Abnormal',
 tank:'タンク|Tank',motor:'モーター|Motor',unit:'ユニット|Unit',pump:'ポンプ|Pump',
 reset:'視点リセット|Reset camera',plus:'拡大|Zoom in',minus:'縮小|Zoom out',expand:'全画面表示の切り替え|Toggle full view',
 code:'設備ID|Equipment ID',name:'設備名|Name',area:'設置エリア|Area',status:'状態|Status',type:'種類|Type',
 edit:'編集|Edit',remove:'削除|Delete',confirm:'この設備と関連するすべての写真・履歴を削除しますか？|Delete this equipment and all its photos and records?',
 save:'保存|Save',history:'点検・保全履歴|Inspection & maintenance history',newRecord:'記録を追加|Add record',
 inspection:'点検|Inspection',maintenance:'保全|Maintenance',day:'日付|Date',kind:'作業区分|Activity',note:'内容|Notes',
 deletePhoto:'写真を削除|Delete photo',
 confirmPhoto:'この写真だけを削除しますか？この操作は取り消せません。|Delete only this photo? This cannot be undone.',
 photos:'設備写真|Equipment photos',upload:'写真を保存|Save photo',empty:'データがありません|No results',back:'戻る|Back',
 close:'閉じる|Close',error:'処理に失敗しました。再試行してください。|Request failed. Please retry.',
 400:'入力内容をご確認ください。|Check the entered values.',409:'設備IDは登録済みです。|Equipment ID already exists.',
 413:'上限は5 MiBです。|Maximum size is 5 MiB.',415:'静止画像のみ（JPEG・PNG・WebP、2000万画素以下）|Use a still JPEG, PNG or WebP up to 20 MP.',
 webgl:'3D表示にはWebGL 2対応のブラウザが必要です。|3D view requires a WebGL 2 browser.'
}
const paths={
 trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 11v6M12 7v.2',
 cube:'M12 2 22 7.5V17L12 22 2 17V7.5ZM2 7.5 12 13 22 7.5M12 13V22M7 5 17 10',
 download:'M12 3V15M7 10l5 5 5-5M3 15v5h18v-5',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
 list:'M8 5h13M8 12h13M8 19h13M3 5h1M3 12h1M3 19h1',tag:'M3 3h9l10 10-9 9L3 12ZM8 8h.1',
 expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',home:'M2 11 12 2 22 11M5 9v12h14V9M10 21v-7h4v7',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
 normal:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM7 12l3 3 7-7',
 check:'M12 2 23 21H1ZM12 9v5M12 17v.2',alarm:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM12 6v7M12 17v.1',
 arrow:'M9 6l6 6-6 6',tank:'M5 5a7 3 0 1 1 14 0 7 3 0 1 1-14 0v14a7 3 0 0 0 14 0V5M5 12q7 5 14 0',
 motor:'M4 7h14v11H4ZM1 9v7M18 12h5M7 10v5M11 10v5M15 10v5M8 7V4h6v3M3 21h16',
 pump:'M17 14a7 7 0 1 1-7-7V3h10v5h-6M3 21h15M13 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM17 14h5',
 close:'M5 5l14 14M5 19 19 5'
}
function icon(key,size=18){
 return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[key]||paths.cube}"/></svg>`
}
let lang=localStorage.lang==='en'?'en':'ja', items=[], today, scene, timer
const states=['normal','check','alarm'], modal=$('modal'), base='/api/assets'
const t=k=>words[k].split('|')[lang==='en'?1:0]
// Escape database values before using them inside HTML.
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
// Localize only known seed names. Keep user text and unchanged form values intact.
const samples=[
 ['TK-101','貯水タンク','Water storage tank'],['TK-102','冷却水タンク','Cooling water tank'],
 ['CU-301','冷却ユニット','Cooling unit'],['P-201','循環ポンプ','Circulation pump'],
 ['M-401','誘導モーター','Induction motor'],['P-202','給水ポンプ','Feedwater pump'],
 ['M-402','駆動モーター','Drive motor'],['P-203','排水ポンプ','Drainage pump'],
 ['M-403','補助モーター','Auxiliary motor']
]
function displayName(a){
 const sample=samples[a.id-1]
 return lang==='en' && sample && sample[0]===a.code && sample[1]===a.name ? sample[2] : a.name
}
function recordText(note){
 if(!note.startsWith('[DEMO] '))return esc(note)
 const parts=note.slice(7).split(' / ')
 return '<small class="demo">'+t('demo')+'</small> '+esc(parts[lang==='en'?1:0]||parts[0])
}
const color=k=>'style="--c:var(--'+(k==='total'?'blue':k)+')"'
const badge=k=>`<span class="badge" ${color(k)}><i></i>${t(k)}</span>`
const options=(keys,value)=>keys.map(k=>`<option value="${k}" ${value===k?'selected':''}>${t(k)}</option>`).join('')
function report(error){
 console.error(error)
 const toast=$('toast')
 ;(modal.open?modal:document.body).append(toast)
 toast.textContent=t(words[error.message]?error.message:'error')
 toast.hidden=false
 clearTimeout(timer)
 timer=setTimeout(()=>toast.hidden=true,4500)
}
async function api(path='',method='GET',body){
 const res=await fetch(base+path,{method,body,headers:{'X-SiteVision':'1'}})
 if(!res.ok) throw Error(String(res.status))
 if(res.status!==204) return res.json()
}
function translate(){
 document.documentElement.lang=lang
 document.title='SiteVision 3D | '+t('subtitle')
 $('query').ariaLabel=t('query')
 if($('fallback')) $('fallback').textContent=t('webgl')
 for(const el of document.querySelectorAll('[data-t]')) el.textContent=t(el.dataset.t)
 for(const el of document.querySelectorAll('[data-icon]')){
   el.innerHTML=icon(el.dataset.icon)+el.textContent
   if(el.id&&!el.textContent) el.title=t(el.id)
 }
 for(const k of ['ja','en']) $(k).classList.toggle('active',lang===k)
 $('query').placeholder=t('query')
 $('filter').ariaLabel=t('status')
 $('filter').innerHTML=options(['all',...states],$('filter').value)
 draw()
 if(scene) scene.update(items.map(a=>({...a,name:displayName(a)})))
}
function draw(){
 // Every metric is derived from the current SQLite result.
 $('stats').innerHTML=['total',...states].map(k=>`
 <button class="metric" ${color(k)} data-state="${k}"><span>${icon(k,26)}</span>
 <div><small>${t(k)}</small><b>${items.filter(a=>k==='total'||a.status===k).length}</b></div></button>`).join('')
 const q=$('query').value.trim().toLowerCase(), f=$('filter').value
 const shown=items.filter(a=>(f==='all'||a.status===f)&&[a.code,a.name,displayName(a),a.area,t(a.type)].join(' ').toLowerCase().includes(q))
 $('count').textContent=shown.length
 $('rows').innerHTML=shown.map(a=>`<button class="row" data-id="${a.id}">
 <span class="symbol">${icon(a.type,22)}</span><div><b>${esc(displayName(a))}</b><small>${a.code} · ${esc(a.area)}</small></div>
 ${badge(a.status)}${icon('arrow',15)}</button>`).join('')||`<p class="empty">${t('empty')}</p>`
}
async function refresh(){
 const result=await api()
 items=result.items
 today=result.today
 draw()
 scene?.update(items.map(a=>({...a,name:displayName(a)})))
}
function openDialog(title,html,back){
 dialogVersion++
 if($('toast')) document.body.append($('toast'))
 modal.innerHTML=`<div class="bar"><h2 id="dialogTitle">${esc(title)}</h2><div class="spacer"></div><button id="close" title="${t('close')}">${icon('close')}</button></div>`+html
 $('close').onclick=()=>modal.close()
 if(back) $('back').onclick=()=>detail(back)
 if(!modal.open) modal.showModal()
 modal.scrollTop=0
 $('close').focus({preventScroll:true})
}
function form(title,fields,path,method,id){
 openDialog(title,`<form>${fields}<div class="bar"><button class="primary">${t('save')}</button>${id?'<button type="button" id="back">'+t('back')+'</button>':''}</div></form>`,id)
 bindForm(modal.querySelector('form'),path,method)
}
function bindForm(el,path,method){
 el.onsubmit=async e=>{
  e.preventDefault()
  const version=dialogVersion
  const button=el.querySelector('button')
  button.disabled=true
  try{
   const data=new FormData(el)
   if(method==='PUT'){
     const original=items.find(a=>'/'+a.id===path)
     if(original && data.get('name')===displayName(original))data.set('name',original.name)
   }
   const result=await api(path,method,data)
   await refresh()
   if(modal.open && version===dialogVersion) await detail(result.id)
  }catch(error){report(error)}finally{button.disabled=false}
 }
}
const field=(k,html)=>`<label>${t(k)}${html}</label>`
const select=(k,keys,v)=>field(k,`<select name="${k}">${options(keys,v)}</select>`)
function edit(a={}){
 a={...a,name:displayName(a)}
 const input=(k,max,attrs='')=>field(k,`<input required name="${k}" maxlength="${max}" value="${esc(a[k]||'')}" ${attrs}>`)
 form(t(a.id?'edit':'add'),input('code',20,'pattern="[a-zA-Z0-9][a-zA-Z0-9_\\-]*" placeholder="P-204"')+input('name',60)+
 select('type',['pump','motor','tank','unit'],a.type)+input('area',30)+select('status',states,a.status),
 a.id?'/'+a.id:'',a.id?'PUT':'POST',a.id)
}
let dialogVersion=0
modal.addEventListener('close',()=>{if(!modal.open)dialogVersion++})
async function detail(id){
 const version=++dialogVersion
 try{
 const a=await api('/'+id)
 if(version!==dialogVersion)return
 openDialog(displayName(a),`<div class="bar">${badge(a.status)} ${a.code} · ${t(a.type)} · ${esc(a.area)}</div>
 <div class="bar"><button class="primary" id="record">${t('newRecord')}</button><button id="edit">${t('edit')}</button><button class="danger" id="remove">${t('remove')}</button></div>
 <h3>${t('photos')}</h3>
 ${a.photos.map(p=>`<span class="thumbnail">
 <a class="photo" target="_blank" href="/photos/${p}"><img alt="${a.code} #${p}" src="/photos/${p}"></a>
 <button type="button" class="delete-photo" data-photo="${p}" title="${t('deletePhoto')}" aria-label="${t('deletePhoto')} #${p}">${icon('trash',16)}</button>
 ${a.demoPhotos?.includes(p)?'<small class="demo">'+t('generated')+'</small>':''}
 </span>`).join('')}
 <form><label><small>JPEG / PNG / WebP · ${t("limit")}</small><span class="file-control"><b>${t('choose')}</b><span id="filename">${t('noFile')}</span><input type="file" name="photo" aria-label="${t('choose')}" required accept="image/png,image/jpeg,image/webp"></span></label>
 <img id="preview" hidden alt=""><div class="bar"><button>${t('upload')}</button></div></form>
 <h3>${t('history')}</h3>
 ${a.records.map(r=>`<article>${badge(r.status)}<b>${t(r.kind)}</b>　<small>${r.day}</small><p>${recordText(r.note)}</p></article>`).join('')||t('empty')}`)
 for(const button of modal.querySelectorAll('.delete-photo')){
   button.onclick=async()=>{
     const pid=button.dataset.photo
     if(!confirm(a.code+' · #'+pid+'\n'+t('confirmPhoto')))return
     button.disabled=true
     try{
       await api('/'+id+'/photos/'+pid,'DELETE')
       // Keep the open record and any pending upload intact.
       button.closest('.thumbnail').remove()
     }catch(error){button.disabled=false;report(error)}
   }
 }
 const upload=modal.querySelector('form')
 upload.photo.onchange=()=>{
   const file=upload.photo.files[0], img=$('preview')
   img.hidden=true
   $('filename').textContent=t('noFile')
   if(!file)return
   if(file.size>5242880||!['image/jpeg','image/png','image/webp'].includes(file.type)){
     upload.reset()
     return report(Error(file.size>5242880?'413':'415'))
   }
   const url=URL.createObjectURL(file)
   img.onload=()=>{URL.revokeObjectURL(url);img.hidden=false;$('filename').textContent=file.name}
   img.onerror=()=>{URL.revokeObjectURL(url);upload.reset();report(Error('415'))}
   img.src=url
 }
 bindForm(upload,'/'+id+'/photos','POST')
 $('edit').onclick=()=>edit(a)
 $('remove').onclick=async()=>{
   if(!confirm(a.code+' · '+t('confirm')))return
   try{await api('/'+id,'DELETE');modal.close();await refresh()}catch(error){report(error)}
 }
 $('record').onclick=()=>form(t('newRecord'),field('day',`<input type="date" name="day" required value="${today}" max="${today}">`)+
 select('kind',['inspection','maintenance'])+select('status',states,a.status)+field('note','<textarea name="note" maxlength="1000" required rows="4"></textarea>'),
 '/'+id+'/records','POST',id)
 }catch(error){report(error)}
}
$('rows').onclick=e=>{const row=e.target.closest('.row');if(row)detail(row.dataset.id)}
$('stats').onclick=e=>{
 const k=e.target.closest('button')?.dataset.state
 if(k){$('filter').value=k==='total'?'all':k;$('query').value='';draw()}
}
$('query').oninput=$('filter').onchange=draw
// An already running Flask process may still serve the original cached header.
if(!$('about')){
 const about=document.createElement('button')
 about.id='about'
 about.dataset.t='about'
 about.dataset.icon='info'
 document.querySelector('header .avatar')?.remove()
 document.querySelector('header').append(about)
 modal.setAttribute('aria-labelledby','dialogTitle')
}
$('about').onclick=()=>openDialog(t('about'),`
 <section class="about">
 <strong>SiteVision <em>3D</em> <small>v1.0</small></strong>
 <b>${t('subtitle')}</b>
 <p>${t('purpose')}</p>
 <div><small>${t('developer')}</small><br><b>DAS DHARAM KUMAR</b></div>
 <p>Three.js · Flask · SQLite</p><small>${t('storage')}</small>
 </section>`)
$('add').onclick=()=>edit()
for(const k of ['ja','en']) $(k).onclick=()=>{localStorage.lang=lang=k;translate()}
$('expand').onclick=()=>document.querySelector('.viewer').classList.toggle('full')
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.open)document.querySelector('.viewer').classList.remove('full')})
translate()
try{await refresh()}catch(error){report(error)}
// Keep CRUD available if WebGL is disabled.
try{
 const {viewer}=await import('./viewer.js')
 scene=viewer(detail)
 scene.update(items.map(a=>({...a,name:displayName(a)})))
}catch(error){console.error(error);$('labels').innerHTML='<p id="fallback" class="empty" style="margin-top:80px">'+t('webgl')+'</p>'}
