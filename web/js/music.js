(() => {
  'use strict';
  const root=document.getElementById('musicView');if(!root)return;
  const $=id=>document.getElementById(id),tg=window.Telegram?.WebApp;
  const audio=$('musicAudio'),list=$('musicTrackList'),status=$('musicStatus');
  let items=[],currentId=null,currentDataUrl='',busy=false,shuffle=false,repeat=false;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const formatTime=n=>{n=Math.max(0,Math.floor(Number(n)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
  function say(message,kind='info'){if(status){status.textContent=message;status.dataset.kind=kind}}
  function call(input,done){
    if(!tg?.Serverless?.call){done(new Error('Open Shytphone inside Telegram to access Music.'));return}
    try{tg.Serverless.call('music',input,(error,response)=>{
      if(response===undefined){if(error instanceof Error||error?.message||error?.error){done(error instanceof Error?error:new Error(error.message||error.error));return}response=error;error=null}
      if(error){done(error instanceof Error?error:new Error(error.message||String(error)));return}
      let result=response?.result??response;
      for(let i=0;i<5&&result&&!result.items&&!result.item;i++){if(result.error||result.ok===false){done(new Error(result.error||result.message||'Music request failed'));return}const next=result.data??result.result??result.payload;if(next===undefined||next===result)break;result=next}
      if(result?.error){done(new Error(String(result.error)));return}done(null,result);
    })}catch(error){done(error)}
  }
  function setPlaying(playing){const b=$('musicPlay');if(b){b.textContent=playing?'Ⅱ':'▶';b.setAttribute('aria-label',playing?'Pause':'Play')}root.classList.toggle('is-playing',playing)}
  function render(){
    const q=String($('musicSearch')?.value||'').trim().toLowerCase();
    const visible=items.filter(x=>(x.title+' '+x.artist+' '+x.album).toLowerCase().includes(q));
    $('musicCount').textContent=items.length+' '+(items.length===1?'track':'tracks');
    $('musicEmpty').classList.toggle('hidden',items.length>0);
    list.innerHTML=visible.map(x=>'<article class="music-track '+(x.id===currentId?'active':'')+'" data-track="'+x.id+'"><button type="button" class="music-track-main" data-music-play="'+x.id+'"><span class="music-track-art">♫</span><span class="music-track-copy"><strong>'+esc(x.title)+'</strong><small>'+esc(x.artist||'Unknown artist')+'</small></span><time>'+formatTime(x.duration)+'</time></button><button type="button" class="music-track-more" data-music-delete="'+x.id+'" aria-label="Remove '+esc(x.title)+'">⋮</button></article>').join('');
    if(!visible.length&&items.length)list.innerHTML='<p class="music-no-results">No tracks match your search.</p>';
    list.querySelectorAll('[data-music-play]').forEach(b=>b.addEventListener('click',()=>playTrack(Number(b.dataset.musicPlay))));
    list.querySelectorAll('[data-music-delete]').forEach(b=>b.addEventListener('click',()=>removeTrack(Number(b.dataset.musicDelete))));
    $('musicShuffle').classList.toggle('active',shuffle);$('musicRepeat').classList.toggle('active',repeat);
  }
  function setNow(item){$('musicNowTitle').textContent=item?.title||'Nothing playing';$('musicNowArtist').textContent=item?.artist||'Choose a track from your library';$('musicPlayerArt').classList.toggle('has-track',!!item);$('musicPlayerArt').querySelector('span').textContent='♫';render()}
  function loadLibrary(){
    if(busy)return;busy=true;say('Syncing your music library…');
    call({action:'list'},(error,result)=>{busy=false;if(error){say(error.message,'error');return}items=Array.isArray(result?.items)?result.items:[];render();say(items.length?'Your private library is synced.':'No tracks yet. Send /music to the bot DM to add songs.');});
  }
  function playTrack(id,autoplay=true){
    const item=items.find(x=>Number(x.id)===Number(id));if(!item)return;
    say('Loading '+item.title+'…');
    call({action:'get',id:item.id},(error,result)=>{
      if(error){say(error.message,'error');return}
      const full=result?.item;if(!full?.dataUrl?.startsWith('data:audio/')){say('The track returned an unsupported audio format.','error');return}
      currentId=item.id;currentDataUrl=full.dataUrl;audio.src=currentDataUrl;audio.load();setNow(item);
      const onReady=()=>{audio.removeEventListener('loadedmetadata',onReady);if(autoplay)audio.play().then(()=>setPlaying(true)).catch(()=>{setPlaying(false);say('Tap Play to start this track.','info')})};
      audio.addEventListener('loadedmetadata',onReady);say('Ready · '+item.title);
    });
  }
  function nextTrack(direction=1){
    if(!items.length)return;
    let index=items.findIndex(x=>Number(x.id)===Number(currentId));
    if(shuffle&&items.length>1){let next=index;while(next===index)next=Math.floor(Math.random()*items.length);index=next}
    else index=(index<0?0:(index+direction+items.length)%items.length);
    playTrack(items[index].id,true);
  }
  function removeTrack(id){
    const item=items.find(x=>x.id===id);if(!item||!confirm('Remove "'+item.title+'" from your Music library?'))return;
    call({action:'delete',id},(error)=>{if(error){say(error.message,'error');return}if(currentId===id){audio.pause();audio.removeAttribute('src');currentId=null;currentDataUrl='';setPlaying(false);setNow(null)}items=items.filter(x=>x.id!==id);render();say('Track removed from your library.')});
  }
  $('musicSync')?.addEventListener('click',loadLibrary);
  $('musicSearch')?.addEventListener('input',render);
  $('musicPlay')?.addEventListener('click',()=>{if(!currentId){if(items[0])playTrack(items[0].id,true);return}if(audio.paused)audio.play().then(()=>setPlaying(true)).catch(()=>say('Could not play this track.','error'));else audio.pause()});
  $('musicPrevious')?.addEventListener('click',()=>{if(audio.currentTime>3){audio.currentTime=0;return}nextTrack(-1)});
  $('musicNext')?.addEventListener('click',()=>nextTrack(1));
  $('musicShuffle')?.addEventListener('click',()=>{shuffle=!shuffle;render()});
  $('musicRepeat')?.addEventListener('click',()=>{repeat=!repeat;render()});
  $('musicVolume')?.addEventListener('input',e=>audio.volume=Number(e.target.value)/100);
  $('musicSeek')?.addEventListener('input',e=>{if(Number.isFinite(audio.duration)&&audio.duration>0)audio.currentTime=audio.duration*Number(e.target.value)/1000});
  audio.volume=.85;
  audio.addEventListener('play',()=>setPlaying(true));audio.addEventListener('pause',()=>setPlaying(false));
  audio.addEventListener('timeupdate',()=>{const d=audio.duration||0;$('musicElapsed').textContent=formatTime(audio.currentTime);$('musicDuration').textContent=formatTime(d);$('musicSeek').value=d?Math.round(audio.currentTime/d*1000):0});
  audio.addEventListener('ended',()=>{if(repeat&&currentId){audio.currentTime=0;audio.play();return}nextTrack(1)});
  audio.addEventListener('error',()=>say('This track could not be decoded by your browser. Try an MP3 or M4A file.','error'));
  window.ShytphoneMusic={open:loadLibrary,refresh:loadLibrary,close:()=>audio.pause()};
})();