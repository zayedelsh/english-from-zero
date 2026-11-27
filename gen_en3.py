# English clips, v3: letter name + consonant-only sound burst (measured) + example word
import asyncio, os, subprocess, wave, audioop
import edge_tts

VOICE = "en-US-AriaNeural"; RATE = "-10%"
W="en_words"; OUT="en"; OUT2="en2"
NAMES = {'q':'Cue.'}
WORDS = {
 'a':('apple',None),'b':('ball',None),'c':('cat','city'),'d':('dog',None),'e':('egg','see'),
 'f':('fish',None),'g':('goat','giraffe'),'h':('hat',None),'i':('igloo','ice'),'j':('jam',None),
 'k':('kite',None),'l':('lion',None),'m':('monkey',None),'n':('nose',None),'o':('octopus','go'),
 'p':('pen',None),'q':('queen',None),'r':('rabbit',None),'s':('sun',None),'t':('tiger',None),
 'u':('umbrella','music'),'v':('van',None),'w':('water',None),'x':('box',None),'y':('yellow','happy'),
 'z':('zoo',None)}
# (start_ms_offset, length_ms) ; None source means onset of the example word
CUT = {
 'b':(0,40),'d':(0,40),'g':(0,45),'p':(0,65),'t':(0,65),'k':(0,65),'c':(0,65),
 'j':(0,70),'h':(0,70),'f':(0,120),'s':(0,140),'v':(0,110),'z':(0,120),'m':(0,90),'n':(0,90),
 'w':(0,50),'y':(0,50),'q':(0,90),
 'a':(0,110),'e':(0,100),'i':(0,100),'o':(0,120),'u':(0,110),
}
SPECIAL = {'l':('ball','tail',120),'r':('red','onset',55),'x':('box','tail',120)}
# letters whose sound can be sustained: synthesized on their own, then the middle 150ms is taken
SUSTAIN = {'f':'fff','h':'hhh','l':'lll','m':'mmm','n':'nnn','r':'rrr','s':'sss','v':'vvv','z':'zzz'}
MID = 150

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

def cut(src,dst,off_ms,ms,tail=False):
    d=ms/1000.0
    if tail:
        a=["ffmpeg","-v","error","-y","-sseof","-%.3f"%(d+off_ms/1000.0),"-i",src,"-t","%.3f"%d]
    else:
        a=["ffmpeg","-v","error","-y","-ss","%.3f"%(off_ms/1000.0),"-i",src,"-t","%.3f"%d]
    a+=["-af","afade=t=out:st=%.3f:d=0.025"%max(0,d-0.025),"-ac","1","-ar","24000","-b:a","48k",dst]
    run(a)

def rms_env(path):
    wav=path+".wav"
    run(["ffmpeg","-v","error","-y","-i",path,"-ac","1","-ar","24000","-f","wav",wav])
    with wave.open(wav,'rb') as w:
        n=w.getnframes(); data=w.readframes(n); sw=w.getsampwidth()
    os.remove(wav)
    step=int(0.005*24000)
    out=[]
    for i in range(0,len(data)-step,step):
        chunk=data[i:i+step]
        try: out.append(audioop.rms(chunk,sw))
        except Exception: out.append(0)
    return out

def rising(path):
    """Flag a clip whose loudest moment sits in its last 40% - i.e. energy rises at the end,
    which is what a vowel bleeding in after the consonant looks like. A pure burst decays."""
    e=rms_env(path)
    if len(e)<3: return True, 0.0
    peak=0; idx=0
    for i,v in enumerate(e):
        if v>peak: peak=v; idx=i
    at=idx/float(len(e))
    return at > 0.75, at

def silence(dst,sec=0.22):
    run(["ffmpeg","-v","error","-y","-f","lavfi","-i","anullsrc=r=24000:cl=mono","-t","%.2f"%sec,
         "-ac","1","-b:a","48k",dst])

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
        okn=await tts(NAMES.get(lid, lid.upper()+"."),name); okw=await tts(w1+".",word)
        if not (okn and okw): rows.append((lid,"TTS FAIL","")); continue
        cw=os.path.join(W,lid+"_w_clean.mp3"); clean(word,cw)
        # sustained consonants: their own utterance, middle section only
        if lid in SUSTAIN:
            sp=os.path.join(W,lid+"_sust.mp3")
            await tts(SUSTAIN[lid]+".",sp)
            sc=sp.replace(".mp3","_c.mp3"); clean(sp,sc)
            dur=float(run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",sc]).stdout.strip() or 0)
            start=max(0.0,(dur-MID/1000.0)/2.0)
            snd=os.path.join(W,lid+"_snd.mp3")
            run(["ffmpeg","-v","error","-y","-ss","%.3f"%start,"-i",sc,"-t","%.3f"%(MID/1000.0),
                 "-af","afade=t=out:st=0:d=%.3f"%(MID/1000.0),"-ac","1","-ar","24000","-b:a","48k",snd])
            bad,ratio=rising(snd)
            parts=[name,gap]
            if not bad: parts += [snd,gap]
            parts += [cw]
            if w2:
                p2=os.path.join(W,lid+"_w2.mp3")
                if await tts(w2+".",p2):
                    c2=os.path.join(W,lid+"_w2_clean.mp3"); clean(p2,c2)
                    run(["ffmpeg","-v","error","-y","-i",c2,"-ac","1","-ar","24000","-b:a","48k",os.path.join(OUT2,"en2_%s.mp3"%lid)])
                    parts += [gap,c2]
            ok=concat(parts,os.path.join(OUT,"en_%s.mp3"%lid))
            rows.append((lid,("sustain %dms" % MID) if not bad else "SOUND DROPPED", "%.2f"%ratio))
            continue
        # source audio for the sound
        if lid in SPECIAL:
            sw_,mode,ms=SPECIAL[lid]
            sp=os.path.join(W,lid+"_src_%s.mp3"%sw_)
            await tts(sw_+".",sp); clean(sp,sp.replace(".mp3","_c.mp3")); src=sp.replace(".mp3","_c.mp3")
            off,length,tail=(0,ms,True) if mode=="tail" else (0,ms,False)
        else:
            src=cw; off,length=CUT[lid]; tail=False
        snd=os.path.join(W,lid+"_snd.mp3"); cut(src,snd,off,length,tail)
        bad,ratio=rising(snd)
        tries=0
        while bad and tries<4 and length>24:
            length=int(length*0.75); tries+=1
            cut(src,snd,off,length,tail); bad,ratio=rising(snd)
        keep = not bad
        parts=[name,gap]
        if keep: parts += [snd,gap]
        parts += [cw]
        if w2:
            p2=os.path.join(W,lid+"_w2.mp3")
            if await tts(w2+".",p2):
                c2=os.path.join(W,lid+"_w2_clean.mp3"); clean(p2,c2)
                run(["ffmpeg","-v","error","-y","-i",c2,"-ac","1","-ar","24000","-b:a","48k",os.path.join(OUT2,"en2_%s.mp3"%lid)])
                parts += [gap,c2]
        ok=concat(parts,os.path.join(OUT,"en_%s.mp3"%lid))
        rows.append((lid,("sound %dms" % length) if keep else "SOUND DROPPED", "%.2f" % ratio))
    for r in rows: print(r)

asyncio.run(main())
