import {FolderTree, MapPin, Pencil, SlidersHorizontal, ChevronLeft, FlaskConical, Link2, Trash2, LayoutDashboard, Package, History, Settings, ScanLine, Bell, Moon, Sun, Plus,
  Search, X, ArrowUpRight, ArrowDownLeft, PackagePlus, PackageMinus, QrCode, Check,
  ArrowRight, ChevronRight, LogOut, Drill, Cog, Nut, BatteryCharging, CheckCircle2,
  TriangleAlert, Clock3, Warehouse, CalendarDays, WifiOff, ShieldCheck, Printer,
  Camera, RotateCw, Boxes, ClipboardList, UserRound, ImagePlus, ArrowLeft, Info, RefreshCw} from 'lucide'
import {actions,groups,day,available,isStock,isLow,overdue,value} from './store.js'
import {version} from './package.json'
import {isSampleCode,sampleCount,sampleIndex} from './samples.js'
import {publicTrial,trial,liveURL,trialURL} from './backend.js'
const displayName = user=> (user.displayName?.trim() || user.providerData?.find(p=>p.displayName)?.displayName?.trim() || user.email.split('@')[0]).split(/\s+/)[0]
const credit = '<p class="foot">Develop by Rerk Yanil</p>'

const icons = {FolderTree,MapPin,Pencil,SlidersHorizontal,ChevronLeft,FlaskConical,Link2,Trash2,LayoutDashboard,Package,History,Settings,ScanLine,Bell,Moon,Sun,Plus,Search,
  X,ArrowUpRight,ArrowDownLeft,PackagePlus,PackageMinus,QrCode,Check,ArrowRight,ChevronRight,
  LogOut,Drill,Cog,Nut,BatteryCharging,CheckCircle2,TriangleAlert,Clock3,Warehouse,
  CalendarDays,WifiOff,ShieldCheck,Printer,Camera,RotateCw,Boxes,ClipboardList,UserRound,ImagePlus,ArrowLeft,Info,RefreshCw}
export const escape = s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
export function icon(name,size=20) {
  const parts = icons[name].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
  return '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+parts+'</svg>'
}
export const number = n=>n.toLocaleString('th-TH',{maximumFractionDigits:3})
export const baht = satang=>'฿'+(satang/100).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})
export const date = d=>new Date(d).toLocaleDateString('th-TH-u-ca-gregory',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Bangkok'})
export const brand = '<span class="brand"><img src="./icon.svg" width="37" height="37" alt=""><span class="wordmark">ToolVault<b>365</b><small>v'+version+'</small></span></span>'
export const nav = {home:['หน้าแรก','LayoutDashboard'],inventory:['คลัง','Package'],scan:['สแกน','ScanLine'],history:['ประวัติ','History'],settings:['ตั้งค่า','Settings']}
export const quick = {borrow:['ยืมเครื่องมือ','ArrowUpRight','blue'],back:['รับคืน','ArrowDownLeft','green'],receive:['รับเข้า','PackagePlus','purple'],issue:['เบิกออก','PackageMinus','orange'],scan:['สแกน QR','ScanLine','blue'],print:['พิมพ์ QR','Printer','slate']}
export const button = (act,label,symbol,cls='',id='')=>'<button type="button" data-act="'+act+'" data-id="'+escape(id)+'" class="'+cls+'">'+(symbol?icon(symbol):'')+label+'</button>'
export function locationPicker({places,selected='',recent=[]},owner='') {
  const current=places.byId.get(selected)||places.root
  const crumbs=[places.root,...current.trail]
  const recentNodes=recent.map(id=>places.byId.get(id)).filter(Boolean)
  const row=node=>`<button type="button" class="row picker-row" data-act="picker-level" data-id="${escape(node.id)}"><span class="tile blue">${icon(node.depth===1?'Warehouse':'FolderTree',18)}</span><span class="grow"><b>${escape(node.name)}</b><small>${escape(node.code+' · '+node.path)}</small></span>${icon('ChevronRight',17)}</button>`
  return `<div class="dialog-head"><h2 id="picker-title">เลือกที่เก็บ</h2>${tool('close-picker','ปิด','X')}</div><div class="body location-picker" data-owner="${escape(owner)}">
    <div class="picker-crumbs" aria-label="ลำดับที่เก็บ">${crumbs.map(node=>button('picker-level',escape(node.id?node.name:'ทั้งหมด'),node.id?'FolderTree':'Warehouse','link',node.id)).join(icon('ChevronRight',14))}</div>
    <label class="location-search">ค้นหาอาคาร ห้อง ตู้ ชั้น หรือกล่อง<input id="location-search" type="search" autocomplete="off" placeholder="พิมพ์ชื่อ รหัส หรือเส้นทาง"></label>
    <small id="location-match" role="status"></small>
    ${recentNodes.length?`<section class="recent-places"><b>ใช้ล่าสุด</b>${recentNodes.map(node=>button('recent-place',escape(node.name),'Clock3','chip',node.id)).join('')}</section>`:''}
    <div class="location-actions">${button('picker-create','เพิ่มตำแหน่งย่อยใน '+(current.id?escape(current.name):'ระดับบนสุด'),'Plus','secondary grow',current.id)}${button('scan-location','สแกน QR','ScanLine','secondary')}</div>
    <div class="picker-children" aria-label="ตำแหน่งย่อย">${current.children.map(row).join('')||'<p class="place-hint">ไม่มีตำแหน่งย่อยในระดับนี้</p>'}</div>
    <div class="picker-footer">${button('picker-select','เลือก '+(current.id?escape(current.name):'ไม่ระบุที่เก็บ'),'Check','primary wide',current.id)}</div>
  </div>`
}
export const tool = (act,label,symbol,extra='')=>'<button type="button" class="tool '+extra+'" data-act="'+act+'" aria-label="'+label+'" title="'+label+'">'+icon(symbol)+'</button>'
export const empty = (title,hint,symbol='Boxes',cta='')=>'<div class="empty">'+icon(symbol,32)+'<strong>'+title+'</strong><span>'+hint+'</span>'+cta+'</div>'
const google = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path fill="#4285F4" d="M22.6 12.3q0-1.2-.2-2.2H12v4.2h6q-.4 2-2.3 3.2l3.5 2.7q3.4-3.1 3.4-7.9"/><path fill="#34A853" d="M12 23q4.5 0 7.2-2.8l-3.5-2.7a6.7 6.7 0 0 1-10-3.5L2 16.8A11 11 0 0 0 12 23"/><path fill="#FBBC05" d="M5.7 14a7 7 0 0 1 0-4L2 7.2a11 11 0 0 0 0 9.6z"/><path fill="#EA4335" d="M12 5.3q2.5 0 4.2 1.7l3.2-3.2A10.9 10.9 0 0 0 2 7.2L5.7 10A6.6 6.6 0 0 1 12 5.3"/></svg>'
export function signin(message='') {
  return `<main class="gate"><div class="entry">
    <div class="illustration blueprint">${brand}<img src="./toolbox.svg" alt="" class="case"><strong>ทะเบียนเครื่องมือช่างและอะไหล่</strong></div>
    <section>
    <h1>เข้าสู่ระบบ</h1><p>ใช้บัญชี Google ที่ได้รับสิทธิ์เพื่อเปิดคลังของคุณ</p>
    <button data-act="login" class="google">${google}เข้าสู่ระบบด้วย Google</button>
    <div role="alert" class="error">${escape(message)}</div>
    <small>${icon('ShieldCheck',17)} สำหรับผู้ใช้งานที่ได้รับอนุญาต</small>
    ${publicTrial?'<a class="trial-link" href="'+escape(trialURL)+'">ทดลองใช้โดยไม่เข้าสู่ระบบ</a>':''}${credit}</section>
    </div></main>`
}
export function alerts(items) {
  return items.filter(i=>overdue(i)||isLow(i)||i.due===day()).map(i=>({
    item:i, label:overdue(i)?'เกินกำหนดคืน':i.due===day()?'ครบกำหนดคืนวันนี้':i.quantity===0?'หมดสต็อก':'ถึงจุดสั่งซื้อ',
    info:i.loanId ? i.borrower : 'เหลือ '+number(i.quantity)+' '+i.unit
  }))
}

export function shell(state) {
  const {page,user,dark,online,items}=state
  const links = Object.entries(nav).map(([key,[title,symbol]])=>button(key,title,symbol,key===(page==='places'?'settings':page)?'active':'')).join('')
  const warning = alerts(items).length
  const name = displayName(user)
  return `<aside>${brand}<nav>${links}</nav>
    <div class="account">${trial?button('copy-trial','คัดลอกลิงก์ทดลอง','Link2'):button('logout','ออกจากระบบ','LogOut')}</div></aside>
    <div class="workspace"><header><div class="bar">
      <div class="mobile-logo">${brand}</div>
      <label class="search">${icon('Search')}<input type="search" id="search" value="${escape(state.term)}" aria-label="ค้นหาทะเบียน" placeholder="ค้นหาชื่อ รหัส ยี่ห้อ หรือรุ่น"></label>
      <div class="controls"><button type="button" data-act="settings" class="top-name" title="${escape(name)}"><span class="status ${online?'':'down'}" aria-label="${online?'ออนไลน์':'กำลังเชื่อมต่อ'}"></span><span>${escape(name)}</span></button>
      ${tool('theme',dark?'ใช้โหมดสว่าง':'ใช้โหมดมืด',dark?'Sun':'Moon')}
      <div class="bell">${tool('alerts','การแจ้งเตือน','Bell')}${warning?'<em>'+warning+'</em>':''}</div>
      ${button('add','เพิ่มรายการ','Plus','primary header-add')}</div>
    </div></header>
    <main class="content" id="content"></main>${page==='home'?credit:''}</div>
    <nav class="mobile-nav">${links}</nav>`
}

function panelHeader(title,action,text) {
  return '<div class="panel-head"><h2>'+title+'</h2>'+(action?button(action,text+icon('ChevronRight',16),'','link'):'')+'</div>'
}
export function warningList(items,all=false) {
  const rows=alerts(items)
  return rows.length ? rows.slice(0,all?undefined:4).map(({item:i,label,info})=>
    `<button class="row" data-act="detail" data-id="${escape(i.id)}"><span class="tile orange">${icon('TriangleAlert')}</span><span class="grow"><b>${escape(i.name)}</b><small>${escape(label+' · '+info)}</small></span>${icon('ChevronRight',16)}</button>`).join('') :
    empty('ไม่มีรายการแจ้งเตือน','กำหนดคืนและสต็อกที่ต้องตรวจสอบจะแสดงที่นี่','CheckCircle2')
}
export function history(events) {
  return events.length ? events.map(e=>{
    const [,,tone]=quick[e.action] || ['','','slate']
    const time=e.at?.toDate()
    return `<button class="row" data-act="event" data-id="${escape(e.id)}"><span class="tile ${tone}">${icon(quick[e.action]?.[1]||'Plus')}</span>
      <span class="grow"><b>${actions[e.action]} · ${escape(e.description)}</b><small>${escape(e.codes[0])}${e.codes.length>1?' และอีก '+(e.codes.length-1)+' ชิ้น':''}</small></span>
      <small class="time">${time ? (day(time)===day()?'วันนี้':date(time))+' '+time.toLocaleTimeString('th-TH',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Bangkok'}):''}</small></button>`
  }).join(''):empty('ยังไม่มีประวัติ','เมื่อเพิ่มของหรือทำรายการ ประวัติจะแสดงที่นี่','ClipboardList')
}
export function dashboard({items,events,batch}) {
  const total = items.reduce((s,i)=>s+value(i),0)
  const cards=Object.entries(groups).map(([key,[label,symbol]],idx)=>{
    const list=items.filter(i=>i.group===key)
    const metric=key==='TL'? 'พร้อมใช้ '+list.filter(available).length+' ชิ้น' :
      key==='AC'? 'รายชิ้น '+list.filter(i=>!isStock(i)).length+' รายการ' : 'ถึงจุดสั่งซื้อ '+list.filter(isLow).length+' รายการ'
    return `<button data-act="group" data-id="${key}" class="card category"><span class="tile ${['blue','purple','orange','green'][idx]}">${icon(symbol,24)}</span>
      <b>${label}</b><span class="chev">${icon('ChevronRight',17)}</span><strong>${number(list.length)} <small>${key==='TL'?'ชิ้น':'รายการ'}</small></strong><small>${metric}</small></button>`
  }).join('')
  return `<div class="heading home-title"><h1>ภาพรวมคลัง</h1><span>${icon('CalendarDays',17)} ${date(day())}</span></div>
    ${trial?button('settings','โหมดทดลอง · รีเฟรชแล้วเริ่มใหม่ '+icon('ChevronRight',16),'FlaskConical','sample-banner'):
      batch?button('settings','ยอดรวมมีข้อมูลตัวอย่าง '+sampleCount+' รายการ '+icon('ChevronRight',16),'FlaskConical','sample-banner'):''}
    <div class="overview">
      <section class="balance blueprint"><div><span>มูลค่ารวมในทะเบียน</span><strong class="${baht(total).length>12?'long':''}">${baht(total)}</strong>
      <div class="metrics"><span>ทั้งหมด<b>${number(items.length)} รายการ</b></span><span>กำลังยืม<b>${items.filter(i=>i.loanId).length} ชิ้น</b></span></div></div><img src="./toolbox.svg" alt=""></section>
      <section class="card shortcuts">${panelHeader('ทำรายการด่วน')}
        <div>${Object.entries(quick).map(([key,[title,symbol,tone]])=>button(key,title,symbol,tone)).join('')}</div></section>
    </div><div class="categories">${cards}</div>
    <div class="lower"><section class="card">${panelHeader('รายการล่าสุด','history','ดูทั้งหมด')}${history(events.slice(0,5))}</section>
    <section class="card">${panelHeader('แจ้งเตือน','alerts','ดูทั้งหมด')}${warningList(items)}</section></div>`
}
export function groupTile(i) {
  if(i.thumbnail?.toBase64) return '<img class="item-thumb" alt="" src="data:image/jpeg;base64,'+i.thumbnail.toBase64()+'">'
  const slot=sampleIndex(i.id)
  if(slot!==undefined) {
    // The illustrations have uneven margins. Center a square on each drawing.
    const row=Math.floor(slot/5)
    const x=[116,341,563,794,1026][slot%5]
    const y=[134,377,614,848,1067,1276][row]
    const size=[222,222,222,222,218,220][row]
    const box=[x-size/2,y-size/2,size,size].join(' ')
    return '<svg class="item-thumb sample-art" viewBox="'+box+'" aria-hidden="true"><image href="./samples.webp" width="1145" height="1374"/></svg>'
  }
  const tone = {TL:'blue',SP:'purple',CS:'orange',AC:'green'}[i.group]
  return '<span class="tile '+tone+'">'+icon(groups[i.group][1],22)+'</span>'
}
export function status(i) {
  if(isStock(i)) return '<span class="tag '+(isLow(i)?'warn':'')+'">'+number(i.quantity)+' '+escape(i.unit)+'</span>'
  return '<span class="tag '+(available(i)?'':'warn')+'">'+(available(i)?'พร้อมใช้':overdue(i)?'เกินกำหนด':'ถูกยืม')+'</span>'
}
const states = {
  ready:['พร้อมให้ยืม',i=>i.group==='TL' && available(i)],
  lent:['ถูกยืม',i=>i.loanId],
  late:['เกินกำหนดคืน',overdue],
  low:['ถึงจุดสั่งซื้อ',isLow],
  gone:['หมดสต็อก',i=>isStock(i) && i.quantity===0],
  demo:['ข้อมูลตัวอย่าง',i=>isSampleCode(i.id)],
  real:['ข้อมูลจริง',i=>!isSampleCode(i.id)]
}
export const clearFilters = {group:'',term:'',condition:'',brandFilter:'',place:''}
export function filterPanel({items,group,condition,brandFilter,place,places}) {
  const storage=[...places.list.map(p=>['id:'+p.id,p.code+' · '+p.path])]
  if(places.root.direct.length) storage.push(['none','ยังไม่ผูกที่เก็บ'],...[...new Set(places.root.direct.map(i=>i.location).filter(Boolean))].map(s=>['text:'+s,s]))
  function select(name,label,entries,current) {
    return '<label>'+label+'<select name="'+name+'"><option value="">ทั้งหมด</option>'+
      entries.map(([key,title])=>'<option value="'+escape(key)+'" '+(key===current?'selected':'')+'>'+escape(title)+'</option>').join('')+'</select></label>'
  }
  const options = key => [...new Set(items.map(i=>i[key]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'th')).map(s=>[s,s])
  return '<form id="filter-form">'+select('group','กลุ่ม',Object.entries(groups).map(([key,[name]])=>[key,name]),group)+
    select('condition','สถานะ / ชุดข้อมูล',Object.entries(states).map(([key,[name]])=>[key,name]),condition)+
    select('brandFilter','ยี่ห้อ',options('brand'),brandFilter)+select('place','ที่จัดเก็บ (รวมระดับย่อย)',storage,place)+
    '<div class="commands">'+button('clear','ล้างตัวกรอง','RotateCw','secondary')+'<button class="primary">ใช้ตัวกรอง</button></div></form>'
}
export function inventoryRows(list) {
  return list.map(i=>`
    <button class="row" data-act="detail" data-id="${escape(i.id)}">${groupTile(i)}<span class="grow">
    <b>${escape(i.name)}</b><small>${isSampleCode(i.id)?'<span class="sample-tag">ตัวอย่าง</span> ':''}${escape([i.id,i.brand,i.model,i.location].filter(Boolean).join(' · '))}</small></span>${status(i)}${icon('ChevronRight',16)}</button>`).join('')
}
export function inventory({items,term,group,condition,brandFilter,place,places}) {
  const selected=place.startsWith('id:')?places.byId.get(place.slice(3)):null
  const locationName=selected?.path || (place==='none'?'ยังไม่ผูกที่เก็บ':place.startsWith('text:')?place.slice(5):place?'ไม่พบที่เก็บ':'')
  const matches=i=>!place || (selected?i.placeTrail?.includes(selected.id):!i.placeCode && (place==='none'||place==='text:'+i.location))
  const filter = button('group','ทั้งหมด','',!group?'active':'')+Object.entries(groups).map(([key,[name]])=>button('group',name,'',group===key?'active':'',key)).join('')
  const list=items.filter(i=>(!group || group===i.group) && (!condition || states[condition][1](i)) &&
    (!brandFilter || i.brand===brandFilter) && matches(i) &&
    [i.id,i.name,i.brand,i.model,i.typeName,i.location,i.placeCode,i.borrower].join(' ').toLowerCase().includes(term.trim().toLowerCase()))
  const summary=[groups[group]?.[0],states[condition]?.[0],brandFilter,locationName,term.trim()].filter(Boolean)
  list.sort((a,b)=>a.id.localeCompare(b.id))
  return `<div class="heading"><h1>คลัง <small>${number(list.length)} รายการ</small></h1>${button('places','ที่จัดเก็บ','FolderTree','link place-open')}</div>
    <div class="filters">
      ${button('filters','ตัวกรอง','SlidersHorizontal','filter-open'+(summary.length?' enabled':''))}
      ${filter}
    </div>
    ${summary.length?'<div class="filter-info"><span>'+escape(summary.join(' · '))+'</span>'+button('clear','ล้างตัวกรอง','X','link')+'</div>':''}
    <section class="card">${list.length?inventoryRows(list):
    empty(term?'ไม่พบรายการ':'ยังไม่มีทะเบียนในกลุ่มนี้',term?'ลองค้นหาด้วยชื่อหรือรหัสอื่น':'กด + ด้านขวาบนเพื่อเพิ่มรายการ','Package')}</section>`
}
export function settings({user,dark,batch}) {
  return `<div class="heading"><h1>ตั้งค่า</h1></div>
    <section class="card settings"><div class="row">${icon(trial?'FlaskConical':'UserRound')}<span class="grow"><b>${trial?'โหมดทดลอง':escape(displayName(user))}</b>
      ${trial?'<small>ข้อมูลและรูปที่เพิ่มอยู่ในหน้านี้เท่านั้น รีเฟรชเพื่อเริ่มใหม่ด้วยชุดตัวอย่าง 30 รายการ</small>':''}</span></div>
    ${publicTrial?button('copy-trial','คัดลอกลิงก์ทดลอง','Link2','row link'):''}
    ${button('places','จัดการที่จัดเก็บ','FolderTree','row')}
    ${button('theme','โหมดมืด <span class="tag">'+(dark?'เปิด':'ปิด')+'</span>','Moon','row')}
    ${button('help','คู่มือการใช้งาน','Info','row')}
    ${trial?'<a class="row live-link" href="'+escape(liveURL)+'" target="_blank" rel="noopener">'+icon('ShieldCheck')+'เปิดคลังจริงด้วยบัญชี Google '+icon('ArrowUpRight',16)+'</a>':button('logout','ออกจากระบบ','LogOut','row danger')}</section>
    <section class="card trial"><h2>${icon('FlaskConical')} เมนูพิเศษช่วงทดสอบ</h2>
      <p>${batch?'มีข้อมูลตัวอย่าง '+sampleCount+' รายการในคลัง':'ลองใช้ข้อมูล '+sampleCount+' รายการ ครบทั้ง 4 กลุ่ม'} พร้อมภาพการ์ตูนทุกรายการ มีตัวอย่างการยืมและสต็อกใกล้หมด</p>
      <button data-act="seed" class="row" ${batch?'disabled':''}>${icon('Plus')} เพิ่มข้อมูลตัวอย่าง</button>
      <button data-act="purge" class="row danger" ${batch?'':'disabled'}>${icon('Trash2')} ล้างข้อมูลตัวอย่างทั้งหมด</button>
    </section>${credit}`
}
