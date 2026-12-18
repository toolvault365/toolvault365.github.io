import {escape,button,tool,icon,inventoryRows,empty} from './view.js'
import {levels,shortLevel} from './places.js'

const option=(id,text,selected)=>`<option value="${escape(id)}" ${id===selected?'selected':''}>${escape(text)}</option>`
const title=p=>p.code+' · '+p.path
export const placeOptions=(places,selected='',none='ยังไม่ระบุ')=>
  option('',none,selected)+places.list.map(p=>option(p.id,title(p),selected)).join('')

export function placePicker(places,selected='') {
  const location=places.byId.get(selected)
  return `<section class="place-picker"><input type="hidden" name="placeId" value="${escape(selected)}">
    <div class="picked-summary"><span class="tile blue">${icon('MapPin')}</span><div class="grow"><b class="picked-name">${escape(location?.name||'ยังไม่ระบุที่เก็บ')}</b>
    <small class="picked-path">${escape(location?.path||'แตะเพื่อเลือกอาคาร ห้อง และตำแหน่งย่อย')}</small><small class="picked-code">${escape(location?.code||'')}</small></div></div>
    <div class="place-pick-actions">${button('choose-place','เลือกตำแหน่ง','FolderTree','secondary grow')}${button('inline-place','เพิ่ม','Plus','link')}</div>
    </section>`
}

export function moveForm(item,places) {
  return `<form data-action="move">
    <input type="hidden" name="codes" value="${escape(item.id)}">
    <input type="hidden" name="from" value="${escape(item.placeId)}">
    <div class="place-origin"><b>${escape(item.name)}</b><small>จาก · ${escape(item.location||'ยังไม่ระบุ')}</small></div>
    ${placePicker(places,item.placeCode?item.placeId:'')}
    ${item.mode==='stock'?'<small>ย้ายทั้งทะเบียน ยอดคงเหลือและต้นทุนไม่เปลี่ยน</small>':''}
    <label>หมายเหตุ<input name="note" maxlength="120" placeholder="เช่น จัดตู้ใหม่"></label>
    <div class="form-error" role="alert"></div>
    <button type="submit" class="primary submit">ยืนยันย้ายที่เก็บ</button></form>`
}

function childRow(p) {
  return `<button class="row place-child" data-act="open-place" data-id="${escape(p.id)}">
    <span class="tile blue">${icon(['','Warehouse','FolderTree','Boxes','Package','MapPin'][p.depth])}</span>
    <span class="grow"><b>${escape(p.name)}</b><small>${p.code}</small></span>
    <span class="place-count">${p.members.length} รายการ</span>${icon('ChevronRight',17)}</button>`
}
export function placesPage({places,placePage}) {
  const p=places.byId.get(placePage) || places.root
  const current=Boolean(p.id)
  const crumbs=[places.root,...p.trail].map(n=>n===p?'<b>'+escape(n.name)+'</b>':button('open-place',escape(n.name),'','link',n.id)).join(icon('ChevronRight',14))
  const add=p.depth<5?button('new-place','เพิ่ม'+shortLevel[p.depth+1],'Plus','primary compact',p.id):''
  const intro=current?
    `<section class="card place-info">
      <div class="place-top"><span class="tile blue">${icon('MapPin',24)}</span>
      <div class="grow"><small>${levels[p.depth]} · ระดับ ${p.depth}/5</small><h2>${escape(p.name)}</h2><strong>${p.code}</strong></div></div>
      <div class="place-tools">${button('place-qr','ฉลาก QR','QrCode','link',p.id)}
      ${button('edit-place','แก้ไข / ย้าย','Pencil','link',p.id)}
      ${button('delete-place','ลบ','Trash2','danger',p.id)}</div></section>`:
    `<div class="place-intro blueprint"><b>เลือกเก็บของได้ทุกระดับ</b><div>พื้นที่ → ห้อง → ตู้ → ชั้น → กล่อง</div></div>`
  const children=p.depth===5?'':`<section class="card">
    <div class="panel-head"><h2>${levels[p.depth+1]} <small>· ${p.children.length}</small></h2>${add}</div>
    ${p.children.map(childRow).join('') || '<small class="place-hint">'+(current?'วางของที่นี่ได้เลย หรือเพิ่มระดับย่อย':'เริ่มจากเพิ่มอาคารช่างหรือพื้นที่')+'</small>'}
    </section>`
  const jump=places.list.length?`<select id="place-jump" aria-label="ไปยังที่จัดเก็บ">${placeOptions(places,p.id,'ไปยังที่จัดเก็บ · ทั้งหมด')}</select>`:''
  const contents=current?
    `<section class="card place-contents"><div class="panel-head"><div><h2>ของในที่เก็บ · ${p.members.length} รายการ</h2>
      <small>ที่นี่ ${p.direct.length} · ระดับย่อย ${p.members.length-p.direct.length} · ถูกยืม ${p.members.filter(i=>i.loanId).length}</small></div>
      ${button('place-filter','ดูในคลัง','Package','link',p.id)}</div>
    ${p.members.length?inventoryRows(p.members):empty('ยังไม่มีของในที่เก็บนี้','แตะ + เพิ่มรายการ หรือย้ายของจากคลัง','Package')}</section>`:
    places.root.direct.length?`<section class="card">${button('place-filter','<span class="grow"><b>ยังไม่ผูกที่เก็บ · '+places.root.direct.length+' รายการ</b><small>รวมรายการเดิมที่ระบุด้วยข้อความ</small></span>'+icon('ChevronRight',16),'Package','row','')}</section>`:''
  return `<div class="heading"><h1>จัดการที่จัดเก็บ</h1>${button('inventory','คลัง','Package','link place-open')}</div>
    <div class="place-page">${current?'<nav class="place-trail" aria-label="เส้นทางที่เก็บ">'+crumbs+'</nav>':jump}
    ${intro}${children}${contents}</div>`
}

export function placeForm(places,kind,p) {
  const adding=kind==='create', removing=kind==='delete'
  const parent=adding?(p.depth===5?p.parent:p.id):p.parent
  const parents=[places.root,...places.list].filter(n=>adding?n.depth<5:n.depth===p.depth-1)
  const heading=adding?'สร้างที่เก็บ':removing?'ลบที่เก็บ':'แก้ไขที่เก็บ'
  const blocked=removing && (p.children.length || p.direct.length)
  const fields=removing?`<b>${escape(title(p))}</b><p>${blocked?'ยังลบไม่ได้ กรุณาย้ายของและที่เก็บย่อยออกก่อน':'ยืนยันลบที่เก็บว่างนี้หรือไม่ ป้าย QR นี้จะใช้งานไม่ได้อีก'}</p>`:
    `<label>อยู่ภายใน<select name="parent">${parents.map(n=>option(n.id,n.id?title(n):'ระดับบนสุด · อาคารหรือพื้นที่',parent)).join('')}</select></label>
    <label><span id="level-name"></span><input name="name" required maxlength="60" value="${adding?'':escape(p.name)}" autocomplete="off"></label>
    <small id="level-preview"></small>
    ${!adding?'<small>การย้ายจะเปลี่ยนรหัสของที่เก็บนี้และระดับย่อย ป้าย QR เดิมยังใช้ได้</small>':''}`
  return `<div class="dialog-head"><h2 id="place-title">${heading}</h2>${tool('cancel-place','ปิด','X')}</div>
    <div class="body"><form id="place-form">
    <input name="kind" type="hidden" value="${kind}">
    <input name="target" type="hidden" value="${adding?'':escape(p.id)}">
    <input name="revision" type="hidden" value="${escape(p.revision)}">
    ${fields}<div class="form-error" role="alert"></div><div class="commands">
    ${button('cancel-place',blocked?'ปิด':'ยกเลิก','','secondary')}
    ${blocked?'':'<button type="submit" class="submit '+(removing?'remove':'primary')+'">'+(adding?'สร้างที่เก็บ':removing?'ยืนยันลบ':'บันทึก')+'</button>'}
    </div></form></div>`
}

export function updatePlaceFields(form,places) {
  if(!form.elements.parent) return
  const parent=places.byId.get(form.elements.parent.value)
  if(!parent) return
  const depth=parent.depth+1
  form.querySelector('#level-name').textContent='ชื่อ'+levels[depth]
  form.elements.namedItem('name').placeholder=['','อาคารช่าง','ห้องเครื่องมือ','ตู้ A','ชั้น 1','กล่อง C'][depth]
  form.querySelector('#level-preview').textContent='ระดับ '+depth+'/5 · '+(parent.path?parent.path+' / ':'')+levels[depth]
}
