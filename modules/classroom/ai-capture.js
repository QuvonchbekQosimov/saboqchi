const rate=16000;

class ClassroomCapture extends AudioWorkletProcessor {
  constructor({processorOptions}={}) {
    super();
    this.monitor=processorOptions?.monitor===true;
    this.pcm=new Int16Array(16*rate);
    this.preRoll=new Float32Array(Math.ceil(sampleRate*.14));
    this.noise=0.000005;
    this.playback=false;
    this.lead=0;
    this.leadEnd=0;
    this.candidate=0;
    this.resetTurn();
    this.port.onmessage=({data})=>{
      if(data?.kind==='playback')this.playback=Boolean(data.active);
      if(data?.kind==='reset'){this.resetTurn();this.lead=0;this.candidate=0;}
    };
  }

  resetTurn(){
    this.frames=0;this.quiet=0;this.voiced=0;this.take=0;this.phase=0;this.index=0;
  }

  write(sample){
    this.phase+=rate;
    if(this.phase<sampleRate)return;
    this.phase-=sampleRate;
    if(this.index<this.pcm.length)this.pcm[this.index++]=Math.max(-32768,Math.min(32767,sample*32768));
  }

  start(){
    this.port.postMessage({kind:'start'});
    this.frames=this.candidate;
    this.voiced=this.candidate;
    this.candidate=0;
    if(!this.monitor){
      const head=(this.leadEnd-this.lead+this.preRoll.length)%this.preRoll.length;
      for(let i=0;i<this.lead;i++)this.write(this.preRoll[(head+i)%this.preRoll.length]);
    }
    this.lead=0;
  }

  process(inputs){
    const input=inputs[0]?.[0];
    if(!input?.length)return true;
    let energy=0;
    for(const sample of input)energy+=sample*sample;
    energy/=input.length;
    const floor=this.playback ? 0.00028 : 0.00006;
    const speech=energy>Math.max(floor,this.noise*6);
    if(!this.frames){
      if(!speech && !this.playback)this.noise=this.noise*.98+Math.min(energy,floor)*.02;
      this.candidate=speech?this.candidate+input.length:Math.max(0,this.candidate-2*input.length);
      if(!this.monitor){
        for(const sample of input){
          this.preRoll[this.leadEnd]=sample;
          this.leadEnd=(this.leadEnd+1)%this.preRoll.length;
        }
        this.lead=Math.min(this.lead+input.length,this.preRoll.length);
      }
      if(this.candidate>=sampleRate*(this.playback ? .14 : .075))this.start();
      return true;
    }

    this.frames+=input.length;
    this.quiet=speech?0:this.quiet+input.length;
    if(speech){
      this.voiced+=input.length;
      if(this.voiced>=this.take){
        this.port.postMessage({kind:'speaking'});
        this.take=this.voiced+sampleRate/3;
      }
    }
    if(!this.monitor)for(const sample of input)this.write(sample);
    const continued=this.quiet<sampleRate*.62;
    if(continued && this.frames<sampleRate*15.8)return true;
    if(!this.monitor && this.voiced>=sampleRate*.15){
      const trim=Math.max(0,Math.floor(this.quiet/sampleRate*rate)-1920);
      const data=this.pcm.slice(0,Math.max(0,this.index-trim)).buffer;
      this.port.postMessage({kind:'utterance',data,continued,silenceMs:Math.round(this.quiet/sampleRate*1000)},[data]);
    }else if(!this.monitor)this.port.postMessage({kind:'discard'});
    this.resetTurn();
    return true;
  }
}
registerProcessor('classroom-capture', ClassroomCapture);
