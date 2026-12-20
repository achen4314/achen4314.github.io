const enc=new TextEncoder(),dec=new TextDecoder(),sub=crypto.subtle
const from64=t=>Uint8Array.from(atob(t),x=>x.charCodeAt(0))
const to64=b=>{
 let t=''
 for(let i=0;i<b.length;i+=16384)t+=String.fromCharCode(...b.subarray(i,i+16384))
 return btoa(t)
}
async function keyFor(password,salt){
 const raw=await sub.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey'])
 return sub.deriveKey({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:from64(salt)},raw,{name:'AES-GCM',length:256},false,['decrypt'])
}
document.querySelector('form').onsubmit=async e=>{
 e.preventDefault()
 const btn=document.querySelector('button'),msg=document.querySelector('p')
 btn.disabled=true;msg.textContent='正在解锁…'
 try{
  const r=await fetch('./studio.bin',{cache:'no-store'})
  if(!r.ok)throw Error('加载失败，请刷新重试')
  const box=await r.json()
  const key=await keyFor(e.target.elements.password.value.trim(),box.salt)
  const body=await sub.decrypt({name:'AES-GCM',iv:from64(box.iv)},key,from64(box.data))
  const contents=JSON.parse(dec.decode(body))
  const dbKey=await sub.importKey('raw',from64(contents.dbKey),'AES-GCM',false,['encrypt','decrypt'])
  const script=URL.createObjectURL(new Blob([contents.ui],{type:'text/javascript'}))
  const mod=await import(script)
  URL.revokeObjectURL(script)
  const bridgeKey=await sub.importKey('raw',enc.encode('reader-v1:'+e.target.elements.password.value.trim()),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  e.target.reset()
  document.body.innerHTML='<header id="head"></header><main id="app">正在打开资料…</main><div id="toast" role="alert"></div>'
  document.querySelector('style').textContent=contents.style
  await mod.start(dbKey,enc,dec,to64,from64,bridgeKey)
 }catch(err){
  msg.textContent=err.name==='OperationError'?'密码不正确或资源受损。':'加载失败，请检查网络和浏览器后重试。'
 }finally{btn.disabled=false}
}
