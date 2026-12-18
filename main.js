import '@fontsource-variable/noto-sans-thai'
import './style.css'
import {backend,trial,publicTrial,trialURL,liveURL} from './backend.js'
import {day,readPhotos} from './store.js'
import {photoEditor} from './photos.js'
import {setSamples,sampleCount} from './samples.js'
import {clearFilters,filterPanel} from './view.js'
import {version} from './package.json'
import {subscribe,save,actions} from './store.js'
import {escape,button,tool,empty,signin,shell,dashboard,inventory,history,warningList,settings,quick} from './view.js'
import {registration,transaction,refreshRegister,refreshReturn,detail,editImages} from './forms.js'
import QRCode from 'qrcode'
import jsQR from 'jsqr'

const $=selector=>document.querySelector(selector)
const root=$('#root'), panel=$('#panel')
const state={user:null,online:false,items:[],events:[],page:'home',...clearFilters,batch:'',dark:false}
try { state.dark=localStorage.getItem('tv365-theme')==='dark' } catch {}
const pages = {
  home:dashboard, inventory, settings,
  history: s=>'<div class="heading"><h1>ประวัติ</h1><small>50 รายการล่าสุด</small></div><section class="card">'+history(s.events)+'</section>',
  alerts: s=>'<div class="heading"><h1>การแจ้งเตือน</h1></div><section class="card">'+warningList(s.items,true)+'</section>'
}
let stop=()=>{},authSequence=0,noticeTimer,camera,requestNumber=0,busy=false
let requestedCode=location.hash.startsWith('#item/')?location.hash.slice(6):''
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
  Object.assign(state,{user:null,items:[],events:[],page:'home',online:false,...clearFilters,batch:''})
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
function go(page) {
  close()
  Object.assign(state,{page,...clearFilters})
  render()
  window.scrollTo(0,0)
}
function findCode(raw) {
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
    <form id="lookup"><label>หรือกรอกรหัสทะเบียน<input name="code" placeholder="TL-DR-0001" required></label>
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
        if(qr) {stopVideo();scanner();findCode(qr.data);return}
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
  if(Object.hasOwn(pages,act)) return go(act)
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
  if(act==='help') return modal('คู่มือการใช้งาน','<h3>เริ่มใช้งาน</h3><p>กดเพิ่มรายการ เลือกกลุ่มและตรวจรหัสย่อ เครื่องมือจะได้รับรหัสรายชิ้น ส่วนอะไหล่และวัสดุจะมียอดคงเหลือ</p><h3>ทำรายการ</h3><p>เลือกยืมหรือรับคืนจากหน้าแรก ติ๊กเครื่องมือที่ส่งมอบจริง รับเข้าและเบิกออกใช้หน่วยเดียวกับทะเบียน</p><h3>รุ่น '+version+'</h3><p>'+(trial?'ทดลองได้ทันที ข้อมูลและรูปที่เพิ่มใช้ได้ในหน้านี้เท่านั้น รีเฟรชเพื่อเริ่มใหม่':'คลังจริงเปิดให้บัญชี Google ที่ได้รับสิทธิ์เท่านั้น')+'</p><h3>รุ่น 0.4.0</h3><p>ชุดตัวอย่างมี 30 รายการพร้อมภาพการ์ตูน แตะที่รูปในหน้าข้อมูลทะเบียนเพื่อดูภาพใหญ่ ชุดเดิมจะได้รายการเพิ่มโดยอัตโนมัติ</p><h3>รุ่น 0.3.0</h3><p>เพิ่มรูปได้สูงสุด 5 รูป ถ่ายด้วยกล้องหรือเลือกรูปจากเครื่อง แตะภาพเพื่อขยาย ตั้งเป็นรูปหลัก หรือนำออก ระบบย่อรูปให้ก่อนบันทึก แตะรูปในหน้าทะเบียนเพื่อจัดการรูปภายหลัง</p><h3>รุ่น 0.2.0</h3><p>เลือกกลุ่มในคลัง หรือกดตัวกรองเพื่อเลือกหลายเงื่อนไข ล้างตัวกรองจะล้างคำค้นด้วย</p><p>เมนูพิเศษในตั้งค่าใช้เพิ่มและล้างชุดตัวอย่าง DEMO ได้ แยกใบยืมรหัส DEMO ออกจากรายการที่เพิ่มเอง</p><h3>รุ่น 0.1.0</h3><p>รองรับฉลาก QR สำหรับพิมพ์ผ่านเบราว์เซอร์และประวัติ 50 รายการล่าสุด ต้องออนไลน์เพื่อบันทึก</p>')
  if(act==='event') {
    const rec=state.events.find(i=>i.id===id)
    return modal(actions[rec.action],'<p>'+escape(rec.description)+'</p><p>'+escape(rec.note)+'</p>'+rec.codes.map(c=>button('detail',escape(c),'Package','row',c)).join(''))
  }
  if(act==='add') {
    modal('เพิ่มรายการ',registration(state.group||'TL'))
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
