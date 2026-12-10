(() => {
  const root=document.getElementById('puterChatView');
  if(!root)return;
  const $=id=>document.getElementById(id);
  const STORE_KEY='shytphone-puter-chat-v1';
  const DEFAULT_MODEL='gpt-6-luna';
  let threads=[],activeId=null,busy=false,abortController=null,ready=false,toastTimer=0;
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  const active=()=>threads.find(t=>t.id===activeId)||null;
  const puter=()=>window.puter;
  function toast(message){const el=$('pcToast');if(!el)return;el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2300)}
  function signedIn(){try{return !!puter()?.auth?.isSignedIn?.()}catch(_){return false}}
  function setAuthUI(ok,user){$('pcAuthRow').classList.toggle('hidden',ok);$('pcAccountLabel').textContent=ok?(user?.username||user?.email||'Connected to Puter'):'AI workspace';$('pcStorageStatus').textContent=ok?'Chats sync to your Puter account':'Connect a Puter account to sync chats'}
  function addMessage(role,content){
    const wrap=document.createElement('article');wrap.className='pc-message '+role;
    const meta=document.createElement('div');meta.className='pc-message-meta';meta.textContent=role==='user'?'You':'Puter AI';
    const body=document.createElement('div');body.className='pc-message-body';body.textContent=String(content??'');
    wrap.append(meta,body);
    if(role==='assistant'){const actions=document.createElement('div');actions.className='pc-message-actions';const copy=document.createElement('button');copy.type='button';copy.textContent='Copy';copy.addEventListener('click',()=>navigator.clipboard?.writeText(body.textContent).then(()=>toast('Copied')).catch(()=>toast('Copy unavailable')));actions.append(copy);wrap.append(actions)}
    $('pcMessages').append(wrap);$('pcMessages').scrollTop=$('pcMessages').scrollHeight;return body
  }
  function render(){
    const thread=active();$('pcMessages').replaceChildren();$('pcWelcome').classList.toggle('hidden',!!thread?.messages?.length);
    if(thread?.messages)thread.messages.forEach(m=>addMessage(m.role,m.content));
    $('pcHistory').replaceChildren();
    [...threads].sort((a,b)=>b.updatedAt-a.updatedAt).forEach(t=>{const b=document.createElement('button');b.type='button';b.className='pc-history-item'+(t.id===activeId?' active':'');b.textContent=t.title||'New chat';b.title=b.textContent;b.addEventListener('click',()=>{activeId=t.id;$('pcSidebar').classList.remove('open');render()});$('pcHistory').append(b)});
    if(thread?.model&&[...$('pcModel').options].some(o=>o.value===thread.model))$('pcModel').value=thread.model
  }
  async function persist(){if(!signedIn())return;try{await puter().kv.set(STORE_KEY,JSON.stringify(threads));$('pcStorageStatus').textContent='Saved to your Puter account'}catch(_){$('pcStorageStatus').textContent='Cloud save failed';toast('Could not sync chat history')}}
  async function load(){
    if(!signedIn()){threads=[];activeId=null;render();return}
    try{let raw=await puter().kv.get(STORE_KEY);let parsed=typeof raw==='string'?JSON.parse(raw):raw;if(parsed&&typeof parsed==='object'&&typeof parsed.value==='string')parsed=JSON.parse(parsed.value);threads=Array.isArray(parsed)?parsed.filter(t=>t&&typeof t.id==='string'&&Array.isArray(t.messages)):[];activeId=threads[0]?.id||null}catch(_){threads=[];activeId=null}
    render()
  }
  function newChat(){const t={id:uid(),title:'New chat',model:$('pcModel').value||DEFAULT_MODEL,messages:[],updatedAt:Date.now()};threads.unshift(t);activeId=t.id;render();$('pcInput').focus();persist()}
  function chunkText(part){if(part?.type==='text')return part.text||'';if(typeof part?.text==='string')return part.text;if(typeof part?.delta?.text==='string')return part.delta.text;return ''}
  async function send(text){
    const prompt=String(text||'').trim();if(!prompt||busy)return;
    if(!signedIn()){toast('Connect your Puter account first');return}
    if(!active())newChat();
    const thread=active(),model=$('pcModel').value||DEFAULT_MODEL;thread.model=model;thread.messages.push({role:'user',content:prompt});
    if(thread.messages.filter(m=>m.role==='user').length===1)thread.title=prompt.slice(0,48)+(prompt.length>48?'…':'');
    thread.updatedAt=Date.now();$('pcWelcome').classList.add('hidden');render();
    busy=true;$('pcSend').textContent='■';$('pcInput').disabled=true;
    const assistantBody=addMessage('assistant','');let answer='';abortController=new AbortController();
    try{
      const history=thread.messages.map(m=>({role:m.role,content:m.content}));
      const stream=await puter().ai.chat(history,{model,stream:true,signal:abortController.signal});
      for await(const part of stream){if(part?.type==='error')throw new Error(part.message||'The model returned an error');const chunk=chunkText(part);if(chunk){answer+=chunk;assistantBody.textContent=answer;$('pcMessages').scrollTop=$('pcMessages').scrollHeight}}
      if(!answer)answer='The model returned an empty response. Try again.';
      thread.messages.push({role:'assistant',content:answer});thread.updatedAt=Date.now()
    }catch(e){
      const message=e?.name==='AbortError'?'Generation stopped.':(e?.message||'Something went wrong. Please try again.');
      assistantBody.textContent=answer?answer+'\n\n[Generation interrupted: '+message+']':message;
      if(answer)thread.messages.push({role:'assistant',content:answer});thread.updatedAt=Date.now()
    }finally{
      busy=false;abortController=null;$('pcSend').textContent='↑';$('pcInput').disabled=false;$('pcInput').focus();render();await persist()
    }
  }
  async function connect(){
    if(!puter()){toast('Puter.js did not load. Check your connection.');return}
    try{if(!signedIn())await puter().auth.signIn();const user=await puter().auth.getUser().catch(()=>null);setAuthUI(signedIn(),user);await load();if(signedIn())toast('Puter connected')}catch(e){toast(e?.message||'Puter sign-in was cancelled')}
  }
  async function loadModels(){
    try{const result=await puter()?.ai?.listModels?.();const models=Array.isArray(result)?result:(result?.models||result?.items||[]);const select=$('pcModel'),current=select.value||DEFAULT_MODEL,seen=new Set(),options=[];
      for(const m of models){const id=m?.puterId||m?.id||m?.model;if(!id||seen.has(id))continue;seen.add(id);options.push({id,name:m.name||m.displayName||id})}
      if(options.length){options.sort((a,b)=>a.name.localeCompare(b.name));select.replaceChildren(...options.map(m=>{const o=document.createElement('option');o.value=m.id;o.textContent=m.name;return o}));if(seen.has(current))select.value=current;else if(seen.has(DEFAULT_MODEL))select.value=DEFAULT_MODEL}
    }catch(_){/* Keep the documented default if model discovery is unavailable. */}
  }
  $('pcForm').addEventListener('submit',e=>{e.preventDefault();if(busy){abortController?.abort();return}const value=$('pcInput').value;$('pcInput').value='';$('pcInput').style.height='auto';send(value)});
  $('pcInput').addEventListener('input',e=>{e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,140)+'px'});
  $('pcNewChat').addEventListener('click',newChat);$('pcSidebarNew').addEventListener('click',()=>{newChat();$('pcSidebar').classList.remove('open')});
  $('pcHistoryToggle').addEventListener('click',()=>$('pcSidebar').classList.toggle('open'));$('pcSignIn').addEventListener('click',connect);
  $('pcModel').addEventListener('change',()=>{const t=active();if(t){t.model=$('pcModel').value;t.updatedAt=Date.now();persist()}});
  root.querySelectorAll('[data-prompt]').forEach(b=>b.addEventListener('click',()=>{$('pcInput').value=b.dataset.prompt;$('pcInput').focus()}));
  async function open(){
    if(!puter()){setAuthUI(false);$('pcAuthMessage').textContent='Puter.js could not load. Reload when you have a connection.';return}
    if(!ready){ready=true;const ok=signedIn(),user=ok?await puter().auth.getUser().catch(()=>null):null;setAuthUI(ok,user);if(ok)await load();else render();await loadModels()}
  }
  window.PuterChatApp={open,close(){},newChat}
})();