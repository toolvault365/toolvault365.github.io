// Page-local inventory. No Firebase imports, browser storage or sync between tabs.
import {examplePlaces} from './places.js'
export const reference=(name,id)=>({name,id})
export const time=ms=>({toMillis:()=>ms,toDate:()=>new Date(ms)})
export const serverTime=()=>time(Date.now())
export const bytes=base64=>({toBase64:()=>base64})

let tables, listener
const rows=name=>Array.from(tables[name],([id,data])=>({...data,id}))
export function watch(samplesRef,onData,onError,createSamples) {
  // Keep edits across reconnects, even if the tester has cleared the samples.
  if(!tables) {
    const samples=createSamples()
    tables={
      items:new Map(), events:new Map(), loans:new Map(), counters:new Map(), photos:new Map(),
      settings:new Map([['locations',examplePlaces(samples.items)]]),
      testing:new Map([[samplesRef.id,samples]])
    }
  }
  listener=()=>onData({items:rows('items'),events:rows('events'),samples:tables.testing.get(samplesRef.id),places:tables.settings.get('locations')})
  listener()
  return ()=>{listener=null}
}

export function read(ref) {
  const value=tables[ref.name].get(ref.id)
  return {ref,exists:()=>value!==undefined,data:()=>value}
}

// Registration, loans and stock use the same validation and transaction steps as live mode.
// Buffer all changes until the operation succeeds. Values read from the maps are immutable.
export async function run(operation) {
  const writes=[]
  const tx={
    get:read,
    set:(ref,data)=>writes.push(()=>tables[ref.name].set(ref.id,data)),
    update:(ref,patch)=>writes.push(()=>{
      const table=tables[ref.name]
      table.set(ref.id,{...table.get(ref.id),...patch})
    }),
    delete:ref=>writes.push(()=>tables[ref.name].delete(ref.id))
  }
  const result=await operation(tx)
  if(!navigator.onLine) throw new Error('กรุณาเชื่อมต่ออินเทอร์เน็ต')
  for(const write of writes) write()
  listener?.()
  return result
}
