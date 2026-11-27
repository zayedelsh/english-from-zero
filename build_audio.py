import asyncio, hashlib, json, os, subprocess, sys
import edge_tts

VOICE_AR = "ar-EG-SalmaNeural"
RATE = "-6%"
CACHE = ".tts_cache"
OUT = "audio_out"
os.makedirs(CACHE, exist_ok=True)
os.makedirs(OUT, exist_ok=True)
os.makedirs("en", exist_ok=True)

def h(t):
    return hashlib.md5((VOICE_AR + RATE + t).encode()).hexdigest()[:16]

async def synth(text, path):
    for _ in range(3):
        try:
            c = edge_tts.Communicate(text, VOICE_AR, rate=RATE)
            await c.save(path)
            if os.path.getsize(path) > 1500:
                return True
        except Exception as e:
            await asyncio.sleep(1.2)
    return False

def concat(files, out):
    lst = out + ".txt"
    with open(lst, "w", encoding="utf-8") as f:
        for p in files:
            f.write("file '%s'\n" % os.path.abspath(p))
    r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst,
                        "-ac", "1", "-ar", "24000", "-b:a", "48k", out],
                       capture_output=True, text=True)
    os.remove(lst)
    return r.returncode == 0

async def main(limit):
    clips = json.load(open("clips.json", encoding="utf-8"))
    done = 0
    missing_en = []
    for cid, segs in clips.items():
        out = os.path.join(OUT, cid + ".mp3")
        if os.path.exists(out):
            continue
        if done >= limit:
            break
        letter = cid.split("_")[0]
        parts, ok = [], True
        for voice, text in segs:
            if voice == "AR":
                src = os.path.join("/downloads/voice", text + ".mp3")
                if not os.path.exists(src):
                    ok = False; break
                p = os.path.join(CACHE, "ar_" + text + ".mp3")
                if not os.path.exists(p):
                    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src,
                                    "-af", "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,"
                                           "areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse",
                                    "-ac", "1", "-ar", "24000", "-b:a", "48k", p], capture_output=True)
                parts.append(p)
                continue
            if voice in ("EN", "EN2", "ENW"):
                if voice == "EN": p = os.path.join("en", "en_%s.mp3" % letter)
                elif voice == "EN2": p = os.path.join("en2", "en2_%s.mp3" % letter)
                else: p = os.path.join("en", "enw_%s.mp3" % letter)
                if not os.path.exists(p):
                    ok = False
                    break
                parts.append(p)
            else:
                p = os.path.join(CACHE, h(text) + ".mp3")
                if not os.path.exists(p):
                    if not await synth(text, p):
                        ok = False
                        break
                parts.append(p)
        if not ok:
            missing_en.append(cid)
            continue
        if len(parts) == 1:
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", parts[0], "-ac", "1", "-ar", "24000",
                            "-b:a", "48k", out], capture_output=True)
        else:
            concat(parts, out)
        done += 1
    left = [c for c in clips if not os.path.exists(os.path.join(OUT, c + ".mp3"))]
    print("built", done, "remaining", len(left), "waiting_for_english", len(missing_en))

asyncio.run(main(int(sys.argv[1]) if len(sys.argv) > 1 else 40))
