# English clips v4: measured, level-normalised sound cuts
import asyncio, os, subprocess, wave, audioop, math
import edge_tts

VOICE="en-US-AriaNeural"; RATE="-10%"
W="en_words"; OUT="en"; OUT2="en2"
NAMES={'q':'Kyoo.'}
WORDS={'a':('apple',None),'b':('ball',None),'c':('cat','city'),'d':('dog',None),'e':('egg','see'),
 'f':('fish',None),'g':('goat','giraffe'),'h':('hat',None),'i':('igloo','ice'),'j':('jam',None),
 'k':('kite',None),'l':('lion',None),'m':('monkey',None),'n':('nose',None),'o':('octopus','go'),
 'p':('pen',None),'q':('queen',None),'r':('rabbit',None),'s':('sun',None),'t':('tiger',None),
 'u':('umbrella','music'),'v':('van',None),'w':('water',None),'x':('box',None),'y':('yellow','happy'),
 'z':('zoo',None)}
CUT={'b':40,'d':40,'g':45,'c':65,'k':65,'p':65,'t':65,'j':70,'w':70,'y':70,'a':110,'e':100,'i':100,'o':120,'u':82}
SUSTAIN={'f':'ffff','h':'hhh','l':'lll','m':'mmm','n':'nnn','r':'rrr','s':'sss','v':'vvv','z':'zzz'}
TARGET_DBFS=-20.0

def run(a): return subprocess.run(a,capture_output=True,text=True)

async def tts(text,path):
    if os.path.exists(path) and os.path.getsize(path)>800: return True
    for _ in range(3):
        try:
            await edge_tts.Communicate(text,VOICE,rate=RATE).save(path)
            if os.path.getsize(path)>800: return True
        except Exception: await asyncio.sleep(1.0)
    return False

def clean(src,dst):
    run(["ffmpeg","-v","error","-y","-i",src,"-af",
         "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,"
         "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse",
         "-ac","1","-ar","24000","-b:a","48k",dst])

def pcm(path):
    wav=path+".tmp.wav"
    run(["ffmpeg","-v","error","-y","-i",path,"-ac","1","-ar","24000","-f","wav",wav])
    with wave.open(wav,'rb') as w:
        data=w.readframes(w.getnframes()); sw=w.getsampwidth()
    os.remove(wav); return data,sw

def rms(path):
    d,sw=pcm(path)
    return audioop.rms(d,sw) if d else 0

def frames(path,step_ms=5):
    d,sw=pcm(path); step=int(step_ms*24)
    return [audioop.rms(d[i:i+step],sw) for i in range(0,max(1,len(d)-step),step)]

def peak_at(path):
    e=frames(path)
    if len(e)<3: return 1.0
    pk=0; idx=0
    for i,v in enumerate(e):
        if v>pk: pk=v; idx=i
    return idx/float(len(e))

def band(path,lo=None,hi=None):
    tmp=path+".b.mp3"; af=[]
    if lo: af.append("highpass=f=%d"%lo)
    if hi: af.append("lowpass=f=%d"%hi)
    run(["ffmpeg","-v","error","-y","-i",path,"-af",",".join(af),"-ac","1","-ar","24000","-b:a","48k",tmp])
    v=rms(tmp); os.remove(tmp); return v

def norm(src,dst,target=TARGET_DBFS):
    cur=rms(src) or 1
    tgt=32767*(10**(target/20.0))
    g=max(0.2,min(12.0,tgt/float(cur)))
    run(["ffmpeg","-v","error","-y","-i",src,"-af","volume=%.3f,alimiter=limit=0.95"%g,
         "-ac","1","-ar","24000","-b:a","48k",dst])

def cutseg(src,dst,off_ms,ms,tail=False,fade_ms=25):
    d=ms/1000.0
    if tail: a=["ffmpeg","-v","error","-y","-sseof","-%.3f"%(d+off_ms/1000.0),"-i",src,"-t","%.3f"%d]
    else: a=["ffmpeg","-v","error","-y","-ss","%.3f"%(off_ms/1000.0),"-i",src,"-t","%.3f"%d]
    a+=["-af","afade=t=out:st=%.3f:d=%.3f"%(max(0,d-fade_ms/1000.0),fade_ms/1000.0),"-ac","1","-ar","24000","-b:a","48k",dst]
    run(a)

def silence(dst,sec=0.22):
    run(["ffmpeg","-v","error","-y","-f","lavfi","-i","anullsrc=r=24000:cl=mono","-t","%.2f"%sec,"-ac","1","-b:a","48k",dst])

def concat(files,out):
    lst=out+".txt"
    open(lst,"w").write("".join("file '%s'\n"%os.path.abspath(p) for p in files))
    ok=run(["ffmpeg","-v","error","-y","-f","concat","-safe","0","-i",lst,"-ac","1","-ar","24000","-b:a","48k",out]).returncode==0
    os.remove(lst); return ok

async def main():
    for d in (W,OUT,OUT2): os.makedirs(d,exist_ok=True)
    gap=os.path.join(W,"_gap.mp3"); silence(gap)
    rows=[]
    for lid,(w1,w2) in WORDS.items():
        name=os.path.join(W,lid+"_name.mp3"); word=os.path.join(W,lid+"_word.mp3")
        okn=await tts(NAMES.get(lid,lid.upper()+"."),name); okw=await tts(w1+".",word)
        if not(okn and okw): rows.append((lid,"TTS FAIL")); continue
        cw=os.path.join(W,lid+"_w_clean.mp3"); clean(word,cw)
        raw=os.path.join(W,lid+"_snd_raw.mp3"); snd=os.path.join(W,lid+"_snd.mp3")
        note=""
        if lid in SUSTAIN:
            sp=os.path.join(W,lid+"_sust.mp3"); await tts(SUSTAIN[lid]+".",sp)
            sc=sp.replace(".mp3","_c.mp3"); clean(sp,sc)
            dur=float(run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",sc]).stdout.strip() or 0)
            if lid=='r':
                start=0.0; length=100
            elif lid=='h':
                length=max(60,dur*1000-40); start=max(0.0,(dur*1000-length)/2.0)
            else:
                length=150; start=max(0.0,(dur*1000-length)/2.0)
            run(["ffmpeg","-v","error","-y","-ss","%.3f"%(start/1000.0),"-i",sc,"-t","%.3f"%(length/1000.0),
                 "-af","afade=t=out:st=0:d=%.3f"%(length/1000.0),"-ac","1","-ar","24000","-b:a","48k",raw])
            note="sust %dms"%length
        elif lid=='q':
            qa=os.path.join(W,"q_k.mp3"); wa=os.path.join(W,"q_w.mp3")
            cutseg(cw,qa,0,60); cutseg(os.path.join(W,"w_w_clean.mp3") if os.path.exists(os.path.join(W,"w_w_clean.mp3")) else cw,wa,0,90)
            concat([qa,wa],raw); note="k60+w90"
        elif lid=='x':
            cutseg(cw,raw,0,120,tail=True); note="tail120"
        else:
            cutseg(cw,raw,0,CUT[lid]); note="%dms"%CUT[lid]
        norm(raw,snd)
        pk=peak_at(snd)
        lo=band(snd,hi=500); hi=band(snd,lo=3500)
        parts=[name,gap,snd,gap,cw]
        if w2:
            p2=os.path.join(W,lid+"_w2.mp3")
            if await tts(w2+".",p2):
                c2=os.path.join(W,lid+"_w2_clean.mp3"); clean(p2,c2)
                run(["ffmpeg","-v","error","-y","-i",c2,"-ac","1","-ar","24000","-b:a","48k",os.path.join(OUT2,"en2_%s.mp3"%lid)])
                parts+=[gap,c2]
        concat(parts,os.path.join(OUT,"en_%s.mp3"%lid))
        rows.append((lid,note,"peak@%.2f"%pk,"rms%d"%rms(snd),"lo%d/hi%d"%(lo,hi)))
    for r in rows: print(r)

asyncio.run(main())
