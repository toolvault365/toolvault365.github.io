// Run with node --test places.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {copyTree,indexPlaces,editTree,assignPlace,moveItem} from './places.js'

function fixture() {
  const tree=copyTree()
  const add=(parent,id,name=id)=>editTree(tree,{kind:'create',parent,name},id)
  const read=id=>indexPlaces(tree).byId.get(id)
  const edit=(target,parent,name)=>editTree(tree,{kind:'edit',target,parent,name,revision:read(target).revision},'edited')
  const remove=(target,samples)=>editTree(tree,{kind:'delete',target,revision:read(target).revision},'remove',samples)
  add('','area');add('area','room');add('room','cabinet');add('cabinet','drawer');add('drawer','box')
  return {tree,add,edit,read,remove}
}

test('Codes and membership include all descendants, even when items are placed directly on a parent',()=>{
  const {tree,read,add}=fixture()
  assert.equal(read('box').code,'B01-R01-C01-L01-P01')
  assert.throws(()=>add('box','too-deep'),/5 ระดับ/)
  assert.throws(()=>add('room','duplicate',' CABINET '),/ซ้ำ/)
  const items=[{placeId:'room'},{placeId:'box'},{location:'old location'}]
  const index=indexPlaces(tree,items)
  assert.equal(index.byCode.get('B01-R01').members.length,2)
  assert.equal(index.byId.get('room').direct.length,1)
  assert.equal(index.root.direct[0].location,'old location')
  assert.equal(items[1].placeTrail.length,5)
})

test('Moving a branch keeps permanent QR targets and never reuses an old code',()=>{
  const {read,add,edit,remove}=fixture()
  add('area','second')
  assert.throws(()=>edit('cabinet','box','Loop'),/ระดับ/)
  edit('cabinet','second','New cabinet')
  assert.equal(read('box').code,'B01-R02-C01-L01-P01')
  assert.equal(read('box').path,'area / second / New cabinet / drawer / box')
  remove('box')
  add('drawer','next')
  assert.equal(read('next').code,'B01-R02-C01-L01-P02')
})

test('Deletion checks children, permanent registrations and samples. A stale move is rejected',()=>{
  const {tree,read,remove}=fixture()
  assert.throws(()=>remove('drawer'),/ย่อย/)
  assert.throws(()=>remove('box',[{placeId:'box'}]),/มีของ/)
  const item={name:'tool',...assignPlace(tree,'','box')}
  assert.throws(()=>remove('box'),/มีของ/)
  const input={from:'box',placeId:'room'}
  Object.assign(item,moveItem(tree,item,input).change)
  assert.throws(()=>moveItem(tree,item,input),/ถูกย้าย/)
  assert.equal(read('room').used,1)
  remove('box')
  assert.throws(()=>assignPlace(tree,'','box'),/ไม่พบ/)
})
