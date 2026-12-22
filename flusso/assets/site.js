'use strict'
;(() => {
 const $=s=>document.querySelector(s)
 const {page,base,ga}=document.documentElement.dataset
 const search=new URLSearchParams(location.search)
 // Preserve old Aquatek bookmarks on the new host.
 if(page==='home' && location.origin===new URL(base).origin && search.has('p')){
   const old={realizzazioni:'realizzazioni',contatti:'contatti',azienda:'azienda',piscine:search.get('idtipo')==='97'?'piscine-a-skimmer':search.get('idtipo')==='94'?'piscine-a-sfioro':'progettazione-piscine'}
   if(Object.hasOwn(old,search.get('p'))){
     const to=new URL(old[search.get('p')]+'/',base)
     for(const k of ['utm_source','utm_medium','utm_campaign','utm_content']) if(search.has(k)) to.searchParams.set(k,search.get(k))
     location.replace(to.href)
     return
   }
 }
 // Only allow known event names and page keys. No values from the contact form.
 let enabled=false
 function track(name){if(enabled)window.gtag('event',name,{page_key:page})}
 if(ga){
   const consent=$('#consent'),key='aq-stat-v1'
   function enable(){
     if(enabled)return
     window.dataLayer=window.dataLayer||[]
     window.gtag=function(){window.dataLayer.push(arguments)}
     window.gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'})
     window.gtag('js',new Date())
     const clean=new URL(location.pathname,location.origin)
     for(const key of ['utm_source','utm_medium','utm_campaign','utm_content']){
       const v=search.get(key)
       if(v&&/^[a-z0-9_-]{1,70}$/i.test(v))clean.searchParams.set(key,v)
     }
     let ref=''
     try{ref=new URL(document.referrer).origin}catch{}
     window.gtag('config',ga,{page_location:clean.href,page_referrer:ref,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_domain:'none',cookie_expires:15552000})
     const t=document.createElement('script')
     t.src='https://www.googletagmanager.com/gtag/js?id='+ga
     t.async=true
     document.head.append(t)
     enabled=true
   }
   let pref
   try{pref=JSON.parse(localStorage.getItem(key))}catch{}
   if(pref?.until>Date.now()){if(pref.value==='yes')enable()}else consent.showModal()
   document.querySelectorAll('[data-consent-open]').forEach(btn=>btn.onclick=()=>consent.showModal())
   consent.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{
     const value=btn.dataset.choice
     try{localStorage.setItem(key,JSON.stringify({value,until:Date.now()+15552000000}))}catch{}
     consent.close()
     if(value==='yes')enable()
     else if(enabled){
       window['ga-disable-'+ga]=true
       enabled=false
       window.gtag('consent','update',{analytics_storage:'denied'})
       for(const item of document.cookie.split(';')) {
         const name=item.split('=')[0].trim()
         if(name==='_ga'||name==='_ga_'+ga.slice(2))document.cookie=name+'=; Max-Age=0; Path=/; SameSite=Lax'
       }
       location.reload()
     }
   })
 }
 document.addEventListener('click',ev=>{
   const el=ev.target.closest('[data-event]')
   if(el)track(el.dataset.event)
 })
 const header=$('header'),toggle=$('#hamburger'),sub=$('.sub'),small=matchMedia('(max-width:920px)')
 function headerState(){
   header.classList.toggle('stuck',scrollY>48)
   header.classList.toggle('clear',page==='home'&&scrollY<=48&&!header.classList.contains('open'))
 }
 function menu(open){
   header.classList.toggle('open',open)
   toggle.setAttribute('aria-expanded',String(open))
   toggle.setAttribute('aria-label',open?'Chiudi menu':'Apri menu')
   if(!open)sub.open=false
   headerState()
 }
 headerState()
 addEventListener('scroll',headerState,{passive:true})
 toggle.onclick=()=>{const open=!header.classList.contains('open');menu(open);if(open)sub.querySelector('summary').focus()}
 small.addEventListener('change',()=>menu(false))
 document.addEventListener('click',e=>{
   if(!sub.contains(e.target))sub.open=false
   if(!header.contains(e.target))menu(false)
 })
 document.addEventListener('focusin',e=>{
   if(!header.contains(e.target))menu(false)
   else if(!small.matches&&!sub.contains(e.target))sub.open=false
 })
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){
     if(sub.open){sub.open=false;sub.querySelector('summary').focus()}
     else if(header.classList.contains('open')){menu(false);toggle.focus()}
   }
 })
 ;(function lettore(cuts,duration){
 const film=document.getElementById('film')
 if(!film)return
 const pause=document.getElementById('pause'),counter=document.getElementById('current')
 const progress=document.querySelector('.progress span')
 const portrait=matchMedia('(max-aspect-ratio: 4/5)')
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const mode=new URLSearchParams(location.search).get('film')
 // Nella demo si presenta subito il film. Sul sito del cliente si rispetta
 // anche la preferenza di sistema per la riduzione del movimento.
 const demo=document.documentElement.dataset.base?.endsWith('/flusso/')
 const automatic=()=>mode==='1'||(mode!=='0'&&(demo||!reduce.matches)&&!navigator.connection?.saveData)
 let manual=null,visible=true,raf=0,chapter=0,pending=null
 const active=()=>!document.hidden&&visible&&!window.frameElement?.closest('[inert]')
 function load(){
   if(film.getAttribute('src'))return
   film.muted=true
   film.preload='auto'
   film.src=film.dataset.folder+(portrait.matches?'verticale':'panorama')+'.mp4?m='+film.dataset.versione
 }
 function draw(){
   const time=pending??film.currentTime
   const next=Math.max(0,cuts.findLastIndex(n=>time>=n))
   if(chapter!==next){
     chapter=next
     counter.textContent=String(chapter+1).padStart(2,'0')
   }
   progress.style.transform='scaleX('+Math.min(time/duration,1)+')'
 }
 function tick(){draw();if(!film.paused)raf=requestAnimationFrame(tick)}
 function state(){
   const playing=!film.paused
   pause.classList.toggle('playing',playing)
   pause.setAttribute('aria-label',playing?'Pausa video':'Riproduci video')
   cancelAnimationFrame(raf)
   if(playing)tick()
 }
 function run(){
   if(!(manual??automatic())||!active()){film.pause();return}
   load()
   if(film.paused)film.play().catch(e=>{
     if(e.name!=='AbortError'){manual=false;state()}
   })
 }
 film.onplaying=()=>{film.classList.add('ready');state()}
 film.onpause=state
 film.onloadedmetadata=()=>{
   if(pending!==null){film.currentTime=pending;pending=null}
 }
 film.onseeked=()=>{film.classList.add('ready');draw()}
 film.onerror=()=>{
   film.classList.remove('ready')
   document.querySelector('.controls').hidden=document.querySelector('.arrows').hidden=true
 }
 function jump(by){
   const n=(chapter+cuts.length+by)%cuts.length
   load()
   const t=cuts[n]+.05
   if(film.readyState>=1){pending=null;film.currentTime=t}
   else pending=t
   draw()
 }
 document.getElementById('prev').onclick=()=>jump(-1)
 document.getElementById('next').onclick=()=>jump(1)
 pause.onclick=()=>{manual=film.paused;run()}
 reduce.addEventListener('change',run)
 portrait.addEventListener('change',()=>{
   if(!film.getAttribute('src'))return
   pending=pending??film.currentTime
   film.pause()
   film.removeAttribute('src')
   film.classList.remove('ready')
   load();run()
 })
 document.querySelector('.controls').hidden=document.querySelector('.arrows').hidden=false
 document.addEventListener('visibilitychange',run)
 document.addEventListener('aquatek:confronto',run)
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;run()},{threshold:0}).observe(film)
 run()
})([0,2.25,4.25],6.166666666666667)
 const viewer=$('#viewer')
 if(viewer){
   for(const btn of document.querySelectorAll('[data-zoom]')){
     btn.onclick=()=>{
       const image=viewer.querySelector('img')
       image.alt=btn.querySelector('img').alt
       image.src=btn.dataset.zoom
       viewer.showModal()
     }
   }
   viewer.onclick=e=>{if(e.target===viewer)viewer.close()}
 }
;(function richiesteOnline(track,search){
 const f=document.querySelector('#request')
 if(!f)return
 f.hidden=false
 const submit=f.querySelector('[type=submit]'),status=f.querySelector('#esito'),copy=f.querySelector('#copia-richiesta')
 const phone=f.elements.telefono,available=f.dataset.attivo==='si'
 const service=new Map([['ristrutturazione','Ristrutturazione'],['consulenza','Consulenza']]).get(search.get('progetto'))||'Piscina'
 let busy=false,uncertain=false
 const notify=(s,warn=false)=>{status.textContent=s;status.classList.toggle('avviso',warn)}
 if(!available)notify('Copia la richiesta e inviala a info@aquatek.it. Se preferisci, chiamaci direttamente.',true)
 submit.hidden=submit.disabled=!available
 copy.hidden=available
 const collect=()=>{
   const v=new FormData(f),field=k=>String(v.get(k)||'').trim()
   return {Nome:field('nome'),Cognome:field('cognome'),Cellulare:field('telefono'),email:field('email'),Comune:field('comune'),CAP:field('cap'),Progetto:service,Larghezza:field('larghezza'),Lunghezza:field('lunghezza'),'Profondità':field('profondita'),Permessi:field('permessi'),Investimento:field('investimento')||'Non indicato',Note:field('idea')}
 }
 f.addEventListener('input',()=>track('quote_start'),{once:true})
 const validate=()=>{
   const text=phone.value.trim()
   const numero=text.replace(/[\s()./-]/g,'').replace(/^00/,'+')
   const italiano=numero.replace(/^\+39/,'')
   const valido=/^\+?[0-9\s()./-]+$/.test(text)&&(
     numero.startsWith('+')&&!numero.startsWith('+39')
       ? /^\+[1-9]\d{6,14}$/.test(numero)
       : /^3\d{8,9}$/.test(italiano)
   )
   phone.setCustomValidity(!text||valido?'':'Controlla il numero di cellulare. Per un numero estero, includi il prefisso internazionale.')
 }
 phone.addEventListener('input',validate)
 f.addEventListener('input',()=>{copy.textContent='Copia la richiesta'})
 copy.onclick=async()=>{
   validate()
   if(!f.reportValidity())return
   const text=Object.entries(collect()).map(([key,val])=>key+' · '+val).join('\n')
   try{await navigator.clipboard.writeText(text);copy.textContent='Richiesta copiata';notify('Testo copiato. Incollalo nella tua e-mail a info@aquatek.it per inviarlo.')}
   catch{const box=f.querySelector('#testo-copia')||document.createElement('textarea');box.id='testo-copia';box.setAttribute('aria-label','Testo da copiare');box.readOnly=true;box.rows=10;box.value=text;copy.after(box);box.select();notify('Seleziona e copia il testo della richiesta.')}
 }
 f.addEventListener('submit',async event=>{
   event.preventDefault()
   if(!available||busy||f.elements._honey.value)return
   validate()
   if(!f.reportValidity())return
   if(uncertain&&!window.confirm('L’invio precedente non è confermato. Una nuova richiesta potrebbe arrivare due volte. Vuoi inviarne una nuova?'))return
   const id=crypto.randomUUID().slice(0,12).toUpperCase()
   const body={...collect(),Riferimento:id,_subject:'Richiesta dal sito Aquatek · '+id,_template:'table'}
   busy=true;submit.disabled=true;copy.hidden=true
   const inputs=[...f.querySelectorAll('input,select,textarea')]
   inputs.forEach(n=>n.readOnly=true)
   inputs.forEach(n=>n.disabled=true)
   f.setAttribute('aria-busy','true');notify('Invio in corso…')
   const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000)
   let result
   try{
     const r=await fetch('https://formsubmit.co/ajax/info@aquatek.it',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/json'},body:JSON.stringify(body),signal:ctl.signal,credentials:'omit',referrerPolicy:'origin'})
     if(r.ok)result=await r.json()
   }catch{}finally{
     clearTimeout(timer);f.setAttribute('aria-busy','false')
     inputs.forEach(n=>{n.disabled=false;n.readOnly=false})
     submit.disabled=false;busy=false
   }
   const activation=/activat|confirm|verif|check your (email|inbox)/i.test(result?.message||'')
   if(!activation&&(result?.success===true||result?.success==='true')){
     uncertain=false;f.reset()
     notify('Grazie. Il servizio ha accettato la richiesta. Riferimento '+id+'.')
     track('quote_accepted')
   }else{
     uncertain=true;copy.hidden=false;copy.textContent='Copia la richiesta'
     const tel=document.querySelector('.direct a[href^="tel:"]')?.textContent
     notify((activation?'Il servizio è in attesa di attivazione.':'Invio non confermato.')+' Riferimento '+id+'. I dati restano qui. Chiamaci al '+tel+' oppure scrivi a info@aquatek.it.',true)
     track('quote_unconfirmed')
   }
   status.focus({preventScroll:true});status.scrollIntoView({block:'nearest'})
 })
})(track,search)
})()
;(function scorri(){
 for(const gallery of document.querySelectorAll('.carosello')){
   const reel=gallery.querySelector('.nastro'),slides=[...reel.children],live=gallery.querySelector('.passi span')
   const index=()=>Math.max(0,Math.min(slides.length-1,Math.round(reel.scrollLeft/reel.clientWidth)))
   const go=step=>reel.scrollTo({left:((index()+step+slides.length)%slides.length)*reel.clientWidth,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
   for(const el of gallery.querySelectorAll('[data-step]'))el.onclick=()=>go(Number(el.dataset.step))
   reel.addEventListener('scroll',()=>{const text=(index()+1)+' / '+slides.length;if(live.textContent!==text)live.textContent=text},{passive:true})
   reel.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(e.key==='ArrowLeft'?-1:1)}}
 }
})()

;(function attivaMedia(){
 const one=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
 const screen=one('#cinema'),big=screen?.querySelector('video')
 function stopOther(playing){for(const v of all('video'))if(v!==playing&&!v.paused)v.pause()}
 for(const v of all('video'))v.addEventListener('play',()=>stopOther(v))
 if('IntersectionObserver' in window){
   const obs=new IntersectionObserver(list=>{for(const e of list)if(!e.isIntersecting)e.target.pause()})
   for(const v of all('.ripresa video'))obs.observe(v)
 }
 for(const b of all('[data-guarda]')){
   b.addEventListener('click',()=>{
     const clip=b.parentNode.querySelector('video[hidden]')
     const label=clip.getAttribute('aria-label')
     big.src=clip.src
     big.setAttribute('aria-label',label)
     screen.querySelector('p').textContent=label
     screen.showModal()
     big.play().catch(()=>{})
   })
 }
 screen?.addEventListener('close',()=>{big.pause();big.removeAttribute('src');big.load()})
 for(const modal of all('.schermo'))modal.addEventListener('click',e=>{if(e.target===modal)modal.close()})
 const palette=one('#luci-video')
 if(palette){
   const btns=all('[data-tinta]')
   let target=null
   function select(b){for(const x of btns)x.setAttribute('aria-pressed',String(x===b))}
   function seek(){if(target!==null&&palette.readyState>=1)palette.currentTime=target}
   palette.addEventListener('loadedmetadata',seek)
   palette.addEventListener('play',()=>{if(target!==null)palette.currentTime=0;target=null;select(null)})
   palette.addEventListener('seeked',()=>{if(target!==null&&Math.abs(target-palette.currentTime)>.1){target=null;select(null)}})
   for(const b of btns)b.addEventListener('click',()=>{
     palette.pause();target=Number(b.dataset.tinta);select(b)
     if(palette.readyState>=1)seek()
     else if(palette.preload==='none'){palette.preload='auto';palette.load()}
   })
 }
 const viewer=one('#ingrandita')
 if(viewer){
   let group=[]
   let pos=0
   const show=i=>{
     pos=(i+group.length)%group.length
     const im=group[pos].querySelector('img'),out=viewer.querySelector('img')
     out.src=im.src;out.alt=im.alt
     viewer.querySelector('span').textContent=(pos+1)+' / '+group.length+' · '+group[pos].nextElementSibling.textContent
   }
   for(const box of all('.collezione')){
     const buttons=[...box.querySelectorAll('.apri-opera')]
     if(buttons.length>9){
       const figures=[...box.querySelectorAll('figure')]
       const more=document.createElement('button')
       more.type='button'
       more.className='mostra-foto'
       const toggle=expanded=>{
         figures.slice(9).forEach(f=>f.hidden=!expanded)
         more.textContent=expanded?'Mostra meno foto':'Mostra tutte le foto ('+figures.length+')'
         more.setAttribute('aria-expanded',String(expanded))
       }
       toggle(false)
       more.onclick=()=>{
         const opening=more.getAttribute('aria-expanded')==='false'
         toggle(opening)
         if(opening)buttons[9].focus()
         else box.scrollIntoView({block:'start'})
       }
       box.after(more)
     }
     buttons.forEach((btn,i)=>btn.addEventListener('click',()=>{group=buttons;show(i);viewer.showModal()}))
   }
   viewer.querySelectorAll('div button').forEach((b,i)=>b.onclick=()=>show(pos+(i?1:-1)))
   viewer.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key))show(pos+(e.key==='ArrowRight'?1:-1))}
 }
})()
;(()=>{
 const area=new URLSearchParams(location.search).get('zona')
 const field=document.querySelector('#request input[name="comune"]')
 if(field&&!field.value&&["Treviso","Padova","Venezia","Udine","Vicenza","Jesolo","Bibione"].includes(area))field.value=area
})()

;(function interazioni(richieste){
 // Navigazione diretta sul clic normale. Il link nativo resta disponibile senza JS e con i tasti modificatori.
 const profilo=document.querySelector('footer a[data-event="instagram_click"]')
 profilo?.addEventListener('click',event=>{
   if(event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey)return
   if(profilo.protocol!=='https:')return
   location.assign(profilo.href)
   event.preventDefault()
 })
 const menu=document.querySelector('#menu')
 const subs=[...menu.querySelectorAll('details.sub')]
 for(const el of subs)el.addEventListener('toggle',()=>{if(el.open)for(const other of subs)if(other!==el)other.open=false})
 // I collegamenti puntano alle risposte della home anche dalle pagine interne.
 const mediaMenu=matchMedia('(max-width:920px)')
 for(const opt of subs.slice(1)){
   mediaMenu.addEventListener('change',()=>opt.open=false)
   document.addEventListener('click',e=>{
     if(!opt.contains(e.target)||e.target.closest('a'))opt.open=false
   })
   document.addEventListener('focusin',e=>{
     if(!opt.contains(e.target)&&(!menu.contains(e.target)||!mediaMenu.matches))opt.open=false
   })
   document.addEventListener('keydown',e=>{
     if(e.key==='Escape'&&opt.open){e.stopImmediatePropagation();opt.open=false;opt.querySelector('summary').focus()}
   },true)
 }
 const reveal=hash=>{
   if(!/^#(?:domande-frequenti|faq-[a-z-]+)$/.test(hash))return
   const target=document.getElementById(hash.slice(1))
   if(!target)return
   if(target.matches('details')){
     target.open=true
     target.querySelector('summary').focus({preventScroll:true})
   }
   requestAnimationFrame(()=>target.scrollIntoView({block:'start'}))
 }
 menu.querySelector('.domande').addEventListener('click',e=>{
   const link=e.target.closest('a')
   if(!link||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
   const toggle=document.getElementById('hamburger')
   if(toggle.getAttribute('aria-expanded')==='true')toggle.click()
   if(link.hash===location.hash)reveal(location.hash)
 })
 addEventListener('hashchange',()=>reveal(location.hash))
 if(location.hash)reveal(location.hash)
 const opzione=new URLSearchParams(location.search).get('opzione'),idea=document.querySelector('#request textarea[name="idea"]')
 if(idea&&!idea.value){
   if(opzione==='assistenza')idea.value='Vorrei richiedere assistenza per la mia piscina.'
   else if(Object.hasOwn(richieste,opzione))idea.value='Vorrei una consulenza per '+richieste[opzione]+'.'
 }
 const box=document.getElementById('circuito')
 if(!box)return
 const btn=[...box.querySelectorAll('[data-punto]')],parts=[...box.querySelectorAll('[data-parte]')]
 for(const b of btn)b.addEventListener('click',()=>{
   const selected=b.getAttribute('aria-pressed')==='true'?'':b.dataset.punto
   for(const other of btn)other.setAttribute('aria-pressed',String(selected===other.dataset.punto))
   for(const part of parts)part.classList.toggle('attenua',!!selected&&selected!==part.dataset.parte)
   if(selected&&matchMedia('(max-width:920px)').matches){
     const figure=box.querySelector('figure')
     if(figure.getBoundingClientRect().top<60)figure.scrollIntoView({block:'start'})
   }
 })
})({"idromassaggio":"una seduta con idromassaggio","cascata-cervicale":"una cascata cervicale","blower-geyser":"un geyser ad aria con blower","tapparella":"una copertura a tapparella","invernale":"una copertura invernale di sicurezza","isotermica":"una copertura isotermica","pompa-di-calore":"una pompa di calore","scambiatore":"uno scambiatore di calore","bianco":"l’illuminazione a LED bianchi","rgb-rgbw":"i fari LED RGB e RGBW","gradini":"l’illuminazione dei gradini e del bordo","comandi-luce":"i comandi e gli scenari di luce"})
