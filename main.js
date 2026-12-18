import '@fontsource-variable/noto-sans-thai'
import './style.css'
import {backend,trial,publicTrial,trialURL,liveURL} from './backend.js'
import {day,readPhotos} from './store.js'
import {photoEditor} from './photos.js'
import {setSamples,sampleCount} from './samples.js'
import {clearFilters,filterPanel} from './view.js'
import {version} from './package.json'
import {indexPlaces,pathCode} from './places.js'
import {placesPage,moveForm,placeForm,updatePlaceFields} from './place-ui.js'
import {subscribe,save,actions} from './store.js'
import {escape,button,tool,icon,empty,signin,shell,dashboard,inventory,history,warningList,settings,quick,locationPicker} from './view.js'
import {registration,transaction,refreshRegister,refreshReturn,detail,editImages} from './forms.js'
import QRCode from 'qrcode'
import jsQR from 'jsqr'

const $=selector=>document.querySelector(selector)
const root=$('#root'), panel=$('#panel')
const placeEditor=$('#place-editor')
const placePickerDialog=$('#place-picker')
const state={user:null,online:false,items:[],events:[],places:indexPlaces(),placePage:'',placeRecent:[],page:'home',...clearFilters,batch:'',dark:false}
try { state.dark=localStorage.getItem('tv365-theme')==='dark' } catch {}
const pages = {
  home:dashboard, inventory, settings, places:placesPage,
  history: s=>'<div class="heading"><h1>ประวัติ</h1><small>50 รายการล่าสุด</small></div><section class="card">'+history(s.events)+'</section>',
  alerts: s=>'<div class="heading"><h1>การแจ้งเตือน</h1></div><section class="card">'+warningList(s.items,true)+'</section>'
}
let stop=()=>{},authSequence=0,noticeTimer,camera,requestNumber=0,busy=false
let requestedCode=/^#(item|place)\//.test(location.hash)?location.hash:''
window.addEventListener('hashchange',()=>{
  if(!/^#(item|place)\//.test(location.hash)) return
  if(!state.online || busy || panel.open || placeEditor.open) return
  findCode(location.hash)
})
let permissionMessage=''
let editor=null

function theme() {
  document.documentElement.dataset.theme=state.dark?'dark':'light'
}
theme()
function notify(message) {
  const toast=$('#toast')
  clearTimeout(noticeTimer)
  toast.textContent=message
  toast.classList.add('show')
  noticeTimer=setTimeout(()=>toast.classList.remove('show'),4000)
}
function render() {
  if(!state.user) return
  const searching=document.activeElement?.id==='search'
  const caret=searching?$('#search').selectionStart:0
  root.innerHTML=shell(state)
  $('#content').innerHTML=state.online ? pages[state.page](state) :
    empty('กำลังรอการเชื่อมต่อ','เชื่อมต่ออินเทอร์เน็ตเพื่อโหลดข้อมูลล่าสุด','WifiOff',button('retry','ลองอีกครั้ง','RefreshCw','link'))
  if(searching) {
    $('#search').focus({preventScroll:true})
    $('#search').setSelectionRange(caret,caret)
  }
  const submit=panel.querySelector('.submit')
  if(submit) submit.disabled=!state.online || busy
  const placeSubmit=placeEditor.querySelector('.submit')
  if(placeSubmit) placeSubmit.disabled=!state.online || busy
  const error=panel.querySelector('.form-error')
  if(error && !state.online) error.textContent='การเชื่อมต่อขาดหาย เก็บข้อมูลในฟอร์มไว้แล้ว'
  if(error && state.online && error.textContent.startsWith('การเชื่อมต่อ')) error.textContent=''
}

function disconnect() {
  state.online=false
  if(panel.open && !panel.querySelector('form[data-action]')) close()
  render()
}
function start() {
  stop()
  disconnect()
  stop=subscribe(data=>{
    state.online=Boolean(data && navigator.onLine)
    if(!state.online) return disconnect()
    Object.assign(state,data)
    render()
    if(requestedCode) {
      const code=requestedCode
      requestedCode=''
      findCode(code)
    }
  },error=>{
    if(error.code==='permission-denied') {
      permissionMessage='บัญชีนี้ไม่มีสิทธิ์อ่านคลัง กรุณาตรวจสอบสิทธิ์กับผู้ดูแล'
      signout()
    } else { disconnect();notify('โหลดข้อมูลไม่สำเร็จ ลองเชื่อมต่ออีกครั้ง') }
  })
}
window.addEventListener('offline',disconnect)
window.addEventListener('online',()=>{if(state.user) start()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden && state.user) render()})
setInterval(()=>{if(!document.hidden && state.user && state.online) render()},60000)

function reset() {
  stop()
  close()
  Object.assign(state,{user:null,items:[],events:[],places:indexPlaces(),placePage:'',page:'home',online:false,...clearFilters,batch:''})
  $('#toast').classList.remove('show')
  root.innerHTML=signin(permissionMessage)
}
async function signout() {
  reset()
  try { await backend.logout() } catch { root.innerHTML=signin('ออกจากระบบไม่สำเร็จ กรุณาโหลดหน้าอีกครั้ง') }
}
if(trial) {
  state.user={displayName:'ทดลอง',uid:'trial'}
  start()
} else backend.watchAuth(async user=>{
  const seq=++authSequence
  reset()
  if(!user) return
  root.innerHTML='<div class="loading">กำลังตรวจสอบสิทธิ์…</div>'
  let ok=false
  try {ok=await backend.allowed(user)} catch {permissionMessage='ตรวจสอบสิทธิ์ไม่สำเร็จ กรุณาลองอีกครั้ง'}
  if(seq!==authSequence) return
  if(!ok) {
    permissionMessage ||= 'บัญชีนี้ไม่ได้รับสิทธิ์ใช้งาน กรุณาเลือกบัญชีอื่น'
    return signout()
  }
  permissionMessage=''
  state.user=user
  start()
})

async function enter() {
  permissionMessage=''
  const btn=$('.google')
  btn.disabled=true
  $('.error').textContent='กำลังเปิดหน้าต่าง Google…'
  try { await backend.login() } catch(e) {
    const messages={
      'auth/popup-closed-by-user':'ยกเลิกการเข้าสู่ระบบแล้ว',
      'auth/popup-blocked':'กรุณาอนุญาตหน้าต่างป๊อปอัปแล้วลองอีกครั้ง',
      'auth/network-request-failed':'ตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองอีกครั้ง',
      'auth/unauthorized-domain':'โดเมนนี้ยังไม่ได้รับอนุญาตจาก Firebase'
    }
    root.innerHTML=signin(messages[e.code] || 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง ('+e.code+')')
  }
}
function stopVideo() {
  editor?.destroy()
  editor=null
  requestNumber++
  camera?.getTracks().forEach(t=>t.stop())
  camera=null
}
function close() {
  placePickerDialog.close()
  placePickerDialog.replaceChildren()
  placeEditor.close()
  placeEditor.replaceChildren()
  stopVideo()
  panel.close()
  panel.replaceChildren()
}
function modal(title,content) {
  stopVideo()
  panel.innerHTML='<div class="dialog-head"><h2 id="dialog-title">'+title+'</h2>'+tool('close','ปิด','X')+'</div><div class="body">'+content+'</div>'
  if(!panel.open) panel.showModal()
  panel.scrollTop=0
  const form=panel.querySelector('form[data-action]')
  if(form) {
    form.dataset.operation=crypto.randomUUID()
    form.dataset.batch=state.batch
  }
}
panel.oncancel=e=>{e.preventDefault();if(!busy) close()}
function go(page,overrides={}) {
  close()
  Object.assign(state,{page,placePage:'',...clearFilters,...overrides})
  render()
  window.scrollTo(0,0)
}
function findCode(raw) {
  const text=raw.trim()
  if(text.includes('#place/') || pathCode.test(text)) {
    const place=text.includes('#place/') ? state.places.byId.get(text.split('#place/').pop()) : state.places.byCode.get(text.toUpperCase())
    if(!place?.id) {
      if(panel.querySelector('#lookup')) close()
      return notify('ไม่พบที่เก็บนี้ในคลังปัจจุบัน')
    }
    if(pickerScanOwner && pickerOwner) {
      pickerScanOwner=''
      return choosePlace(place.id)
    }
    return go('places',{placePage:place.id})
  }
  const code=raw.trim().split('#item/').pop().toUpperCase()
  const found=state.items.find(i=>i.id===code)
  if(!found) return notify('ไม่พบรหัสนี้ในคลัง')
  modal('ข้อมูลทะเบียน',detail(found))
  const img=panel.querySelector('.item-thumb')
  if(img) {
    const btn=document.createElement('button')
    btn.type='button'
    btn.setAttribute('aria-label','เปิดรูปภาพ')
    img.replaceWith(btn)
    btn.append(img)
    btn.onclick=()=>{
      if(!img.classList.contains('sample-art')) return manageImages(found)
      modal('ภาพประกอบตัวอย่าง','<div class="sample-preview"><b>'+escape(found.name)+'</b></div>'+
        button('detail','กลับไปข้อมูลทะเบียน','ArrowLeft','wide secondary',found.id))
      panel.querySelector('.sample-preview').prepend(img)
    }
  }
}
let pickerOwner='',pickerCurrent='',pickerScanOwner=''
function updatePicker(placeId) {
  pickerCurrent=placeId
  placePickerDialog.innerHTML=locationPicker({places:state.places,selected:placeId,recent:state.placeRecent},pickerOwner)
  if(!placePickerDialog.open) placePickerDialog.showModal()
  const input=placePickerDialog.querySelector('#location-search')
  if(input)input.focus({preventScroll:true})
}
function openPlacePicker(owner) {
  const field=panel.querySelector('[data-owner="'+CSS.escape(owner)+'"] [name=placeId]')
  if(!field)return
  pickerOwner=owner
  updatePicker(field.value)
}
function choosePlace(id) {
  const owner=pickerOwner
  const form=panel.querySelector('[data-owner="'+CSS.escape(owner)+'"]')?.closest('form')
  const node=state.places.byId.get(id)
  if(!form||!node)return notify('ไม่พบที่เก็บ กรุณาเลือกอีกครั้ง')
  form.elements.placeId.value=id
  form.querySelector('.picked-name').textContent=node.id?node.name:'ยังไม่ระบุที่เก็บ'
  form.querySelector('.picked-path').textContent=node.path
  form.querySelector('.picked-code').textContent=node.code
  state.placeRecent=[id,...state.placeRecent.filter(x=>x!==id)].slice(0,5)
  placePickerDialog.close()
}
placePickerDialog.addEventListener('click',e=>{
  const target=e.target.closest('button[data-act]')
  if(!target)return
  const {act,id}=target.dataset
  if(act==='close-picker')return placePickerDialog.close()
  if(act==='picker-level'||act==='recent-place')return updatePicker(id)
  if(act==='picker-select')return choosePlace(id)
  if(act==='picker-create')return showPlaceEditor('create',pickerCurrent,true)
  if(act==='scan-location'){
    pickerScanOwner=pickerOwner
    const actions=placePickerDialog.querySelector('.location-actions')
    actions.insertAdjacentHTML('afterend','<div class="picker-camera"><video muted playsinline></video><button data-act="camera" class="secondary wide">เปิดกล้องอ่าน QR</button></div>')
    return
  }
})
placePickerDialog.addEventListener('input',e=>{
  if(e.target.id!=='location-search')return
  const term=e.target.value.trim().toLocaleLowerCase()
  const status=placePickerDialog.querySelector('#location-match')
  let matches=0
  for(const row of placePickerDialog.querySelectorAll('.picker-children [data-id]')){
    const node=state.places.byId.get(row.dataset.id)
    const found=!term||[node?.name,node?.code,node?.path].some(x=>x?.toLocaleLowerCase().includes(term))
    row.hidden=!found
    if(found)matches++
  }
  status.textContent=term?(matches+' ตำแหน่ง · แตะเพื่อเปิด'): ''
  if(term)for(const node of state.places.list.filter(p=>[p.name,p.code,p.path].some(x=>x.toLocaleLowerCase().includes(term))).slice(0,30)){
    if(placePickerDialog.querySelector('[data-act="search-result"][data-id="'+CSS.escape(node.id)+'"]'))continue
    const row=document.createElement('button')
    row.type='button';row.className='row picker-row';row.dataset.act='search-result';row.dataset.id=node.id
    row.innerHTML='<span class="grow"><b>'+escape(node.name)+'</b><small>'+escape(node.code+' · '+node.path)+'</small></span>'+icon('ChevronRight',16)
    placePickerDialog.querySelector('.picker-children').append(row)
  }
  if(!term)placePickerDialog.querySelectorAll('[data-act="search-result"]').forEach(n=>n.remove())
})
placePickerDialog.addEventListener('click',e=>{
  const target=e.target.closest('[data-act="search-result"]')
  if(target)updatePicker(target.dataset.id)
})
async function manageImages(item) {
  if(!item) return
  modal('รูปภาพ','<p class="photo-load">กำลังเปิดรูป…</p>')
  const loading=panel.querySelector('.photo-load')
  try {
    const images=await readPhotos(item)
    if(!loading.isConnected) return
    modal('รูปภาพ',editImages(item))
    const form=panel.querySelector('form')
    form.dataset.item=item.id
    form.dataset.revision=item.photoRevision || ''
    editor=photoEditor(form,images)
  } catch {
    if(loading.isConnected) loading.textContent='โหลดรูปไม่ได้ กรุณาตรวจสอบการเชื่อมต่อแล้วเปิดทะเบียนอีกครั้ง'
  }
}
function scanner() {
  modal('สแกน QR',`<video muted playsinline hidden></video>
    <button data-act="camera" class="secondary wide">เปิดกล้องสแกน QR</button>
    <form id="lookup"><label>รหัสทะเบียนหรือรหัสที่เก็บ<input name="code" placeholder="TL-DR-0001 หรือ B01-R01" required></label>
    <button class="primary">ค้นหาในคลัง</button></form>`)
}
async function scan() {
  const request=++requestNumber
  const video=$('video')
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  try {
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false})
    if(request!==requestNumber) return stream.getTracks().forEach(t=>t.stop())
    camera=stream
    video.srcObject=camera
    video.hidden=false
    await video.play()
    if(request!==requestNumber) return
    $('[data-act="camera"]').hidden=true
    const read=()=>{
      if(request!==requestNumber) return
      canvas.width=Math.min(640,video.videoWidth)
      canvas.height=canvas.width*video.videoHeight/video.videoWidth
      if(canvas.width && canvas.height) {
        ctx.drawImage(video,0,0,canvas.width,canvas.height)
        const img=ctx.getImageData(0,0,canvas.width,canvas.height)
        const qr=jsQR(img.data,img.width,img.height)
        if(qr) {
          const picking=Boolean(pickerScanOwner)
          stopVideo()
          if(picking) {
            pickerScanOwner=''
            const text=qr.data.trim()
            const place=text.includes('#place/')?state.places.byId.get(text.split('#place/').pop()):state.places.byCode.get(text.toUpperCase())
            return place?.id?choosePlace(place.id):notify('QR นี้ไม่ใช่ที่จัดเก็บ')
          }
          scanner();findCode(qr.data);return
        }
      }
      setTimeout(read,160)
    }
    read()
  } catch {
    if(request===requestNumber) {stopVideo();notify('เปิดกล้องไม่ได้ กรุณาอนุญาตกล้องหรือกรอกรหัส')}
  }
}
function label(id) {
  const item=state.items.find(i=>i.id===id)
  if(!item) return notify('ไม่พบทะเบียน')
  modal('ฉลาก QR','<div class="label"><canvas></canvas><div><b>'+escape(item.name)+'</b><span>'+escape(id)+'</span></div></div>'+button('print-now','พิมพ์ฉลาก','Printer','primary wide'))
  QRCode.toCanvas($('.label canvas'),(trial?trialURL:liveURL)+'#item/'+id,{width:300,margin:3})
  if(trial) $('.label').insertAdjacentHTML('afterend','<p>ฉลากทดลองเปิดชุดตัวอย่างในหน้าใหม่ รายการที่เพิ่มเองจะค้นหาได้เฉพาะในหน้านี้</p>')
}

function placeLabel(id) {
  const p=state.places.byId.get(id)
  if(!p?.id) return notify('ไม่พบที่เก็บ')
  modal('ฉลาก QR ที่จัดเก็บ','<div class="label place-label"><canvas></canvas><div><b>'+escape(p.name)+'</b><strong>'+p.code+'</strong><span>'+escape(p.path)+'</span></div></div>'+
    '<p>'+(trial?'โหมดทดลอง · ที่เก็บที่สร้างใหม่สแกนได้ภายในหน้าที่ทดลองอยู่เท่านั้น':'สแกนเพื่อดูของในตำแหน่งนี้และที่เก็บย่อยทั้งหมด')+'</p>'+
    button('print-now','พิมพ์ฉลาก','Printer','primary wide'))
  QRCode.toCanvas($('.label canvas'),(trial?trialURL:liveURL)+'#place/'+id,{width:480,margin:4,errorCorrectionLevel:'M'})
}
function showPlaceEditor(kind,id,inline=false) {
  const p=state.places.byId.get(id)
  if(!p || (!p.id && kind!=='create')) return notify('ไม่พบที่เก็บ')
  placeEditor.innerHTML=placeForm(state.places,kind,p)
  const form=placeEditor.querySelector('form')
  form.dataset.operation=crypto.randomUUID()
  form.dataset.inline=inline?'yes':'no'
  updatePlaceFields(form,state.places)
  placeEditor.showModal()
}
placeEditor.oncancel=e=>{if(busy) e.preventDefault()}
placeEditor.onclose=()=>{if(!placeEditor.open) placeEditor.replaceChildren()}
placeEditor.addEventListener('submit',async e=>{
  e.preventDefault()
  if(busy || !state.online) return
  const form=e.target
  const input={...Object.fromEntries(new FormData(form)),codes:[]}
  const error=form.querySelector('.form-error')
  error.textContent=''
  busy=true
  form.inert=true
  try {
    const result=await save('place',input,state.user,form.dataset.operation)
    if(!form.isConnected) return
    if(input.kind==='create' && !state.places.byId.has(result.placeId)) {
      state.places=indexPlaces(result.tree,state.items)
    }
    placeEditor.close()
    if(form.dataset.inline==='yes') {
      const ownerForm=panel.querySelector('.place-picker')?.closest('form')
      const pick=ownerForm?.elements.placeId
      const node=state.places.byId.get(result.placeId)
      if(pick&&node) {
        pick.value=node.id
        ownerForm.querySelector('.picked-name').textContent=node.name
        ownerForm.querySelector('.picked-path').textContent=node.path
        ownerForm.querySelector('.picked-code').textContent=node.code
      }
      if(placePickerDialog.open) updatePicker(result.placeId)
    } else {
      go('places',{placePage:result.placeId})
      notify(input.kind==='delete'?'ลบที่เก็บแล้ว':'บันทึกที่เก็บแล้ว')
    }
  } catch(err) {
    error.textContent=err.code?'บันทึกไม่ได้ กรุณาตรวจสอบการเชื่อมต่อและสิทธิ์':err.message
  } finally {
    busy=false
    form.inert=false
    for(const submit of document.querySelectorAll('dialog .submit')) submit.disabled=!state.online
  }
})

async function copyTrialLink() {
  try {
    await navigator.clipboard.writeText(trialURL)
    notify('คัดลอกลิงก์ทดลองแล้ว')
  } catch {
    modal('ลิงก์ทดลอง','<label>คัดลอกลิงก์นี้เพื่อส่งให้ผู้ทดสอบ<input type="text" readonly value="'+escape(trialURL)+'"></label>')
    panel.querySelector('input').select()
  }
}

function sampleDialog(removing) {
  const title=removing?'ล้างข้อมูลตัวอย่างทั้งหมด':'เพิ่มข้อมูลตัวอย่าง'
  const explanation=removing ?
    'ล้างทะเบียน DEMO ทั้ง '+sampleCount+' รายการ พร้อมประวัติยืม–คืนและสต็อกตัวอย่าง'+(trial?'ในหน้านี้ รายการที่เพิ่มเองจะยังอยู่':'ในทุกอุปกรณ์ ข้อมูลจริงจะยังอยู่ครบ') :
    'เพิ่มทะเบียนตัวอย่าง '+sampleCount+' รายการในคลัง พร้อมภาพการ์ตูน รายการยืม และการแจ้งเตือน ตัวอย่างใช้รหัส DEMO และรวมอยู่ในยอดหน้าแรกจนกว่าจะล้าง'
  modal(title,'<p>'+explanation+'</p><form data-action="'+(removing?'purge':'seed')+'"><div role="alert" class="form-error"></div><div class="commands">'+button('close','ยกเลิก','','secondary')+'<button type="submit" class="submit '+(removing?'remove':'primary')+'">'+(removing?'ยืนยันล้าง':'ยืนยันเพิ่ม')+'</button></div></form>')
}
document.addEventListener('click',e=>{
  const target=e.target.closest('button[data-act]')
  if(!target || busy) return
  const {act,id}=target.dataset
  if(act==='login' && !trial) return enter()
  if(act==='close') return close()
  if(act==='cancel-place') return placeEditor.close()
  if(act==='logout' && !trial) return signout()
  if(act==='copy-trial' && publicTrial) return copyTrialLink()
  if(!state.user) return
  if(act==='retry') return start()
  if(act==='theme') {
    state.dark=!state.dark
    try {localStorage.setItem('tv365-theme',state.dark?'dark':'light')}catch{}
    theme();render();return
  }
  if(!state.online) return notify('กำลังรอการเชื่อมต่อ')
  if(act==='choose-place') {
    const form=target.closest('form')
    const picker=form?.querySelector('.place-picker')
    if(picker) {
      picker.dataset.owner=form.dataset.operation||crypto.randomUUID()
      return openPlacePicker(picker.dataset.owner)
    }
    return
  }
  if(Object.hasOwn(pages,act)) return go(act)
  if(act==='open-place') return go('places',{placePage:id})
  if(act==='place-filter') return go('inventory',{place:id?'id:'+id:'none'})
  if(act==='place-qr') return placeLabel(id)
  if(act==='move') {
    const item=state.items.find(i=>i.id===id)
    if(item) modal('ย้ายที่เก็บ',moveForm(item,state.places))
    return
  }
  if(act==='inline-place') return showPlaceEditor('create',panel.querySelector('[name=placeId]').value,true)
  if(act==='new-place'||act==='edit-place'||act==='delete-place') return showPlaceEditor(act==='new-place'?'create':act==='edit-place'?'edit':'delete',id)
  if(act==='filters') return modal('ตัวกรองคลัง',filterPanel(state))
  if(act==='clear') return go('inventory')
  if(act==='seed'||act==='purge') return sampleDialog(act==='purge')
  if(act==='group') {state.page='inventory';state.group=id;render();window.scrollTo(0,0);return}
  if(act==='detail') return findCode(id)
  if(act==='photos') return manageImages(state.items.find(i=>i.id===id))
  if(act==='camera') return scan()
  if(act==='scan') return scanner()
  if(act==='label') return label(id)
  if(act==='print-now') return window.print()
  if(act==='help') return modal('คู่มือการใช้งาน','<h3>เริ่มใช้งาน</h3><p>กดเพิ่มรายการ เลือกกลุ่มและตรวจรหัสย่อ เครื่องมือจะได้รับรหัสรายชิ้น ส่วนอะไหล่และวัสดุจะมียอดคงเหลือ</p><h3>ทำรายการ</h3><p>เลือกยืมหรือรับคืนจากหน้าแรก ติ๊กเครื่องมือที่ส่งมอบจริง รับเข้าและเบิกออกใช้หน่วยเดียวกับทะเบียน</p><h3>รุ่น '+version+'</h3><p>ไปที่ ตั้งค่า → จัดการที่จัดเก็บ เริ่มจากพื้นที่ แล้วเพิ่มห้อง ตู้ ชั้น และกล่องได้ตามต้องการ เลือกเก็บของได้ทุกระดับ แตะฉลาก QR เพื่อพิมพ์และสแกนดูของรวมที่เก็บย่อย เปิดทะเบียนแล้วกดย้ายที่เก็บเพื่อเปลี่ยนตำแหน่ง</p><h3>รุ่น 0.5.0</h3><p>'+(trial?'ทดลองได้ทันที ข้อมูลและรูปที่เพิ่มใช้ได้ในหน้านี้เท่านั้น รีเฟรชเพื่อเริ่มใหม่':'คลังจริงเปิดให้บัญชี Google ที่ได้รับสิทธิ์เท่านั้น')+'</p><h3>รุ่น 0.4.0</h3><p>ชุดตัวอย่างมี 30 รายการพร้อมภาพการ์ตูน แตะที่รูปในหน้าข้อมูลทะเบียนเพื่อดูภาพใหญ่ ชุดเดิมจะได้รายการเพิ่มโดยอัตโนมัติ</p><h3>รุ่น 0.3.0</h3><p>เพิ่มรูปได้สูงสุด 5 รูป ถ่ายด้วยกล้องหรือเลือกรูปจากเครื่อง แตะภาพเพื่อขยาย ตั้งเป็นรูปหลัก หรือนำออก ระบบย่อรูปให้ก่อนบันทึก แตะรูปในหน้าทะเบียนเพื่อจัดการรูปภายหลัง</p><h3>รุ่น 0.2.0</h3><p>เลือกกลุ่มในคลัง หรือกดตัวกรองเพื่อเลือกหลายเงื่อนไข ล้างตัวกรองจะล้างคำค้นด้วย</p><p>เมนูพิเศษในตั้งค่าใช้เพิ่มและล้างชุดตัวอย่าง DEMO ได้ แยกใบยืมรหัส DEMO ออกจากรายการที่เพิ่มเอง</p><h3>รุ่น 0.1.0</h3><p>รองรับฉลาก QR สำหรับพิมพ์ผ่านเบราว์เซอร์และประวัติ 50 รายการล่าสุด ต้องออนไลน์เพื่อบันทึก</p>')
  if(act==='event') {
    const rec=state.events.find(i=>i.id===id)
    return modal(actions[rec.action],'<p>'+escape(rec.description)+'</p><p>'+escape(rec.note)+'</p>'+rec.codes.map(c=>button('detail',escape(c),'Package','row',c)).join('')+
      (rec.placeId && state.places.byId.has(rec.placeId)?button('open-place','เปิดที่จัดเก็บ','MapPin','secondary wide',rec.placeId):''))
  }
  if(act==='add') {
    const selected=state.page==='places'?state.placePage:state.place.startsWith('id:')?state.place.slice(3):''
    modal('เพิ่มรายการ',registration(state.group||'TL',state.places,selected))
    editor=photoEditor(panel.querySelector('form'))
    return refreshRegister(panel.querySelector('form'),state.items,'group')
  }
  if(quick[act]) {
    modal(quick[act][0],transaction(act,state.items,id))
    const form=panel.querySelector('form')
    if(!form) return
    if(act==='back') refreshReturn(form,state.items)
    for(const choice of form.querySelectorAll('[type=checkbox]')) choice.checked=choice.value===id
  }
})

document.addEventListener('change',e=>{
  const el=e.target
  if(el.id==='place-jump') go('places',{placePage:el.value})
  if(el.name==='parent') updatePlaceFields(el.form,state.places)
  if(el.name==='placeId') panel.querySelector('.picked-path').textContent=state.places.byId.get(el.value)?.path||'เลือกได้ทุกระดับ'
})
document.addEventListener('input',e=>{
  const el=e.target
  if(el.id==='search' && state.online) {
    state.page='inventory'
    state.term=el.value
    $('#content').innerHTML=inventory(state)
    for(const link of document.querySelectorAll('nav button')) {
      link.classList.toggle('active',link.dataset.act==='inventory')
    }
    return
  }
  if(el.form?.dataset.action==='add' && ['prefix','group','typeName','mode'].includes(el.name)) refreshRegister(el.form,state.items,el.name)
  if(el.name==='loanId') refreshReturn(el.form,state.items)
})

panel.addEventListener('submit',async e=>{
  e.preventDefault()
  const form=e.target
  if(busy || !state.online) return
  const data=new FormData(form)
  if(form.id==='lookup') return findCode(data.get('code'))
  if(form.id==='filter-form') {
    Object.assign(state,Object.fromEntries(data))
    close()
    render()
    return
  }
  const input=Object.fromEntries([...data.entries()].map(([k,v])=>[k,v.trim()]))
  input.batch=form.dataset.batch
  input.codes=data.getAll('codes')
  const {action,operation}=form.dataset
  if(action==='print') return label(input.codes[0])
  const error=form.querySelector('.form-error')
  const submit=form.querySelector('.submit')
  error.textContent=''
  busy=true
  form.inert=true
  const original=submit.innerHTML
  submit.textContent=trial?'กำลังบันทึกในหน้านี้…':'กำลังยืนยันกับฐานข้อมูล…'
  try {
    if(action==='seed'||action==='purge') {
      if(action==='purge' && !input.batch) throw new Error('ไม่มีข้อมูลตัวอย่าง')
      await setSamples(action==='purge'?input.batch:'',day)
      if(form.isConnected) {
        go(action==='seed'?'home':'settings')
        notify(action==='seed'?'เพิ่มข้อมูลตัวอย่างแล้ว':'ล้างข้อมูลตัวอย่างแล้ว')
      }
      return
    }
    if(action==='add'||action==='photos') {
      input.photos=await editor.read()
      input.itemId=form.dataset.item
      input.revision=form.dataset.revision
      if(!form.isConnected || !state.online) return
    }
    const result=await save(action,input,state.user,operation)
    if(form.isConnected) {
      close()
      notify(actions[action]+'สำเร็จ · '+(result.codes.length===1?result.codes[0]:result.codes.length+' รายการ'))
    }
  } catch(err) {
    error.textContent=err.code ? 'บันทึกไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อและสิทธิ์ ('+err.code+')' : err.message
  } finally {
    form.inert=false
    busy=false
    submit.disabled=!state.online
    submit.innerHTML=original
  }
})
