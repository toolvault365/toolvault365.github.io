import {reference,run,time,trial} from './backend.js'
import {examplePlaces,moveItem} from './places.js'

export const samplesRef = reference('testing','sampleInventory')
export const isSampleCode = code => code.startsWith('DEMO-')
// Ordered like samples.webp, left to right. Match pictures by ID even after filtering.
function buildCatalog() {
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
  add('TL-HM-0001','ค้อนหงอน 16 ออนซ์','Stanley','ด้ามไฟเบอร์','แผงแขวน B',340)
  add('TL-TM-0001','ตลับเมตร 5 เมตร','Tajima','5 ม. × 25 มม.','ตู้ B / ชั้น 1',280)
  add('TL-PL-0001','คีมปากจิ้งจก 8 นิ้ว','Knipex','03 02 200','แผงแขวน B',750)
  add('TL-SD-0001','ไขควงปากแบน','Vessel','6 × 100 มม.','แผงแขวน B',145)
  add('TL-AW-0001','ประแจเลื่อน 10 นิ้ว','King Tony','250 มม.','แผงแขวน B',460)
  add('TL-LV-0001','ระดับน้ำ 60 ซม.','Stanley','อะลูมิเนียม','แผงแขวน B',580)
  add('TL-JS-0001','เลื่อยจิ๊กซอว์ไฟฟ้า','Makita','4329','ตู้ A / ชั้น 2',2650)
  add('TL-GG-0001','ปืนกาวร้อน','ทั่วไป','60 W','ตู้ A / ชั้น 2',220)
  add('SP-GR-0001','เฟืองทองเหลือง','ทั่วไป','20 ฟัน','ลิ้นชัก 3',85,8,3,'ตัว')
  add('SP-SR-0001','สปริงกด','ทั่วไป','10 × 30 มม.','ลิ้นชัก 3',12,25,10,'ตัว')
  add('SP-TB-0001','สายพานไทม์มิ่ง','Mitsuboshi','5M-300','ลิ้นชัก 4',190,1,2,'เส้น')
  add('SP-FU-0001','ฟิวส์ใบมีด 20 A','Littelfuse','ATO','ลิ้นชัก 4',10,14,5,'ตัว')
  add('CS-SA-0001','กระดาษทราย เบอร์ 120','3M','P120','กล่อง D',15,30,10,'แผ่น')
  add('CS-ET-0001','เทปพันสายไฟ สีดำ','3M','19 มม. × 10 ม.','กล่อง D',35,4,5,'ม้วน')
  add('CS-CT-0001','เคเบิลไทร์ สีดำ','ทั่วไป','200 มม.','กล่อง D',0.8,150,50,'เส้น')
  add('CS-LU-0001','สเปรย์หล่อลื่น','WD-40','400 มล.','ตู้ C / ชั้น 1',185,6,2,'กระป๋อง')
  add('AC-SG-0001','แว่นตานิรภัย เลนส์ใส','3M','Virtua','ตู้ B / ชั้น 1',125)
  add('AC-TB-0001','กล่องเครื่องมือเหล็ก','ทั่วไป','18 นิ้ว','ตู้ B / ชั้น 3',890)
  return items
}

const catalog=buildCatalog()
export const sampleCount=catalog.length
const slots=new Map(catalog.map((item,index)=>[item.id,index]))
export const sampleIndex=id=>slots.get(id)

// Extend older sets in memory. Persist the additions only on the next demo transaction.
export function completeSamples(data) {
  if(!data) return
  const present=new Set(data.items.map(i=>i.id))
  const added=catalog.filter(i=>!present.has(i.id)).map(i=>({...i}))
  return added.length ? {...data,items:data.items.concat(added)} : data
}

export function seed(batch,today) {
  const items=catalog.map(i=>({...i}))
  const now=Date.now()
  const events=[]
  const loans=[[1,2],[4]]
  loans.forEach((indices,n)=>{
    const number='DEMO-BR-000'+(n+1)
    const borrower=n?'ทีมช่าง ข':'ทีมช่าง ก'
    const due=today(new Date(now+(n?3:-2)*86400000))
    for(const index of indices) Object.assign(items[index],{number,borrower,due,loanId:batch+'-'+n})
    events.push({id:batch+'-'+n,action:'borrow',description:borrower+' · '+number,
      codes:indices.map(i=>items[i].id),at:time(now-(2-n)*60000)})
  })
  return {batch,items,events,lastLoan:loans.length}
}

// The entire sample set, including its activity, lives in this one document.
export function setSamples(previousBatch,today) {
  const batch=crypto.randomUUID()
  return run(async tx=>{
    const current=(await tx.get(samplesRef)).data()
    if(!navigator.onLine) throw new Error('กรุณาเชื่อมต่ออินเทอร์เน็ต')
    if(previousBatch) {
      if(!current) return
      if(current.batch!==previousBatch) throw new Error('ชุดตัวอย่างเปลี่ยนแล้ว กรุณาตรวจสอบอีกครั้ง')
      tx.delete(samplesRef)
    } else if(!current) {
      const data=seed(batch,today)
      if(trial) {
        const tree=(await tx.get(reference('settings','locations'))).data()
        examplePlaces(data.items)
        for(const item of data.items) if(!tree.nodes.some(n=>n.id===item.placeId)) item.placeId=''
      }
      tx.set(samplesRef,data)
    }
  })
}

export async function saveSample(tx,action,input,operationId,changeStock,loanChanges) {
  const current=completeSamples((await tx.get(samplesRef)).data())
  if(!current || current.batch!==input.batch) throw new Error('ชุดตัวอย่างเปลี่ยนแล้ว กรุณาเลือกใหม่')
  const data={...current,items:current.items.map(item=>({...item}))}
  const previous=data.events.find(e=>e.id===operationId)
  if(previous) return previous
  const codes=input.codes
  const items=data.items.filter(i=>codes.includes(i.id))
  if(!items.length || items.length!==codes.length) throw new Error('กรุณาแยกรายการตัวอย่างออกจากรายการจริง')
  let result
  if(action==='move' && items.length===1) {
    const tree=(await tx.get(reference('settings','locations'))).data() || {nodes:[]}
    const {change,description}=moveItem(tree,items[0],input,true)
    Object.assign(items[0],change)
    result={description}
  } else if(action==='borrow'||action==='back') {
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
  const event={...result,id:operationId,action,codes,note:input.note||'',at:time(Date.now())}
  data.events=[event,...data.events].slice(0,50)
  tx.set(samplesRef,data)
  return event
}
