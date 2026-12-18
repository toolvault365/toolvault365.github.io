import {Bytes, Timestamp, getDocFromServer, collection, doc, onSnapshot, runTransaction, serverTimestamp, query, orderBy, limit} from 'firebase/firestore'
import {db} from './firebase.js'
export {watchAuth,login,logout,allowed} from './firebase.js'

export const reference=(name,id)=>doc(db,name,id)
export const run=fn=>runTransaction(db,fn)
export const read=getDocFromServer
export const time=ms=>Timestamp.fromMillis(ms)
export const bytes=base64=>Bytes.fromBase64String(base64)
export const serverTime=serverTimestamp

export function watch(samplesRef,onData,onError) {
  const streams = {
    samples: samplesRef,
    places: reference('settings','locations'),
    items: collection(db,'items'),
    events: query(collection(db,'events'),orderBy('at','desc'),limit(50))
  }
  const fresh = new Set()
  const data = {}
  const cancel = Object.entries(streams).map(([name,source]) =>
    onSnapshot(source,{includeMetadataChanges:true},snapshot => {
      if(snapshot.metadata.hasPendingWrites) return
      if(snapshot.metadata.fromCache) {
        fresh.delete(name)
      } else {
        fresh.add(name)
        data[name] = snapshot.docs ? snapshot.docs.map(d=>({...d.data(),id:d.id})) : snapshot.data()
      }
      if(fresh.size !== Object.keys(streams).length) return onData(null)
      onData(data)
    },onError)
  )
  return () => cancel.forEach(stop=>stop())
}
