# rebuild the 26 English letter clips: letter name + clipped sound + example word (+ second sound word)
import asyncio, os, subprocess, sys
import edge_tts

VOICE = "en-US-AriaNeural"
RATE = "-10%"
W = "en_words"; OUT = "en"; OUT2 = "en2"

WORDS = {
 'a': ('apple', 'cake'), 'b': ('ball', None), 'c': ('cat', 'city'), 'd': ('dog', None),
 'e': ('egg', 'see'), 'f': ('fish', None), 'g': ('goat', 'giraffe'), 'h': ('hat', None),
 'i': ('igloo', 'ice'), 'j': ('jam', None), 'k': ('kite', None), 'l': ('lion', None),
 'm': ('monkey', None), 'n': ('nose', None), 'o': ('octopus', 'go'), 'p': ('pen', None),
 'q': ('queen', None), 'r': ('rabbit', None), 's': ('sun', None), 't': ('tiger', None),
 'u': ('umbrella', 'music'), 'v': ('van', None), 'w': ('water', None), 'x': ('box', None),
 'y': ('yellow', 'happy'), 'z': ('zoo', None),
}
# onset length per letter: stops are short bursts, continuants can be held, affricate/clusters in between
MS = {'b':80,'d':80,'g':85,'k':80,'p':80,'t':80,'j':110,'c':80,'q':120,'x':140,'y':70,'w':70,
      'a':120,'e':110,'i':110,'o':130,'u':120,
      'f':180,'l':170,'m':180,'n':170,'r':160,'s':180,'v':170,'z':180,'h':150}
# x: the sound sits at the END of "box"
TAIL = {'x'}

async def tts(text, path):
    if os.path.exists(path) and os.path.getsize(path) > 800:
        return True
    for _ in range(3):
        try:
            await edge_tts.Communicate(text, VOICE, rate=RATE).save(path)
            if os.path.getsize(path) > 800:
                return True
        except Exception:
            await asyncio.sleep(1.0)
    return False

def run(args):
    return subprocess.run(args, capture_output=True, text=True)

def clean(src, dst):
    """trim leading/trailing silence, mono 24k"""
    r = run(["ffmpeg","-v","error","-y","-i",src,"-af",
             "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse,"
             "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.02,areverse",
             "-ac","1","-ar","24000","-b:a","48k",dst])
    return r.returncode == 0

def clip(src, dst, ms, tail=False):
    dur = ms/1000.0
    if tail:
        args = ["ffmpeg","-v","error","-y","-sseof","-%.2f" % dur,"-i",src,"-t","%.2f" % dur]
    else:
        args = ["ffmpeg","-v","error","-y","-i",src,"-t","%.2f" % dur]
    args += ["-af","afade=t=out:st=%.3f:d=0.03" % max(0, dur-0.03),"-ac","1","-ar","24000","-b:a","48k",dst]
    return run(args).returncode == 0

def silence(dst, sec=0.22):
    return run(["ffmpeg","-v","error","-y","-f","lavfi","-i","anullsrc=r=24000:cl=mono",
                "-t","%.2f" % sec,"-ac","1","-b:a","48k",dst]).returncode == 0

def concat(files, out):
    lst = out + ".txt"
    with open(lst,"w") as f:
        for p in files: f.write("file '%s'\n" % os.path.abspath(p))
    ok = run(["ffmpeg","-v","error","-y","-f","concat","-safe","0","-i",lst,
              "-ac","1","-ar","24000","-b:a","48k",out]).returncode == 0
    os.remove(lst); return ok

async def main():
    for d in (W, OUT, OUT2): os.makedirs(d, exist_ok=True)
    gap = os.path.join(W, "_gap.mp3"); silence(gap)
    report = []
    for lid, (w1, w2) in WORDS.items():
        name = os.path.join(W, lid + "_name.mp3")
        word = os.path.join(W, lid + "_word.mp3")
        okn = await tts(lid.upper() + ".", name)
        okw = await tts(w1 + ".", word)
        if not (okn and okw):
            report.append((lid, "TTS FAIL")); continue
        cw = os.path.join(W, lid + "_w_clean.mp3"); clean(word, cw)
        snd = os.path.join(W, lid + "_snd.mp3")
        clip(cw, snd, MS[lid], tail=(lid in TAIL))
        parts = [name, gap, snd, gap, cw]
        if w2:
            p2 = os.path.join(W, lid + "_w2.mp3")
            if await tts(w2 + ".", p2):
                c2 = os.path.join(W, lid + "_w2_clean.mp3"); clean(p2, c2)
                s2 = os.path.join(OUT2, "en2_%s.mp3" % lid)
                subprocess.run(["ffmpeg","-v","error","-y","-i",c2,"-ac","1","-ar","24000","-b:a","48k",s2],capture_output=True)
                parts += [gap, c2]
        out = os.path.join(OUT, "en_%s.mp3" % lid)
        ok = concat(parts, out)
        report.append((lid, "ok" if ok else "CONCAT FAIL"))
    print(report)

asyncio.run(main())
