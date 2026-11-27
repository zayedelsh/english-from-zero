import asyncio, json, os, subprocess
import edge_tts
VOICE="en-US-AriaNeural"; RATE="-8%"; OUT="audio"
async def tts(text, path):
    if os.path.exists(path) and os.path.getsize(path) > 700: return True
    for _ in range(3):
        try:
            await edge_tts.Communicate(text, VOICE, rate=RATE).save(path)
            if os.path.getsize(path) > 700: return True
        except Exception: await asyncio.sleep(1)
    return False
async def main():
    d=json.load(open('/tmp/s1_en.json'))
    os.makedirs(OUT, exist_ok=True)
    made=0
    for w in d['words']:
        p=os.path.join(OUT, "w_%s.mp3" % w)
        if await tts(w.capitalize()+".", p): made+=1
    for s in d['sents']:
        key="s_"+ "_".join(s.lower().replace('.','').split())[:40]
        p=os.path.join(OUT, key+".mp3")
        if await tts(s, p): made+=1
    print('clips', made)
asyncio.run(main())
