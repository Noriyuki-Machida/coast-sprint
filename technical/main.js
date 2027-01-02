'use strict'
const get=key=>{try{return localStorage.getItem('coast-sprint.tech.'+key)}catch{return null}}
const put=(key,value)=>{try{localStorage.setItem('coast-sprint.tech.'+key,value)}catch{}}
let course=clamp(Number(get('track'))|0,0,3), model=Number(get('model'))===1?1:0
const linkedTrack=new URLSearchParams(location.search).get('track')
const linkedIndex=tracks.findIndex(t=>t.id===linkedTrack)
if(linkedIndex>=0)course=linkedIndex
const linkedModel=new URLSearchParams(location.search).get('model')
if(linkedModel==='0'||linkedModel==='1')model=Number(linkedModel)
let sound=get('sound')!=='off', audio,engine,gain,low
let state='menu',race,count,frame=0,previous=0,carry=0,ready=false
let frames=0,frameSeconds=0
const paints=[0xf01012,0xffbd04,0x1465ee,0xeef2f6]
const paintNames=['赤','黄','青','白']
const paintIndex=()=>clamp(Number(get('paint.'+model)??model)|0,0,3)
const music=new Audio()
music.preload='none'
music.src='../assets/coast-boost.mp3'
music.loop=true
music.volume=.32
function syncMusic(){
 if(sound&&state==='run')music.play().catch(()=>{})
 else music.pause()
}
const keys=new Set(),pointers=new Map()
const held=code=>keys.has(code)||[...pointers.values()].includes(code)
const recordKey=()=>(location.pathname.endsWith('/trial.html')?'trial.best.':'best.')+course+'.'+model
const best=()=>Number(get(recordKey()))||0
function resetInput(){
 keys.clear();pointers.clear()
 document.querySelectorAll('.down').forEach(b=>b.classList.remove('down'))
}
// Two resonances of one looping noise source, with separate envelopes.
let squeal,skid
function tyreSounds(){
 const buffer=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
 const samples=buffer.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=2*Math.random()-1
 const noise=audio.createBufferSource()
 noise.buffer=buffer
 noise.loop=true
 function band(q){
  const filter=audio.createBiquadFilter(),level=audio.createGain()
  filter.type='bandpass'
  filter.Q.value=q
  level.gain.value=0
  noise.connect(filter).connect(level).connect(audio.destination)
  return {pitch:filter.frequency,volume:level.gain}
 }
 squeal=band(24)
 skid=band(2.8)
 noise.start()
}
function startAudio(){
 if(!sound)return
 try{
  if(!audio){
   audio=new AudioContext()
   engine=audio.createOscillator();engine.type='sawtooth'
   low=audio.createBiquadFilter();low.type='lowpass'
   gain=audio.createGain();gain.gain.value=0
   engine.connect(low).connect(gain).connect(audio.destination)
   engine.start()
   tyreSounds()
  }
  if(audio.state!=='running')audio.resume().catch(()=>{})
 }catch{sound=false;updateSpeaker()}
}
function beep(hz,duration=.1){
 if(!audio||!sound)return
 const now=audio.currentTime,o=audio.createOscillator(),g=audio.createGain()
 o.frequency.value=hz
 g.gain.setValueAtTime(.095,now)
 g.gain.exponentialRampToValueAtTime(.001,now+duration)
 o.connect(g).connect(audio.destination)
 o.start();o.stop(now+duration)
}
function crashSound(){
 if(!sound||!audio)return
 const t=audio.currentTime
 const buf=audio.createBuffer(1,Math.floor(.77*audio.sampleRate),audio.sampleRate)
 const data=buf.getChannelData(0)
 let low=0
 for(let i=0;i<data.length;i++){
  const s=i/audio.sampleRate,n=Math.random()*2-1
  low=.94*low+.06*n
  data[i]=(low*1.9+n*.22)*Math.exp(-8*s)+n*.07*Math.exp(-3*s)*Math.sin(123*s)
 }
 const src=audio.createBufferSource()
 src.buffer=buf;src.connect(audio.destination);src.start(t)
 const o=audio.createOscillator(),g=audio.createGain()
 o.frequency.setValueAtTime(146,t);o.frequency.exponentialRampToValueAtTime(38,t+.25)
 g.gain.setValueAtTime(.24,t);g.gain.exponentialRampToValueAtTime(.001,t+.48)
 o.connect(g).connect(audio.destination);o.start();o.stop(t+.5)
}
function motor(){
 if(!gain)return
 const volume=state==='run'&&sound&&!race.done?(race.throttle?.056:.024):0
 const v=race?.v||0,t=audio.currentTime
 const moving=volume?Math.min(1,Math.max(0,(v-4)/19)):0
 squeal.volume.setTargetAtTime(moving&&race.brake?.54*race.pressure*moving:0,t,.035)
 squeal.pitch.setTargetAtTime(950+v*12+43*Math.sin(t*37),t,.018)
 skid.volume.setTargetAtTime(moving?Math.max(race.slip*.39,race.scrape*.32)*moving:0,t,.055)
 skid.pitch.setTargetAtTime(420+(race?.scrape||0)*1100+v*8+50*Math.sin(t*21),t,.035)
 gain.gain.setTargetAtTime(volume,t,.045)
 engine.frequency.setTargetAtTime(41+v*1.4+Math.min(13,v%14)*3+Math.sin(t*24)*1.2,t,.065)
 low.frequency.setTargetAtTime(140+v*(race?.throttle?6:3),t,.08)
}
function updateSpeaker(){
 $('sound').querySelector('use').setAttribute('href',sound?'#speaker':'#silent')
 $('sound').setAttribute('aria-pressed',String(sound))
}
function select(dc=0,dm=0){
 course=mod(course+dc,4);model=mod(model+dm,2)
 if(dc||dm){
  if(linkedIndex>=0 || linkedModel!==null){
   const url=new URL(location.href)
   url.searchParams.set('track',tracks[course].id)
   url.searchParams.set('model',model)
   if(url.protocol.startsWith('http'))history.replaceState(null,'',url)
  }
  put('track',course);put('model',model);startAudio();beep(560,.069)
 }
 $('track').textContent=tracks[course].name
 $('machine').textContent=machines[model]
 $('route').querySelector('path').setAttribute('d',routes[course].path.filter((_,i)=>i%5===0).map((p,i)=>(i?'L':'M')+p.mx.toFixed(1)+' '+p.my.toFixed(1)).join('')+'Z')
 const paint=paintIndex()
 $('colors').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===paint)))
 const c=$('thumb').getContext('2d')
 c.clearRect(0,0,480,228)
 vehicleView({model,paint:paints[paint],yaw:126,roll:0,pitch:0,steer:0,s:0},240,180,108,c)
 $('record').innerHTML='<strong>レベル '+levelNow()+'</strong>'+(best()?'　BEST '+formatTime(best()):'')
}
function ui(){
 syncMusic()
 const home=state==='menu'||state==='settings'||state==='help'||state==='load'||state==='grid'
 $('home').hidden=!home
 $('screen').hidden=home
 $('share').hidden=$('padSetup').hidden=$('help').hidden=$('sound').hidden= !home
 $('full').hidden=!home || !document.fullscreenEnabled
 $('pause').hidden=state!=='run'||race.done
 $('intro').hidden=state!=='run'||count<=3
 $('touch').hidden=state!=='run'||race.done||!controls
 motor()
}
function dialog(html,buttons){
 const content=$('content')
 content.innerHTML=html
 buttons.forEach(([label,fn],i)=>{
  const b=document.createElement('button')
  b.className=i?'sub':'primary'
  b.textContent=label
  b.onclick=fn
  content.append(b)
 })
 if(!$('panel').open)$('panel').showModal()
 content.querySelector('button').focus()
}
function menu(){
 cancelAnimationFrame(frame)
 resetInput()
 $('panel').close()
 state='menu';ui();select()
}
function help(){
 state='help'
 dialog(`<div class="tag">HOW TO PLAY</div><h2>遊び方</h2>
 <p>初回はレベル4。通算2勝で1段階昇格。首位と2%以上の差か4位以下が2戦続くと1段階下がります。6%以上の差なら1戦で1段階、10%以上なら2段階下がります。レベルは1〜10で走行中は固定です。</p><p>5台で2周。<strong>↑ / W を長押しで加速</strong>します。<br>赤い「減速」表示を目安にカーブの手前でブレーキをかけましょう。</p>
 <ul><li>左右キー / A・D でハンドル操作</li><li>↓ / S でブレーキ</li><li>スマホは左手で左右、右手で「加速」を長押し。離すと減速し、「減速」でブレーキ。</li><li>初期設定のパッドは左スティックで操舵、RTで加速、LTで減速、STARTで一時停止。タイトルの🎮で変更できます。</li><li>右上のマップをタップ、または M で一時停止して全体図を拡大。</li><li>Esc / P で一時停止。ベストはコース・車種ごとにこのブラウザに保存します。</li></ul>
 <p>壁をこすったらハンドルを戻し、浅く切って離れましょう。接触すると両車が押し合います。接触後も操作できます。</p>
 <p><strong>MF10</strong> は最高速、<strong>T74</strong> は加速と旋回が得意。</p>`,[['閉じる',menu]])
}
// Two-lap leader times measured without player interference.
const reference=[
 [201,190,182,174,168,163,159,155,152,149],
 [193,185,178,171,166,162,159,156,153,151],
 [126,120,115,110,107,104,101,100,98,96],
 [144,137,131,125,121,117,115,112,110,108]
]
const progressKey=()=>'t10.'+course+'.'+model
function progress(){
 let previous
 try{
  const saved=JSON.parse(get(progressKey()))
  if(Number.isInteger(saved?.level)&&saved.level>=1&&saved.level<=10)return saved
  previous=JSON.parse(get('t3.'+course+'.'+model))
 }catch{}
 // Older runs may predate the acceleration changes. Never promote on migration.
 const time=Number(get('last.'+course+'.'+model)),times=reference[course]
 const matched=time>0?1+times.reduce((best,t,i)=>Math.abs(t-time)<Math.abs(times[best]-time)?i:best,0):4
 const old=Number.isInteger(previous?.level)?previous.level:4
 const level=Math.max(1,Math.min(old,matched,5))
 return {level,wins:0,slow:0}
}
const levelNow=()=>progress().level
function advanceLevel(current,rank,time,leader){
 let {level,wins,slow}=current
 if(rank===1){
  slow=0
  if(level<10 && ++wins>=2){level++;wins=0}
 }else{
  const gap=time/leader-1
  slow=gap>=.02 || rank>=4 ? slow+1 : 0
  if(gap>=.06 || slow>=2){
   level=Math.max(1,level-(gap>=.10?2:1))
   wins=slow=0
  }
 }
 return {level,wins,slow}
}

let speaker=Number(get('speaker'))||0
function begin(){launch(true)}
function launch(intro=false){
 intro=intro===true

 startAudio()
 if(!ready){
  state='load'
  $('start').querySelector('span').textContent='読み込み中…'
  return
 }
 $('panel').close()
 cancelAnimationFrame(frame)
 resetInput();resize()
 frames=0;frameSeconds=0
 race=new Race(course,model,0,levelNow())
 if(intro){
  const i=speaker%4
  $('face').src='../assets/driver'+i+'.webp'
  $('speakerName').textContent=drivers[i]
  $('difficulty').textContent='レベル '+race.level+'　／　'+tracks[course].name
  $('quote').textContent=['先にブレーキを踏むのは、どっちかな？','次の切り返し、ついてこられる？','出口で並びましょう。勝負はそこからよ。','最終コーナーまで、ミラーを見ててね！'][i]
  put('speaker',++speaker)
 }
 race.paint=paints[paintIndex()]
 music.currentTime=0
 state='run';count=intro?6.2:3;carry=0
 ui();beep(480);previous=performance.now()
 frame=requestAnimationFrame(loop)
}
function pause(){
 if(state!=='run'||race.done)return
 state='pause'
 cancelAnimationFrame(frame);resetInput();ui()
 dialog(`<div class="tag">PAUSE</div><h2>一時停止</h2><p>${tracks[course].name}　${machines[model]}<br>${race.rank} 位　 /　${formatTime(race.time)}</p>`,
 [['レースに戻る',resume],['はじめから',launch],['タイトルへ',menu],['音を'+(sound?'消す':'出す'),()=>{
  toggleSound();$('content').lastChild.textContent='音を'+(sound?'消す':'出す')
 }]])
}
function resume(){
 $('panel').close();state='run';startAudio();ui()
 previous=performance.now()
 frame=requestAnimationFrame(loop)
}
function lockResult(){
 for(const car of race.rivals)if(car.time)car.s+=(race.time-car.time)*car.v
 resetInput()
 ui()
 const last=best(),pb=!last||race.time<last
 if(pb)put(recordKey(),race.time)
 const leader=Math.min(race.time,...race.rivals.filter(r=>r.time>0).map(r=>r.time))
 const next=advanceLevel(progress(),race.rank,race.time,leader)
 put(progressKey(),JSON.stringify(next))
 put('last.'+course+'.'+model,race.time)
 race.result={last,pb,leader,next}
}
function finish(){
 const {last,pb,leader,next}=race.result
 state='result';ui()
 dialog(`${race.rank===1?'<div class="victory"><small>COAST SPRINT　 /　 1ST</small><h2>VICTORY</h2><canvas id="champion" width="480" height="228"></canvas></div>':''}<div class="tag">${pb?'NEW BEST!':'RACE RESULT'}</div>
 <div class="place">${race.rank}<span style="font-size:.46em"> 位 / 5</span></div>
 <div class="time">${formatTime(race.time)}</div>
 <p>${tracks[course].name}　${machines[model]}　2周</p>
 <p>${race.rank>1?"首位との差 ＋"+(race.time-leader).toFixed(2)+"秒　":""}レベル ${race.level}　→　次回 <strong>レベル ${next.level}</strong></p>
 <p>${next.level===10?"最高レベル":"次の昇格まで あと"+(2-next.wins)+"勝"}</p>
 <p>クラッシュ　${race.crashes} 回</p>
 <p>自己ベスト　<strong>${formatTime(pb?race.time:last)}</strong></p>
 <p>${race.rank===1?'優勝！ 次のコースにも挑戦しよう。':'優勝　'+race.rivals.filter(r=>r.time).sort((a,b)=>a.time-b.time)[0].name}</p>`,
 [['もう一度走る',begin],['次のコース',()=>{select(1);begin()}],['共有・QR',shareGame],['タイトルへ',menu]])
 if(race.rank===1)vehicleView({model,paint:race.paint,yaw:126,roll:0,pitch:0,steer:0,s:0},240,180,108,$('champion').getContext('2d'))
 $('panel').scrollTop=0
}
// Standard Gamepad mapping. Poll independently so pause and the grid work too.
const padInput={turn:0,gas:0,brake:0}
let lastButtons=0,padIndex=-1
const defaultPad=[7,6,0,9,14,15,80]
const buttonNames=['A / ×','B / ○','X / □','Y / △','LB / L1','RB / R1','LT / L2','RT / R2','Back / Share','Start / Options','L3','R3','十字 上','十字 下','十字 左','十字 右']
let config=defaultPad.slice()
try{
 const saved=JSON.parse(get('padConfig')||localStorage.getItem('coast-sprint.1.padConfig'))
 if(saved?.length===7 && saved.slice(0,6).every(i=>buttonNames[i]) && [40,50,60,70,80,90,100].includes(saved[6]))config=saved
}catch{}
$('padSetup').onclick=()=>{
 state='settings'
 const labels=['アクセル','ブレーキ',null,'一時停止','左','右','全開になる深さ']
 const rows=labels.map((name,i)=>{
  if(name===null)return "" // Preserve the unused slot in saved controller mappings.
  const options=i===6?[40,50,60,70,80,90,100]:buttonNames
  return '<label class="padRow">'+name+'<select>'+options.map((item,j)=>{
   const value=i===6?item:j
   return '<option value="'+value+'" '+(config[i]===value?'selected':'')+'>'+item+(i===6?'%':'')+'</option>'
  }).join('')+'</select></label>'
 }).join('')
 const fields=()=>Array.from($('content').querySelectorAll('select'))
 dialog('<h2>パッド設定</h2><p>走行中のボタンを選択。左スティックも使えます。</p>'+rows+
 '<p>数値を下げると浅い押し込みで全開になります。</p><progress id="padMeter" max="1" value="0"></progress> <strong id="gasText">未接続</strong><p id="padError"></p>',[
 ['保存して戻る',()=>{
  const values=fields().map(el=>Number(el.value))
  if(new Set(values.slice(0,5)).size!==5){$('padError').textContent='同じボタンが重複しています。';return}
  values.splice(2,0,config[2]);config=values;put('padConfig',JSON.stringify(config));menu()
 }],['初期値に戻す',()=>fields().forEach((el,i)=>el.value=defaultPad[i<2?i:i+1])],['キャンセル',menu]])
}
const pedal=(pad,index,depth)=>clamp(((pad.buttons[index]?.value||0)-.035)/(depth-.035),0,1)
function pollPad(){
 requestAnimationFrame(pollPad)
 let pads
 try{pads=navigator.getGamepads()}catch{return}
 const pad=pads[padIndex]||Array.from(pads).find(p=>p?.mapping==='standard')
 if(!pad||document.hidden){
  Object.assign(padInput,{turn:0,gas:0,brake:0})
  if(state==='settings'){$('gasText').textContent='未接続';$('padMeter').value=0}
  if(padIndex>=0&&state==='run')pause()
  padIndex=-1;lastButtons=0
  return
 }
 padIndex=pad.index
 const pressed=i=>pad.buttons[i]?.pressed
 const analog=v=>Math.sign(v)*clamp((Math.abs(v)-.12)/.88,0,1)
 padInput.turn=Number(!!pressed(config[5]))-Number(!!pressed(config[4]))||analog(pad.axes[0]||0)
 padInput.gas=pedal(pad,config[0],config[6]/100)
 padInput.brake=pedal(pad,config[1],1)
 let bits=0
 for(let i=0;i<16;i++)if(pressed(i))bits|=1<<i
 const edge=bits&~lastButtons
 lastButtons=bits
 if(state==='settings'){
  const fields=$('content').querySelectorAll('select')
  const value=pedal(pad,+fields[0].value,+fields[5].value/100)
  $('padMeter').value=value
  $('gasText').textContent=Math.round(value*100)+'%'
  return
 }
 if(!edge||!document.hasFocus())return
 if($('links').open){if(edge&2)$('links').close();return}
 const tap=i=>edge&(1<<i)
 if(state==='run'){if(tap(config[3]))pause();return}
 if(state==='menu'){
  if(tap(14)||tap(15))select(tap(14)?-1:1)
  if(tap(12)||tap(13))select(0,1)
  if(tap(4)||tap(5))$('colors').children[(paintIndex()+(tap(4)?3:1))%4].click()
  if(tap(0)||tap(9))begin()
 }else if($('panel').open){
  const buttons=Array.from($('content').querySelectorAll('button'))
  const i=Math.max(0,buttons.indexOf(document.activeElement))
  if(tap(12)||tap(13))buttons[(i+(tap(12)?-1:1)+buttons.length)%buttons.length].focus()
  if(state==='pause'&&config[3]>1&&config[3]<12&&tap(config[3]))resume()
  else if(tap(1))state==='pause'?resume():menu()
  else if(tap(9)&&state==='pause')resume()
  else if(tap(0)||tap(9))buttons[i].click()
 }
}
if(navigator.getGamepads)requestAnimationFrame(pollPad)
function loop(now){
 if(state!=='run')return
 const elapsed=Math.min(.1,Math.max(0,(now-previous)/1000))
 previous=now;carry+=elapsed
 // Sample the countdown once. Reduce pixel cost on slower devices without
 // changing the 120 Hz simulation or switching quality during a corner.
 if(count>1 && frames<42){
  frames++
  if(frames>6)frameSeconds+=elapsed
  if(frames===42 && frameSeconds>1 && renderScale===1){
   renderScale=.8
   resize()
  }
 }
 const dt=1/120
 while(carry>=dt){
  carry-=dt
  if(race.done){
   race.coast(dt)
   if(race.after>=5){drawRace(race,count);finish();return}
   continue
  }
  const prev=count
  count-=dt
  if(count>3)continue
  if(prev>3){$('intro').hidden=true;beep(480)}
  if(count>0){
   if(prev<=3&&Math.ceil(prev)!==Math.ceil(count))beep(480)
   continue
  }
  if(prev>0)beep(960,.32)
  const dir=Number(held('ArrowRight')||held('KeyD'))-Number(held('ArrowLeft')||held('KeyA'))
  const bump=race.bump,crashes=race.crashes
  const throttle=held('ArrowUp')||held('KeyW')
  race.step(dt,dir||padInput.turn,held('ArrowDown')||held('KeyS')||padInput.brake,throttle||padInput.gas)
  if(crashes!==race.crashes)crashSound()
  else if(!bump&&race.bump)beep(85,.16)
  if(race.done){beep(1040,.4);lockResult()}
 }
 drawRace(race,count);motor()
 frame=requestAnimationFrame(loop)
}
function toggleSound(){
 sound=!sound;put('sound',sound?'on':'off');updateSpeaker();startAudio();beep(680)
}
$('sound').onclick=toggleSound
function shareGame(){
 const track=tracks[course]
 const url='https://noriyuki-machida.github.io/coast-sprint/technical/?track='+track.id+'&model='+model
 $('selection').textContent=track.name+'　／　'+machines[model]
 $('qr').src='qr/'+track.id+'-'+model+'.png'
 $('gameUrl').href=$('gameUrl').textContent=url
 $('notice').textContent=''
 $('copyLink').onclick=async()=>{
  try{await navigator.clipboard.writeText(url);$('notice').textContent='リンクをコピーしました'}
  catch{window.prompt('このリンクをコピーしてください',url)}
 }
 $('sendLink').hidden=!navigator.share
 $('sendLink').onclick=async()=>{
  try{await navigator.share({title:'COAST SPRINT',url})}
  catch(e){if(e.name!=='AbortError')$('notice').textContent='リンクをコピーして共有してください'}
 }
 $('links').showModal()
}
$('closeLink').onclick=()=>$('links').close()
$('share').onclick=shareGame
$('help').onclick=help
$('start').onclick=begin
$('pause').onclick=pause
$('full').onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen()
  else await document.documentElement.requestFullscreen()
 }catch{$('full').hidden=true}
}
$('pickTrack').onclick=()=>select(1)
$('pickCar').onclick=()=>select(0,1)
document.querySelectorAll('[data-change]').forEach(b=>b.onclick=()=>select(+b.dataset.change))
document.querySelectorAll('[data-car]').forEach(b=>b.onclick=()=>select(0,+b.dataset.car))
$('panel').oncancel=e=>{e.preventDefault();state==='pause'?resume():menu()}
for(const b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{
  e.preventDefault()
  b.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,b.dataset.key)
  b.classList.add('down')
 }
 b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{
  pointers.delete(e.pointerId)
  if(!held(b.dataset.key))b.classList.remove('down')
 }
 b.oncontextmenu=e=>e.preventDefault()
}
addEventListener('keydown',e=>{
 if($('links').open||e.ctrlKey||e.altKey||e.metaKey)return
 if(state==='run'){
  if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Enter','Escape','KeyP'].includes(e.code))e.preventDefault()
  if((e.code==='Escape'||e.code==='KeyP')&&!e.repeat){pause();return}
  keys.add(e.code)
 }else if(!e.repeat&&state==='pause'&&e.code==='KeyP')resume()
 else if(state==='menu'&&!e.repeat){
  if(e.code==='Enter'&&(!e.target.closest('button')||!e.target.matches(':focus-visible'))){e.preventDefault();begin()}
  if(e.code==='ArrowLeft'||e.code==='ArrowRight')select(e.code==='ArrowLeft'?-1:1)
  if(e.code==='ArrowUp'||e.code==='ArrowDown')select(0,1)
 }
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
addEventListener('resize',()=>{
 resize();ui()
 if(!['menu','help','settings','load','grid'].includes(state))drawRace(race,count)
})
paints.forEach((rgb,i)=>{
 const b=document.createElement('button')
 b.style.setProperty('--paint','#'+rgb.toString(16).padStart(6,'0'))
 b.setAttribute('aria-label',paintNames[i])
 b.onclick=()=>{put('paint.'+model,i);select()}
 $('colors').append(b)
})
select();updateSpeaker();ui()
Promise.all(art).then(()=>{
 ready=true;select()
 if(state==='load'){$('start').querySelector('span').textContent='レーススタート';begin()}
}).catch(()=>{
 $('start').querySelector('span').textContent='画像を再読込'
 $('start').onclick=()=>location.reload()
})
function expandMap(){
 if(state!=='run'||race.done||count>3)return
 pause()
 const d=Math.floor(mod(race.s,race.length))
 dialog('<div class="tag">'+tracks[race.course].name+'　／　'+sectionAt(race)+'</div>'+
  '<p>'+d+' m ／ '+Math.round(race.length)+' m　・　'+race.lap+' 周目</p>'+
  '<canvas id="detail" width="700" height="700" style="width:min(100%,49dvh);display:block;margin:auto"></canvas>'+
  '<p><strong>▲ 自車</strong>　<span style="color:#ff8787">● CP</span>　<span style="color:#35e6ff">━ この先</span>　🏁 計測線</p>',[['レースに戻る',resume]])
 const c=$('detail').getContext('2d')
 c.scale(700/110,700/110)
 plotMap(c,race,true)
}
screenCanvas.addEventListener('click',e=>{
 const b=mapBox
 if(b&&e.clientX>=b.x&&e.clientX<=b.x+b.w&&e.clientY>=b.y&&e.clientY<=b.y+b.h)expandMap()
})
addEventListener('keydown',e=>{
 if(e.code!=='KeyM'||e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
 if(state==='pause'&&$('detail'))resume()
 else expandMap()
})
