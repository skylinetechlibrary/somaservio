import { test } from "node:test";
import assert from "node:assert/strict";
import { autoplayWithSoundFallback, preferredVideoMuted, videoSoundKey } from "./video-playback";

test("sound preferences remain account-scoped; sound is default and explicit mute is preserved", () => {
  assert.notEqual(videoSoundKey("alice"),videoSoundKey("bob"));
  assert.equal(preferredVideoMuted(null),false);
  assert.equal(preferredVideoMuted("sound"),false);
  assert.equal(preferredVideoMuted("muted"),true);
});

test("blocked sound plays muted then restores sound on the first interaction without changing preference", async () => {
  const target=new EventTarget();
  let calls=0; const states:boolean[]=[];
  const media={muted:false,play:async()=>{ if(++calls===1) throw Object.assign(new Error("blocked"),{name:"NotAllowedError"}); },pause:()=>{}};
  const stop=autoplayWithSoundFallback(media,false,m=>states.push(m),()=>{},()=>{},target);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(media.muted,true); assert.equal(calls,2);
  target.dispatchEvent(new Event("pointerdown"));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(media.muted,false); assert.equal(calls,3);
  target.dispatchEvent(new Event("keydown"));
  assert.equal(calls,3); assert.deepEqual(states,[false,true,false]); stop();
});

test("moving away cancels restoration and deliberate mute is never forced off", async () => {
  const target=new EventTarget(); let calls=0;
  const media={muted:false,play:async()=>{ calls++; throw Object.assign(new Error("blocked"),{name:"NotAllowedError"}); },pause:()=>{}};
  const stop=autoplayWithSoundFallback(media,false,()=>{},()=>{},()=>{},target);
  await new Promise(resolve=>setImmediate(resolve)); stop();
  target.dispatchEvent(new Event("pointerdown")); assert.equal(calls,2);
  const muted={muted:true,play:async()=>{},pause:()=>{}};
  const stopMuted=autoplayWithSoundFallback(muted,true,()=>{},()=>{},()=>{},target);
  target.dispatchEvent(new Event("pointerdown")); assert.equal(muted.muted,true); stopMuted();
});