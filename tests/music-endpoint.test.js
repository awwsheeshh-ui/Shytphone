import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source=readFileSync('tgcloud/endpoints/music.js','utf8')
  .replace(/^import .*;\n/gm,'')
  .replace('export default async function','async function endpoint')+'\n;endpoint';
const musicItems={id:'id',userId:'userId',channelId:'channelId',fileId:'fileId',messageId:'messageId'};
class EndpointError extends Error {}
function make({row=null,rows=[]}={}){
  const calls=[];
  const api={
    async getFileContent(id){assert.equal(id,'audio-file');return Uint8Array.from([1,2,3,4,5,6]);},
    async deleteMessage(args){calls.push(args);return true;}
  };
  const db={
    select(){return {from(){return {where(condition){calls.push(condition);return {
      orderBy(){return this},limit(){return this},async all(){return rows},
      async get(){const owner=condition.find(x=>x.column==='userId');return row&&owner?.value===row.userId?row:null}
    }}}}}},
    delete(){return {where(){return {async run(){}}}}}
  };
  const endpoint=runInNewContext(source,{api,db,EndpointError,musicItems,
    and:(...x)=>x,eq:(column,value)=>({column,value}),Uint8Array,
    STORAGE_CHANNEL_ID:-1006010068271,MUSIC_MAX_FILE_BYTES:12*1024*1024,console});
  return {endpoint,calls};
}
const ctx=id=>({initData:{user:{id}}});

test('Music endpoint requires a verified Telegram identity',async()=>{
  const {endpoint}=make();await assert.rejects(endpoint({action:'list'},{}),/Open Shytphone from Telegram/);
});
test('Music list returns only metadata for the verified owner',async()=>{
  const rows=[{id:5,userId:22,channelId:-1006010068271,title:'Track',artist:'Artist',mimeType:'audio/mpeg',duration:120,size:6,createdAt:1}];
  const {endpoint}=make({rows});const result=await endpoint({action:'list'},ctx(22));
  assert.equal(result.items[0].title,'Track');assert.equal(result.items[0].artist,'Artist');assert.equal('dataUrl' in result.items[0],false);
});
test('Music get scopes track lookup to owner and returns playable audio data',async()=>{
  const row={id:5,userId:22,channelId:-1006010068271,fileId:'audio-file',title:'Track',artist:'Artist',mimeType:'audio/mpeg',duration:120};
  const {endpoint}=make({row});
  const denied=await endpoint({action:'get',id:5},ctx(33));assert.equal(denied.item,undefined);
  const allowed=await endpoint({action:'get',id:5},ctx(22));
  assert.equal(allowed.item.dataUrl,'data:audio/mpeg; base64,AQIDBAUG'.replace('; base64',';base64'));
});
