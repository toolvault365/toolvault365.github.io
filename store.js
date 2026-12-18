import {reference,run,read,watch,bytes,serverTime} from './backend.js'
import {samplesRef,saveSample,isSampleCode,completeSamples,seed} from './samples.js'
import {indexPlaces,copyTree,editTree,assignPlace,moveItem} from './places.js'
const locationsRef=reference('settings','locations')

export const groups = {
  TL: ['เครื่องมือช่าง','Drill','DR','สว่าน'],
  SP: ['อะไหล่','Cog','BR','ลูกปืน'],
  CS: ['วัสดุสิ้นเปลือง','Nut','SC','สกรู'],
  AC: ['อุปกรณ์เสริม','BatteryCharging','BT','แบตเตอรี่']
}
export const isStock = item => item.mode === 'stock'
export const isLow = item => isStock(item) && item.quantity <= item.minimum
export const available = item => !isStock(item) && !item.loanId
export const day = (date=new Date()) => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'}).format(date)
export const overdue = item => item.loanId && item.due < day()
export const value = item => isStock(item) ? item.totalSatang : item.costSatang
export const actions = {add:'ลงทะเบียน',photos:'แก้ไขรูปภาพ',borrow:'ยืม',back:'คืน',receive:'รับเข้า',issue:'เบิกออก',place:'จัดการที่เก็บ',move:'ย้ายที่เก็บ'}
export const roundQty = n => Math.round(n * 1000) / 1000
const ensure = (valid,message) => { if(!valid) throw new Error(message) }

export function subscribe(onData,onError) {
  return watch(samplesRef,data=>{
    if(!data) return onData(null)
    const samples=completeSamples(data.samples)
    const items=data.items.concat(samples?.items || []).map(item=>({...item}))
    const places=indexPlaces(data.places,items)
    const events=data.events.concat(samples?.events || []).sort((a,b)=>b.at.toMillis()-a.at.toMillis()).slice(0,50)
    onData({items,events,places,batch:samples?.batch || ''})
  },onError,()=>seed(crypto.randomUUID(),day))
}

function money(n) {
  const amount = Math.round(Number(n)*100)
  ensure(Number.isSafeInteger(amount) && amount >= 0,'กรุณาตรวจสอบราคา')
  return amount
}

function quantity(n) {
  const amount = Number(n)
  ensure(amount > 0 && amount <= 1e9 && roundQty(amount)===amount,'จำนวนต้องมากกว่าศูนย์และมีทศนิยมไม่เกิน 3 ตำแหน่ง')
  return amount
}

export async function readPhotos(item) {
  if(!item.photoCount) return []
  const docSnap=await read(reference('photos',item.id))
  const data=docSnap.data()
  ensure(data?.revision===item.photoRevision && data?.images?.length===item.photoCount,'รูปมีการเปลี่ยนแปลง กรุณาเปิดทะเบียนใหม่')
  return data.images.map(bytes=>bytes.toBase64())
}

function writePhotos(tx,id,photos,revision) {
  const {images,thumb}=photos
  ensure(images.length<=5 && images.every(image=>image.length<=204800),'เกินขนาดรูปที่รองรับ')
  const ref=reference('photos',id)
  if(images.length) {
    tx.set(ref,{revision,images:images.map(image=>bytes(image))})
  } else {
    tx.delete(ref)
  }
  return {photoCount:images.length,photoRevision:revision,thumbnail:thumb?bytes(thumb):null}
}

async function editPhotos(tx,input,revision) {
  const ref=reference('items',input.itemId)
  const item=(await tx.get(ref)).data()
  ensure(item && !isSampleCode(ref.id),'ไม่พบทะเบียนจริง')
  ensure((item.photoRevision || '')===input.revision,'รูปมีการเปลี่ยนแปลง กรุณาเปิดทะเบียนใหม่')
  tx.update(ref,writePhotos(tx,ref.id,input.photos,revision))
  return {codes:[ref.id],description:item.name}
}

async function register(tx,input,revision) {
  const {group, name, brand, model, location, typeName} = input
  const prefix = input.prefix.toUpperCase()
  ensure(groups[group] && name && typeName && /^[A-Z0-9]{2,6}$/.test(prefix),'ตรวจสอบชื่อ ประเภท และรหัสย่อ')
  const counter = reference('counters',group+'-'+prefix)
  const current = (await tx.get(counter)).data()
  ensure(!current || current.typeName === typeName,'รหัสย่อนี้ใช้กับประเภท '+current?.typeName+' แล้ว')
  const next = (current?.last || 0)+1
  const id = counter.id+'-'+String(next).padStart(4,'0')
  const ref = reference('items',id)
  ensure(!(await tx.get(ref)).exists(),'รหัสนี้ถูกใช้แล้ว กรุณาตรวจสอบเลขลำดับ')
  const stock = group==='SP' || group==='CS' || (group==='AC' && input.mode==='stock')
  const item = {name, group, brand, model, location:location||'', typeName, prefix, createdAt:serverTime()}
  if(input.placeId) {
    const tree=copyTree((await tx.get(locationsRef)).data())
    Object.assign(item,assignPlace(tree,'',input.placeId))
    tx.set(locationsRef,tree)
  }
  const cost = money(input.price)
  if(stock) {
    const count = Number(input.quantity)===0 ? 0 : quantity(input.quantity)
    const totalSatang = Math.round(cost*count)
    ensure(Number.isSafeInteger(totalSatang) && input.unit && Number(input.minimum)>=0,'ตรวจสอบจำนวน หน่วย และราคา')
    Object.assign(item,{mode:'stock', unit:input.unit, quantity:count, totalSatang, minimum:Number(input.minimum)})
  } else {
    Object.assign(item,{mode:'single',costSatang:cost,unit:'ชิ้น'})
  }
  if(input.photos?.images.length) Object.assign(item,writePhotos(tx,id,input.photos,revision))
  tx.set(counter,{typeName,last:next})
  tx.set(ref,item)
  return {codes:[id],description:name,amount:value(item),delta:stock?item.quantity:1}
}

async function loadItems(tx,codes) {
  ensure(codes.length && codes.length<=50 && new Set(codes).size===codes.length,'เลือก 1–50 รายการโดยไม่ซ้ำกัน')
  return Promise.all(codes.map(async code=>{
    const snap = await tx.get(reference('items',code))
    ensure(snap.exists(),'ไม่พบทะเบียน '+code)
    return {...snap.data(),id:code,ref:snap.ref}
  }))
}

function loanChanges(action,input,items,eventId,number) {
  ensure(items.every(i=>i.group==='TL' && !isStock(i)),'เลือกได้เฉพาะเครื่องมือ')
  if(action==='borrow') {
    ensure(items.every(available),'มีเครื่องมือถูกยืมแล้ว กรุณาตรวจสอบรายการ')
    ensure(input.borrower && input.due>=day(),'กรอกชื่อผู้ยืมและเลือกกำหนดคืนตั้งแต่วันนี้')
    return {borrower:input.borrower,due:input.due,number,loanId:eventId}
  }
  ensure(items.every(i=>i.loanId && i.loanId===input.loanId),'สถานะใบยืมเปลี่ยนแล้ว กรุณาเลือกใหม่')
  return {borrower:null,due:null,number:null,loanId:null}
}

async function loan(tx,action,input,items,eventId) {
  const codes = items.map(i=>i.id)
  if(action==='borrow') {
    const counter = reference('counters','BR-'+day().slice(0,4))
    const last = (await tx.get(counter)).data()?.last || 0
    const number = counter.id+'-'+String(last+1).padStart(4,'0')
    const details = loanChanges(action,input,items,eventId,number)
    tx.set(counter,{last:last+1})
    tx.set(reference('loans',eventId),{...details,at:serverTime(),codes,open:codes})
    for(const item of items) tx.update(item.ref,details)
    return {codes,description:input.borrower+' · '+number}
  }
  const changes=loanChanges(action,input,items,eventId)
  const ref = reference('loans',input.loanId)
  const record = (await tx.get(ref)).data()
  ensure(record && codes.every(c=>record.open.includes(c)),'กรุณาตรวจสอบรายการค้างคืน')
  const open = record.open.filter(c=>!codes.includes(c))
  tx.update(ref,{open,...(!open.length ? {closedAt:serverTime()} : {})})
  for(const item of items) tx.update(item.ref,changes)
  return {codes,description:record.borrower+' · '+record.number,loanId:input.loanId}
}

function changeStock(action,input,item) {
  ensure(isStock(item),'รายการนี้ไม่ใช่สินค้านับจำนวน')
  const count = quantity(input.quantity)
  const receive = action==='receive'
  ensure(receive || count<=item.quantity,'ยอดคงเหลือไม่เพียงพอ')
  const delta = receive ? count : -count
  const amount = receive ? Math.round(money(input.price)*count) :
    count===item.quantity ? -item.totalSatang : -Math.round(item.totalSatang*(count/item.quantity))
  const totalSatang = item.totalSatang + amount
  const balance = roundQty(item.quantity+delta)
  ensure(Number.isSafeInteger(totalSatang) && balance<=1e9,'มูลค่าหรือจำนวนสูงเกินขอบเขต')
  return {codes:[item.id],description:item.name+' · '+count+' '+item.unit,delta,amount,balance}
}

export async function save(action,input,user,operationId) {
  const event = reference('events',operationId)
  return run(async tx=>{
    ensure(navigator.onLine,'ต้องเชื่อมต่ออินเทอร์เน็ตก่อนบันทึก')
    if(action!=='add' && input.codes.some(isSampleCode)) {
      return saveSample(tx,action,input,operationId,changeStock,loanChanges)
    }
    const previous = await tx.get(event)
    if(previous.exists()) {
      if(action==='place') return {...previous.data(),tree:(await tx.get(locationsRef)).data()}
      return previous.data()
    }
    let result,updatedTree
    if(action==='add') result = await register(tx,input,operationId)
    else if(action==='photos') result = await editPhotos(tx,input,operationId)
    else if(action==='place') {
      const tree=copyTree((await tx.get(locationsRef)).data())
      const samples=input.kind==='delete'?(await tx.get(samplesRef)).data()?.items:[]
      result={...editTree(tree,input,operationId,samples),codes:[]}
      tx.set(locationsRef,tree)
      updatedTree=tree
    }
    else {
      const items = await loadItems(tx,input.codes)
      if(action==='move' && items.length===1) {
        const tree=copyTree((await tx.get(locationsRef)).data())
        const {change,description}=moveItem(tree,items[0],input)
        tx.update(items[0].ref,change)
        tx.set(locationsRef,tree)
        result={codes:input.codes,description}
      } else if(action==='borrow' || action==='back') result = await loan(tx,action,input,items,operationId)
      else {
        ensure(['receive','issue'].includes(action) && items.length===1,'ตรวจสอบประเภทรายการ')
        result = changeStock(action,input,items[0])
        tx.update(items[0].ref,{quantity:result.balance,totalSatang:items[0].totalSatang+result.amount})
      }
    }
    tx.set(event,{...result, action, by:user.uid, note:input.note || '', at:serverTime()})
    // The commit can finish before onSnapshot reaches an open registration form.
    return updatedTree?{...result,tree:updatedTree}:result
  })
}
