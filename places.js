// Codes describe the current path. QR labels and items always use the permanent id.
export const levels=['ทั้งหมด','อาคารหรือพื้นที่','ห้อง','ตู้หรือชั้นวาง','ชั้นหรือลิ้นชัก','กล่องหรือช่อง']
export const shortLevel=['ทั้งหมด','พื้นที่','ห้อง','ตู้','ชั้น','กล่อง']
const letters=' BRCLP'
export const pathCode=/^B\d+(?:-R\d+(?:-C\d+(?:-L\d+(?:-P\d+)?)?)?)?$/i

export function indexPlaces(data,items=[]) {
  const root={id:'',name:'ทั้งหมด',depth:0,children:[],trail:[],members:[],direct:[]}
  const byId=new Map([['',root]])
  for(const node of data?.nodes || []) byId.set(node.id,{...node,children:[],members:[],direct:[]})
  for(const node of byId.values()) if(node.id) byId.get(node.parent)?.children.push(node)
  const list=[]
  const byCode=new Map()
  function visit(parent) {
    if(parent.depth===5) return
    for(const node of parent.children.sort((a,b)=>a.no-b.no)) {
      node.depth=parent.depth+1
      node.trail=[...parent.trail,node]
      node.path=node.trail.map(n=>n.name).join(' / ')
      node.code=(parent.code?parent.code+'-':'')+letters[node.depth]+String(node.no).padStart(2,'0')
      byCode.set(node.code,node)
      list.push(node)
      visit(node)
    }
  }
  visit(root)
  for(const item of items) {
    const place=byId.get(item.placeId) || root
    if(place.id) {
      item.location=place.path
      item.placeCode=place.code
      item.placeTrail=place.trail.map(n=>n.id)
    }
    place.direct.push(item)
    for(const node of place.trail) node.members.push(item)
    root.members.push(item)
  }
  return {list,byId,byCode,root}
}

function check(ok,message) {
  if(!ok) throw new Error(message)
}
function allocate(parent) {
  parent.last=(parent.last||0)+1
  return parent.last
}
function addNode(tree,parent,id,name) {
  const node={id,name,parent:parent.id||'',no:allocate(parent),used:0}
  tree.nodes.push(node)
  return node
}
export function copyTree(data) {
  return {last:data?.last||0,nodes:(data?.nodes||[]).map(n=>({...n}))}
}
const describe=node=>node.code+' · '+node.path
export function editTree(tree,input,operation,samples=[]) {
  const {target,parent,kind}=input
  const index=indexPlaces(tree)
  const previous=index.byId.get(target)
  const node=tree.nodes.find(n=>n.id===target)
  if(kind!=='create') {
    check(node && (node.revision||'')===input.revision,'ที่เก็บเปลี่ยนแล้ว กรุณาเปิดอีกครั้ง')
    if(kind==='delete') {
      check(!previous.children.length,'ต้องย้ายหรือลบที่เก็บย่อยก่อน')
      check(!node.used && !samples.some(item=>item.placeId===target),'ยังมีของอยู่ กรุณาย้ายออกก่อนลบ')
      tree.nodes=tree.nodes.filter(n=>n.id!==target)
      return {placeId:node.parent,description:'ลบ '+describe(previous)}
    }
  }
  check(kind==='create'||kind==='edit','ตรวจสอบคำสั่งที่จัดเก็บ')
  const name=input.name.trim().replace(/\s+/g,' ')
  check(name && name.length<=60 && !name.includes('/'),'ใส่ชื่อไม่เกิน 60 ตัวอักษร โดยไม่ใช้ /')
  const dest=index.byId.get(parent)
  check(dest && dest.depth<5,'เลือกตำแหน่งแม่ที่ถูกต้อง สร้างได้สูงสุด 5 ระดับ')
  check(kind==='create' || dest.depth===previous.depth-1,'ย้ายได้เฉพาะภายในระดับเดียวกัน')
  check(!dest.children.some(c=>c.id!==target && c.name.toLowerCase()===name.toLowerCase()),'มีชื่อซ้ำในที่เก็บนี้แล้ว')
  const owner=parent?tree.nodes.find(n=>n.id===parent):tree
  const current=kind==='create'?addNode(tree,owner,operation,name):node
  if(current.parent!==parent) {
    current.parent=parent
    current.no=allocate(owner)
  }
  current.name=name
  current.revision=operation
  const updated=indexPlaces(tree).byId.get(current.id)
  return {placeId:current.id,description:kind==='create'?'เพิ่ม '+describe(updated):describe(previous)+' → '+describe(updated)}
}

// Reference counts cover permanent items only. The sample document is checked on deletion.
export function assignPlace(tree,from,to,sample=false) {
  const index=indexPlaces(tree)
  const dest=to && index.byId.get(to)
  check(!to || dest,'ไม่พบที่เก็บปลายทาง กรุณาเลือกอีกครั้ง')
  if(!sample) {
    for(const node of tree.nodes) {
      if(node.id===from) node.used=Math.max(0,(node.used||0)-1)
      if(node.id===to) node.used=(node.used||0)+1
    }
  }
  return {placeId:to||'',location:dest?dest.path:''}
}
export function moveItem(tree,item,input,sample=false) {
  const from=item.placeId||''
  check(from===input.from,'รายการถูกย้ายแล้ว กรุณาเปิดทะเบียนใหม่')
  check(from!==input.placeId,'กรุณาเลือกที่เก็บใหม่')
  const origin=indexPlaces(tree).byId.get(from)?.path || item.location || 'ยังไม่ระบุ'
  const change=assignPlace(tree,from,input.placeId,sample)
  return {change,description:item.name+' · '+origin+' → '+(change.location||'ยังไม่ระบุ')}
}

// Deterministic examples so that QR labels for the original trial tree work across devices.
export function examplePlaces(items) {
  const tree=copyTree()
  let seq=0
  const add=(parent,name)=>addNode(tree,parent,'demo-'+(++seq),name)
  const building=add(tree,'อาคารช่าง')
  const room=add(building,'ห้องเครื่องมือ')
  const links=new Map()
  for(const [name,labels] of [['ตู้ A',['ชั้น 1','ชั้น 2']],['ตู้ B',['ชั้น 1','ชั้น 2','ชั้น 3']],['ตู้ C',['ชั้น 1']]]) {
    const cabinet=add(room,name)
    for(const label of labels) links.set(name+' / '+label,add(cabinet,label))
  }
  links.set('แผงแขวน B',add(room,'แผงแขวน B'))
  const drawers=add(room,'ตู้ลิ้นชัก')
  for(let i=1;i<=4;i++) links.set('ลิ้นชัก '+i,add(drawers,'ลิ้นชัก '+i))
  const shelf=add(add(room,'ชั้นวางวัสดุ'),'ชั้น 1')
  for(const label of ['กล่อง C','กล่อง D']) links.set(label,add(shelf,label))
  for(const item of items) item.placeId=links.get(item.location)?.id || ''
  return tree
}
