import {doc,runTransaction,Timestamp} from 'firebase/firestore'
import {db} from './firebase.js'

export const samplesRef = doc(db,'testing','sampleInventory')
export const isSampleCode = code => code.startsWith('DEMO-')
export const sampleCount = 12

function seed(batch,today) {
  const items=[]
  function add(code,name,brand,model,location,price,qty,minimum,unit='ชิ้น') {
    const [group,prefix]=code.split('-')
    const typeName=name.split(' ')[0]
    const data=qty===undefined ? {mode:'single',costSatang:price*100} :
      {mode:'stock',quantity:qty,minimum,totalSatang:Math.round(qty*price*100)}
    items.push({id:'DEMO-'+code,group,prefix,typeName,name,brand,model,location,unit,...data})
  }
  add('TL-DR-0001','สว่านไร้สาย 18V','Makita','DDF484','ตู้ A / ชั้น 1',4200)
  add('TL-GR-0001','เครื่องเจียร 4 นิ้ว','Bosch','GWS 750','ตู้ A / ชั้น 1',2350)
  add('TL-MM-0001','มัลติมิเตอร์ดิจิทัล','Fluke','117','ตู้ B / ชั้น 2',5400)
  add('TL-DR-0002','สว่านกระแทก','Bosch','GSB 13 RE','ตู้ A / ชั้น 1',3190)
  add('TL-WR-0001','ประแจปอนด์','King Tony','1/2 นิ้ว','ตู้ B / ชั้น 2',2100)
  add('SP-BR-0001','ลูกปืน 6202','NSK','6202','ลิ้นชัก 1',75,18,5,'ตลับ')
  add('SP-CB-0001','แปรงถ่าน CB-325','Makita','CB-325','ลิ้นชัก 2',95,2,5,'คู่')
  add('SP-SE-0001','ซีลกันน้ำมัน','NOK','20×32×7','ลิ้นชัก 1',40,0,4,'ตัว')
  add('CS-SC-0001','สกรู M6','ทั่วไป','M6 × 20','กล่อง C',1.5,250,50,'ตัว')
  add('CS-CD-0001','ใบตัด 4 นิ้ว','Bosch','105 มม.','กล่อง C',22,6,10,'ใบ')
  add('AC-BT-0001','แบตเตอรี่ 18V','Makita','BL1850B','ตู้ A / ชั้น 1',2500)
  add('AC-CH-0001','แท่นชาร์จเร็ว','Makita','DC18RC','ตู้ A / ชั้น 1',1800)
  const now=Date.now()
  const events=[]
  const loans=[[1,2],[4]]
  loans.forEach((indices,n)=>{
    const number='DEMO-BR-000'+(n+1)
    const borrower=n?'ทีมช่าง ข':'ทีมช่าง ก'
    const due=today(new Date(now+(n?3:-2)*86400000))
    for(const index of indices) Object.assign(items[index],{number,borrower,due,loanId:batch+'-'+n})
    events.push({id:batch+'-'+n,action:'borrow',description:borrower+' · '+number,
      codes:indices.map(i=>items[i].id),at:Timestamp.fromMillis(now-(2-n)*60000)})
  })
  return {batch,items,events,lastLoan:loans.length}
}

// The entire sample set, including its activity, lives in this one document.
export function setSamples(previousBatch,today) {
  const batch=crypto.randomUUID()
  return runTransaction(db,async tx=>{
    const current=(await tx.get(samplesRef)).data()
    if(!navigator.onLine) throw new Error('กรุณาเชื่อมต่ออินเทอร์เน็ต')
    if(previousBatch) {
      if(!current) return
      if(current.batch!==previousBatch) throw new Error('ชุดตัวอย่างเปลี่ยนแล้ว กรุณาตรวจสอบอีกครั้ง')
      tx.delete(samplesRef)
    } else if(!current) {
      tx.set(samplesRef,seed(batch,today))
    }
  })
}

export async function saveSample(tx,action,input,operationId,changeStock,loanChanges) {
  const data=(await tx.get(samplesRef)).data()
  if(!data || data.batch!==input.batch) throw new Error('ชุดตัวอย่างเปลี่ยนแล้ว กรุณาเลือกใหม่')
  const previous=data.events.find(e=>e.id===operationId)
  if(previous) return previous
  const codes=input.codes
  const items=data.items.filter(i=>codes.includes(i.id))
  if(!items.length || items.length!==codes.length) throw new Error('กรุณาแยกรายการตัวอย่างออกจากรายการจริง')
  let result
  if(action==='borrow'||action==='back') {
    if(action==='borrow') data.lastLoan++
    const number='DEMO-BR-'+String(data.lastLoan).padStart(4,'0')
    const changes=loanChanges(action,input,items,operationId,number)
    const info=action==='back'?items[0]:changes
    result={description:info.borrower+' · '+info.number}
    for(const item of items) Object.assign(item,changes)
  } else {
    if(!['receive','issue'].includes(action)||items.length!==1) throw new Error('ตรวจสอบประเภทการทำรายการ')
    result=changeStock(action,input,items[0])
    items[0].quantity=result.balance
    items[0].totalSatang+=result.amount
  }
  const event={...result,id:operationId,action,codes,note:input.note||'',at:Timestamp.now()}
  data.events=[event,...data.events].slice(0,50)
  tx.set(samplesRef,data)
  return event
}
