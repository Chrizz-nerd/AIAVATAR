const fs=require("node:fs")
const assert=require("node:assert/strict")
const {transformSync}=require("esbuild")
function load(path,imports={}){
  const module={}
  const {code}=transformSync(fs.readFileSync(path,"utf8"),{loader:"ts",format:"cjs"})
  new Function("module","require",code)(module,k=>imports[k])
  return module.exports
}
const {streamingAudioPlayer: player}=load("src/lib/StreamingAudioPlayer.ts")
const {LessonSequence}=load("src/lib/LessonSequence.ts")
const noop=()=>{}
const flush=()=>new Promise(setImmediate)
const starts=[],requests=[],decoded=[],changes=[]
let context
global.window=global
global.AudioContext=class {
  constructor(){context=this}
  currentTime=0
  state="running"
  suspend(){this.state="suspended"}
  resume(){this.state="running"}
  decodeAudioData(bytes){const data=Buffer.from(bytes).toString();decoded.push(data);return {data,duration:3}}
  createBufferSource(){return {start(time,offset){this.offset=offset;starts.push(this)},connect:noop,disconnect:noop,stop:noop}}
}
global.fetch=async (_,options)=>{
  const {voiceName,text}=JSON.parse(options.body)
  const id=voiceName+" "+text
  requests.push(id)
  return {ok:true,json:async()=>({chunks:[{audio:btoa(id),marks:[{start:0,text:"First."},{start:1,text:"Second."}]}]})}
}
const hook=load("src/hooks/useVoice.ts",{
  react:{useEffect:noop,useState:x=>[x,value=>changes.push(value)],useRef:current=>({current})},
  "../lib/StreamingAudioPlayer":{streamingAudioPlayer:player}
}).default()
async function run(){
  let ends=0
  const say=(id,next)=>hook.speakServerTTS("First. Second.",{id:id},()=>ends++,next)
  await say("Sophia","Next.")
  await flush()
  assert.equal(starts.length,1)
  assert.ok(decoded.includes("Sophia Next."))
  context.currentTime=.7
  hook.pauseSpeech()
  assert.equal(context.state,"suspended")
  assert.equal(ends,0)
  hook.resumeSpeech()
  assert.equal(context.currentTime,.7)
  assert.equal(starts.length,1)
  context.currentTime=1.2
  await new Promise(r=>setTimeout(r,90))
  assert.ok(changes.includes("Second."))
  starts[0].onended()
  assert.equal(ends,1)
  await say("Charles")
  await flush()
  assert.equal(starts[1].buffer.data,"Charles First. Second.")
  hook.stopSpeech()
  assert.equal(starts[1].onended,null)
  const pending=say("Sophia")
  hook.pauseSpeech()
  await pending
  await flush()
  assert.equal(starts.length,2)
  hook.resumeSpeech()
  await flush()
  assert.equal(starts.length,3)
  assert.equal(requests.filter(x=>x==="Sophia First. Second.").length,1)
  hook.stopSpeech()
  await say("Charles")
  hook.stopSpeech()
  await flush()
  assert.equal(starts.length,3)
  await say("Sophia")
  await flush()
  context.currentTime += 1.25
  const point = hook.bookmark()
  assert.ok(Math.abs(point.offset-1.25)<1e-8)
  hook.stopSpeech()
  await hook.speakServerTTS("Short answer.",{id:"Sophia"},noop)
  await flush()
  starts.at(-1).onended()
  await hook.speakServerTTS("First. Second.",{id:"Sophia"},noop,undefined,point)
  await flush()
  assert.equal(starts.at(-1).offset,point.offset)
  hook.stopSpeech()
  const seq=new LessonSequence()
  assert.equal(seq.hasNarration(),false)
  assert.deepEqual(seq.missingNotes(["Derive the quadratic formula"]),[0])
  seq.addExample("")
  seq.narrate(" ","",0)
  assert.equal(seq.hasNarration(),false)
  seq.addExample("let x = 1;")
  assert.equal(seq.hasNarration(),false)
  seq.narrate("Concept.","Example.",0)
  assert.equal(seq.hasNarration(),true)
  seq.addExample("let y = x;")
  assert.deepEqual(seq.missingNotes(["One","Two"]),[1])
  seq.narrate("Continuation.","",1)
  assert.deepEqual(seq.missingNotes(["One","Two"]),[])
  assert.deepEqual(seq.paragraphs,["Concept. Example.","Continuation."])
  assert.equal(seq.cues[1].first,1)
  global.document={}
  const pendingClip=player.play(btoa("early"),"early",{onSentence:noop,onEnd:noop})
  await flush()
  const detach=player.attachLipSync({processAudioFile(_,callbacks){
    callbacks.onStart({frameDuration:.05})
    callbacks.onBatch({startFrame:0,frameCount:2,vectorSize:6,frames:Float32Array.from([0,0,0,0,0,1,1,0,0,0,0,1])})
    return {done:Promise.resolve(),cancel:noop}
  }})
  await pendingClip
  const start=context.currentTime
  context.currentTime+=.1
  context.getOutputTimestamp=()=>({contextTime:start+.025,performanceTime:performance.now()})
  assert.ok(Math.abs(player.speechFrame()[0]-.5)<.03)
  assert.ok(Math.abs(player.position()-.025)<.002)
  player.pause()
  assert.equal(player.speechFrame()[0],0)
  player.resume()
  assert.ok(player.speechFrame()[0]>.49)
  player.stop()
  detach()
  console.log("Playback, timed captions, prefetch, voice isolation, cancellation and lesson checks passed")
}
run().catch(error=>{console.error(error);process.exitCode=1}).finally(()=>player.stop())

