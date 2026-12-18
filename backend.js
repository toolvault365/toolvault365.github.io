// Turn off the public trial here and rebuild to require Google for every URL.
export const publicTrial = true
const mode = new URLSearchParams(location.search).get('mode')
// Pre-trial printed QR labels have only #item/... and belong to the private inventory.
export const trial = publicTrial && (mode==='demo' || (mode!=='live' && !/^#(item|place)\//.test(location.hash)))
export const trialURL = new URL('./?mode=demo',location.href).href
export const liveURL = new URL('./?mode=live',location.href).href

// The choice is fixed for the entire page. A demo never initializes Firebase.
export const backend = trial ? await import('./trial.js') : await import('./cloud.js')
export const {reference,run,read,watch,time,bytes,serverTime} = backend
