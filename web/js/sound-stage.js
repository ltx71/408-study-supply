// A small, periodic score. Render each pitch once and overlap its tail into
// the beginning of the loop. Both the built-in music and files share one clock.
const scores={
 "amb-night":[220,261.63,329.63,392,329.63,261.63],
 "amb-paper":[174.61,220,261.63,349.23,329.63,220],
 "amb-lofi":[196,233.08,293.66,349.23,293.66,233.08],
 "amb-spring":[293.66,329.63,392,440,587.33,493.88,440,392],
 "amb-tide":[164.81,246.94,329.63,369.99,493.88,369.99,246.94,220]
};
export function ambientClip(id){
 const notes=scores[id]||scores["amb-night"],rate=22050;
 const bells=id==="amb-spring",beat=Math.round(rate*(bells?.66:id==="amb-tide"?1.38:1.06));
 const size=notes.length*4*beat,buffer=new Float32Array(size);
 function note(f,at,volume,attack,decay,second){
   const step=Math.PI*2*f/rate,len=Math.floor(rate*decay*5);
   for(let i=0;i<len;i++){
     const t=i/rate,a=step*i;
     const env=Math.min(1,t/attack)*Math.exp(-t/decay)*Math.min(1,(len-i)/480);
     buffer[(at+i)%size]+=volume*env*(Math.sin(a)+second*Math.sin(a*2.003)+.06*Math.sin(a*3));
   }
 }
 for(let j=0;j<notes.length*4;j++){
   const at=j*beat,f=notes[j%notes.length];
   note(f,at,.24,bells?.014:.095,bells?.56:.81,bells?.31:.1);
   if(j%2===0)note(f/2,at,.135,.12,1.14,.12);
   if(j%4===3)note(f*2,at+Math.round(beat/2),.088,.012,.39,.2);
   if(id==="amb-lofi")note(55,at,.19,.006,.09,.24);
 }
 const wave=new ArrayBuffer(44+2*size),v=new DataView(wave);
 const put=(i,x)=>v.setUint32(i,x,true);
 put(0,0x46464952);put(4,36+2*size);put(8,0x45564157);put(12,0x20746d66);
 put(16,16);put(20,0x00010001);put(24,rate);put(28,rate*2);put(32,0x00100002);
 put(36,0x61746164);put(40,2*size);
 for(let i=0;i<size;i++)v.setInt16(44+i*2,Math.round(32767*Math.tanh(buffer[i])),true);
 return new Blob([wave],{type:"audio/wav"});
}

export const spaces={plain:"原声",orbit:"3D 环绕",hall:"回声厅",warm:"暖调夜读"};
export const loops={list:"列表循环",one:"单曲循环",shuffle:"随机播放",once:"播完停止"};
export function nextIndex(index,count,order,delta=1,ended=false){
 if(!count||ended&&order==="once")return -1;
 if(ended&&order==="one")return index;
 if(order==="shuffle"&&count>1)return (index+1+Math.floor(Math.random()*(count-1)))%count;
 return (index+delta+count)%count;
}

export class SoundStage{
 constructor(audio){
   this.audio=audio;this.angle=0;this.mode="plain";this.rate=14;this.direction=1;
   this.running=false;this.handle=0;
 }
 open(){
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio||this.unavailable)return false;
   if(!this.ctx)try{
     const c=this.ctx=new Audio();
     this.output=c.createGain();this.output.connect(c.destination);
     this.input=c.createGain();
     this.pan=c.createPanner();
     this.pan.panningModel="HRTF";this.pan.distanceModel="inverse";this.pan.rolloffFactor=0;
     this.pan.refDistance=1;this.pan.maxDistance=8;
     this.warm=c.createBiquadFilter();
     this.warm.type="lowpass";this.warm.frequency.value=1250;this.warm.Q.value=.38;
     this.echo=c.createDelay(.5);this.echo.delayTime.value=.184;
     this.response=c.createGain();this.response.gain.value=.26;
     this.echo.connect(this.response).connect(this.echo);
     this.gains={};
     for(const [name,node] of Object.entries({plain:this.input,orbit:this.pan,warm:this.warm,hall:this.echo})){
       const g=this.gains[name]=c.createGain();g.gain.value=0;
       node.connect(g).connect(this.output);
     }
     this.input.connect(this.pan);this.input.connect(this.warm);this.input.connect(this.echo);
     this.source=c.createMediaElementSource(this.audio);
     this.source.connect(this.input);this.audio.volume=1;
     this.move();this.setMode(this.mode);
   }catch{
     this.ctx?.close().catch(()=>{});this.ctx=null;this.unavailable=true;return false;
   }
   if(this.ctx.state==="suspended"||this.ctx.state==="interrupted")this.ctx.resume().catch(()=>{});
   return true;
 }
 volume(value){
   if(this.ctx)this.output.gain.setTargetAtTime(value,this.ctx.currentTime,.02);
   else this.audio.volume=value;
 }
 setMode(mode){
   this.mode=mode;
   if(!this.ctx)return;
   for(const [key,node] of Object.entries(this.gains)){
     const level=mode==="hall"?(key==="plain"?.76:key==="hall"?.33:0):Number(mode===key);
     node.gain.setTargetAtTime(level,this.ctx.currentTime,.027);
   }
   this.spin(this.running);
 }
 move(){
   const x=1.25*Math.sin(this.angle),z=-1.25*Math.cos(this.angle);
   if(this.pan.positionX){
     this.pan.positionX.setTargetAtTime(x,this.ctx.currentTime,.035);
     this.pan.positionZ.setTargetAtTime(z,this.ctx.currentTime,.035);
   }else this.pan.setPosition(x,0,z);
 }
 spin(on){
   this.running=on;clearInterval(this.handle);this.handle=0;
   if(!on||this.mode!=="orbit"||!this.ctx)return;
   let last=this.ctx.currentTime;
   this.handle=setInterval(()=>{
     const t=this.ctx.currentTime;
     this.angle=(this.angle+(t-last)*this.direction*2*Math.PI/this.rate)%(2*Math.PI);
     last=t;this.move();
   },40);
 }
}
