import {groups,actions,isStock,available,day,value} from './store.js'
import {isSampleCode} from './samples.js'
import {photoFields} from './photos.js'
import {placePicker} from './place-ui.js'
import {escape,icon,button,empty,groupTile,status,baht,number,date} from './view.js'

function options(entries,selected) {
  return entries.map(([k,label])=>'<option value="'+escape(k)+'" '+(k===selected?'selected':'')+'>'+escape(label)+'</option>').join('')
}
const select = (label,name,values,selected='') => '<label>'+label+'<select required name="'+name+'">'+options(values,selected)+'</select></label>'
const field = (label,name,attrs='')=>'<label>'+label+'<input maxlength="120" name="'+name+'" '+attrs+'></label>'
const pair = (a,b)=>'<div class="pair">'+a+b+'</div>'
const price = field('ราคาต่อหน่วย (บาท)','price','type="number" inputmode="decimal" min="0" max="999999999" step=".01" required value="0"')
const amount = 'type="number" min="0" max="1000000000" step=".001" inputmode="decimal" required'
const note = field('หมายเหตุ','note')
function form(action,body,submit) {
  return `<form data-action="${action}">${body}<div role="alert" class="form-error"></div>
  <button class="primary submit" type="submit">${icon('Check')}${submit}</button></form>`
}
function choices(items) {
  return items.map(i=>`<label class="choice"><input type="checkbox" name="codes" value="${escape(i.id)}">
  <span><b>${escape(i.name)}</b><small>${escape(i.id)}</small></span></label>`).join('')
}
const pick = (list,selected)=>select('รายการ','codes',list.map(i=>[i.id,i.id+' · '+i.name+(isStock(i)?' ('+number(i.quantity)+' '+i.unit+')':'')]),selected)
export function registration(group,places,selected) {
  return form('add',
    photoFields+
    select('กลุ่ม','group',Object.entries(groups).map(([key,[name]])=>[key,name]),group)+
    field('ชื่อรายการ','name','required placeholder="เช่น สว่านไร้สาย"')+
    pair(field('ประเภท','typeName','required list="type-options"'),field('รหัสย่อประเภท','prefix','required pattern="[a-zA-Z0-9]{2,6}" title="ตัวอักษรภาษาอังกฤษหรือตัวเลข 2–6 ตัว"'))+
    '<datalist id="type-options"></datalist><small id="code-preview"></small>'+
    pair(field('ยี่ห้อ','brand'),field('รุ่น','model'))+
    placePicker(places,selected)+
    '<div id="mode">'+select('วิธีจัดเก็บ','mode',[['single','รายชิ้น'],['stock','นับจำนวน']])+'</div>'+
    '<fieldset id="stock-fields">'+pair(field('จำนวนเริ่มต้น','quantity',amount+' value="0"'),field('หน่วยนับ','unit','required value="ชิ้น"'))+
    field('แจ้งเตือนเมื่อเหลือไม่เกิน','minimum',amount+' value="0"')+'</fieldset>'+price,'บันทึกทะเบียน')
}
export function refreshRegister(form,items,changed) {
  items=items.filter(i=>!isSampleCode(i.id))
  const f=form.elements
  const group=f.group.value
  if(changed==='group') {
    const [, ,prefix,type]=groups[group]
    f.prefix.value=prefix
    f.typeName.value=items.find(i=>i.group===group && i.prefix===prefix)?.typeName || type
    form.querySelector('datalist').innerHTML=options([...new Set(items.filter(i=>i.group===group).map(i=>i.typeName))].map(t=>[t,t]))
  }
  if(changed==='typeName') {
    const existing=items.find(i=>i.group===group && i.typeName===f.typeName.value)
    f.prefix.value=existing?.prefix || ''
  }
  const stock=['CS','SP'].includes(group) || (group==='AC' && f.mode.value==='stock')
  form.querySelector('#mode').hidden=group!=='AC'
  const fields=form.querySelector('fieldset')
  fields.hidden=fields.disabled=!stock
  form.querySelector('#code-preview').textContent='รหัสอัตโนมัติ '+group+'-'+f.prefix.value.toUpperCase()+'-…'
}
export function transaction(action,items,selected) {
  const tools=items.filter(i=>i.group==='TL' && available(i))
  const loans=items.filter(i=>i.loanId)
  const stock=items.filter(isStock)
  const noItems=()=>empty('ยังไม่มีรายการให้เลือก',
    {borrow:'ต้องมีเครื่องมือที่พร้อมให้ยืม',back:'ไม่มีเครื่องมือค้างคืน',receive:'เพิ่มสินค้านับจำนวนก่อนรับเข้า',issue:'ยังไม่มีสินค้าคงเหลือ',print:'เพิ่มทะเบียนก่อนพิมพ์ฉลาก'}[action],
    'Package',action==='back'?'':button('add','เพิ่มทะเบียน','Plus','link'))
  if(action==='print') return items.length ? form('print',pick(items,selected),'เปิดฉลาก') : noItems()
  if(action==='borrow') {
    if(!tools.length) return noItems()
    const names=[...new Set(items.filter(i=>!isSampleCode(i.id)).map(i=>i.borrower).filter(Boolean))]
    return form(action,field('ชื่อผู้ยืม','borrower','required list="names"')+'<datalist id="names">'+options(names.map(n=>[n,n]))+'</datalist>'+
      field('กำหนดคืน','due','type="date" required min="'+day()+'"')+
      '<b>เลือกเครื่องมือ</b><div class="choices">'+choices(tools)+'</div>'+note,'ยืนยันการยืม')
  }
  if(action==='back') {
    if(!loans.length) return noItems()
    const choices=[...new Map(loans.map(i=>[i.loanId,i.number+' · '+i.borrower])).entries()]
    return form(action,select('ใบยืม','loanId',choices,items.find(i=>i.id===selected)?.loanId)+
      '<b>เลือกชิ้นที่ได้รับคืน</b><div class="choices"></div>'+note,'ยืนยันรับคืน')
  }
  const list=stock.filter(i=>action==='receive'||i.quantity>0)
  if(!list.length) return noItems()
  return form(action,pick(list,selected)+field('จำนวน','quantity',amount+' value="1"')+(action==='receive'?price:'')+note,'ยืนยัน'+actions[action])
}
export function refreshReturn(form,items) {
  form.querySelector('.choices').innerHTML=choices(items.filter(i=>i.loanId===form.elements.loanId.value))
}
export function editImages(item) {
  return form('photos','<strong>'+escape(item.name)+'</strong>'+photoFields,'บันทึกรูปภาพ')
}
export function detail(i) {
  const line=(label,v)=>v?'<div><dt>'+label+'</dt><dd>'+escape(v)+'</dd></div>':''
  const act=(key,label,sym,cls='secondary')=>button(key,label,sym,cls,i.id)
  const commands = isStock(i) ?
    act('receive','รับเข้า','PackagePlus','primary')+(i.quantity?act('issue','เบิกออก','PackageMinus'):'') :
    i.group!=='TL'?'':available(i)?act('borrow','ยืม','ArrowUpRight','primary'):act('back','คืน','ArrowDownLeft','primary')
  return `<div class="row detail">${groupTile(i)}<div class="grow"><b>${escape(i.name)}</b><small>${escape(i.id)}</small></div>${status(i)}</div>
    ${isSampleCode(i.id)?'':act('photos',i.photoCount?'ดูและจัดการรูปภาพ ('+i.photoCount+'/5)':'เพิ่มรูปภาพ','ImagePlus','secondary wide manage-photos')}
    <div class="place-detail"><div><small>ที่จัดเก็บ</small>${i.placeCode?button('open-place',escape(i.location)+'<br>'+escape(i.placeCode),'','link',i.placeId):'<span>'+escape(i.location||'ยังไม่ระบุ')+'</span>'}</div>
      ${act('move',i.location?'ย้ายที่เก็บ':'ระบุที่เก็บ','MapPin','link')}</div>
    <dl>${line('ประเภท',i.typeName)}${line('ยี่ห้อ / รุ่น',[i.brand,i.model].filter(Boolean).join(' '))}
    ${line('มูลค่า',baht(value(i)))}${isStock(i)?line('ต้นทุนเฉลี่ย',i.quantity?baht(value(i)/i.quantity):'—')+line('จุดสั่งซื้อ',number(i.minimum)+' '+i.unit):''}
    ${line('ใบยืม',i.number)}${line('ผู้ยืม',i.borrower)}${i.due?line('กำหนดคืน',date(i.due)):''}</dl>
    <div class="commands">${commands}${act('label','ฉลาก QR','QrCode')}</div>`
}
