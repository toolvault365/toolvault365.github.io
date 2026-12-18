import {icon,button} from './view.js'

const limit=5
const maxBytes=150*1024
const jpeg='data:image/jpeg;base64,'
export const photoFields=`
  <section class="photo-box" aria-label="รูปภาพ">
    <div class="photo-head"><b>รูปภาพ</b><small class="photo-count"></small></div>
    <div class="photo-strip"></div>
    <div class="photo-buttons">
      ${button('take-photo','ถ่ายรูป','Camera','secondary')}
      ${button('pick-photo','เลือกรูป','ImagePlus','secondary')}
    </div>
    <input class="pick-file" type="file" hidden accept="image/*" multiple>
    <input class="take-file" type="file" hidden accept="image/*" capture="environment">
    <details><summary>มุมถ่ายที่แนะนำ</summary>
    <small>ภาพรวม · มุมอื่นหรืออุปกรณ์ที่มาด้วย · ป้ายสเปกหรือ Serial Number · ใบเสร็จหรือใบรับประกัน · ที่จัดเก็บ</small></details>
    <div role="status" class="photo-message"></div>
  </section>`

function compress(source,edge,ceiling) {
  const width=source.videoWidth||source.naturalWidth||source.width
  const height=source.videoHeight||source.naturalHeight||source.height
  if(!width||!height) throw new Error('ยังไม่มีภาพ')
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d',{alpha:false})
  let ratio=Math.min(1,edge/Math.max(width,height))
  while(true) {
    canvas.width=Math.max(1,Math.round(width*ratio))
    canvas.height=Math.max(1,Math.round(height*ratio))
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(source,0,0,canvas.width,canvas.height)
    for(const quality of [.84,.73,.62]) {
      const data=canvas.toDataURL('image/jpeg',quality)
      if(!data.startsWith(jpeg)) throw new Error('สร้างรูปไม่ได้')
      const base64=data.slice(jpeg.length)
      if(base64.length*3/4<=ceiling) return base64
    }
    if(Math.max(canvas.width,canvas.height)<64) throw new Error('ย่อรูปไม่ได้')
    ratio*=.8
  }
}

async function decode(url) {
  const image=new Image()
  image.src=url
  await image.decode()
  return image
}

export async function preparePhotos(images) {
  if(!images.length) return {images:[],thumb:null}
  const main=await decode(jpeg+images[0])
  return {images,thumb:compress(main,144,7000)}
}

export function photoEditor(form,initial=[]) {
  const box=form.querySelector('.photo-box')
  const message=box.querySelector('.photo-message')
  const strip=box.querySelector('.photo-strip')
  const gallery=box.querySelector('.pick-file')
  const nativeCamera=box.querySelector('.take-file')
  const images=initial.slice()
  const overlay=document.createElement('dialog')
  overlay.className='photo-overlay'
  document.body.append(overlay)
  let processing=false,stream
  function stop() {
    stream?.getTracks().forEach(track=>track.stop())
    stream=null
    overlay.close()
    overlay.replaceChildren()
  }
  function visibility() {
    if(document.hidden && overlay.querySelector('video')) stop()
  }
  document.addEventListener('visibilitychange',visibility)
  overlay.oncancel=e=>{e.preventDefault();stop()}
  function draw() {
    box.querySelector('.photo-count').textContent=images.length+' / '+limit
    strip.innerHTML=images.map((url,i)=>`<button type="button" aria-label="ดูรูปที่ ${i+1}" data-index="${i}">
      <img alt="" src="${jpeg+url}">${i===0?'<span>รูปหลัก</span>':''}</button>`).join('')
    for(const btn of box.querySelectorAll('button')) btn.disabled=processing || (images.length>=limit && btn.dataset.act!==undefined)
    box.querySelector('.photo-buttons').hidden=images.length>=limit
    if(images.length===limit && !processing) message.textContent='ครบ 5 รูปแล้ว แตะภาพเพื่อเปลี่ยนรูปหลักหรือลบ'
  }
  async function select(files) {
    if(processing) return
    processing=true
    draw()
    const room=limit-images.length
    let failed=0
    for(const file of Array.from(files).slice(0,room)) {
      if(!form.isConnected) break
      message.textContent='กำลังย่อรูป…'
      const url=URL.createObjectURL(file)
      try {
        const image=await decode(url)
        images.push(compress(image,1440,maxBytes))
        image.src=''
      } catch {failed++}
      finally {URL.revokeObjectURL(url)}
    }
    processing=false
    message.textContent=''
    draw()
    if(failed) message.textContent='เปิดรูปไม่ได้ '+failed+' รูป ลองใช้ JPEG หรือ PNG'
    else if(files.length>room) message.textContent='เพิ่มได้สูงสุด 5 รูป บันทึกเฉพาะ '+room+' รูปแรกที่เลือก'
  }
  for(const input of [gallery,nativeCamera]) input.onchange=()=>{
    const files=[...input.files]
    input.value=''
    if(files.length) select(files)
  }
  function preview(index) {
    overlay.setAttribute('aria-label','ดูรูปขยาย')
    overlay.innerHTML=`<div class="viewer-head"><b>รูป ${index+1} / ${images.length}</b>${button('dismiss','ปิด','X')}</div>
    <img class="enlarged" src="${jpeg+images[index]}" alt="รูปที่ ${index+1}">
    <div class="viewer-nav">${button('before','ก่อนหน้า','ChevronLeft')}${button('after','ถัดไป','ChevronRight')}</div>
    <div class="photo-buttons">${button('pin',index?'ตั้งเป็นรูปหลัก':'รูปหลัก','Check','primary')}${button('remove','นำรูปออก','Trash2','secondary danger')}</div>`
    overlay.querySelector('[data-act="pin"]').disabled=index===0
    overlay.querySelector('.viewer-nav').hidden=images.length<2
    overlay.onclick=e=>{
      const act=e.target.closest('button')?.dataset.act
      if(act==='before') return preview((index+images.length-1)%images.length)
      if(act==='after') return preview((index+1)%images.length)
      if(act==='pin') images.unshift(...images.splice(index,1))
      else if(act==='remove') images.splice(index,1)
      else if(act!=='dismiss') return
      message.textContent=''
      stop()
      draw()
    }
    if(!overlay.open) overlay.showModal()
  }
  async function camera() {
    if(!navigator.mediaDevices?.getUserMedia) return nativeCamera.click()
    overlay.setAttribute('aria-label','ถ่ายรูป')
    overlay.innerHTML=`<div class="viewer-head"><b>ถ่ายรูป</b>${button('dismiss','ปิด','X')}</div>
      <video muted autoplay playsinline></video><p role="status">กำลังเปิดกล้อง…</p>
      <div class="photo-buttons">${button('capture','ถ่ายรูป','Camera','primary')}${button('device','กล้องของเครื่อง','','secondary')}</div>`
    const video=overlay.querySelector('video')
    const info=overlay.querySelector('p')
    const capture=overlay.querySelector('[data-act=capture]')
    capture.disabled=true
    overlay.onclick=e=>{
      const act=e.target.closest('button')?.dataset.act
      if(act==='dismiss') return stop()
      if(act==='device') {stop();nativeCamera.click();return}
      if(act==='capture') {
        try {
          images.push(compress(video,1440,maxBytes))
          stop()
          message.textContent=''
          draw()
        } catch {info.textContent='บันทึกรูปไม่ได้ กรุณาลองอีกครั้ง'}
      }
    }
    overlay.showModal()
    try {
      const media=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1440}},audio:false})
      if(!video.isConnected) return media.getTracks().forEach(t=>t.stop())
      stream=media
      video.srcObject=media
      await video.play()
      capture.disabled=false
      info.textContent=''
    } catch {
      if(!video.isConnected) return
      stream?.getTracks().forEach(t=>t.stop())
      video.hidden=true
      capture.hidden=true
      info.textContent='เปิดกล้องในแอปไม่ได้ กรุณาอนุญาตกล้อง หรือใช้กล้องของเครื่อง'
    }
  }
  box.onclick=e=>{
    const btn=e.target.closest('button')
    if(!btn || processing || form.inert) return
    if(btn.dataset.index!==undefined) return preview(Number(btn.dataset.index))
    if(images.length>=limit) return
    if(btn.dataset.act==='take-photo') camera()
    if(btn.dataset.act==='pick-photo') gallery.click()
  }
  draw()
  return {
    async read() {
      if(processing) throw new Error('กรุณารอให้ย่อรูปเสร็จก่อน')
      return preparePhotos(images.slice())
    },
    destroy() {
      document.removeEventListener('visibilitychange',visibility)
      stop()
      overlay.remove()
    }
  }
}
