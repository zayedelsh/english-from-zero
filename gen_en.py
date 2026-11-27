import asyncio, os, sys
import edge_tts

VOICE = "en-US-AriaNeural"
RATE = "-10%"

LINES = {
 "a": "A. Ah, as in cat. Apple. And ay, as in cake.",
 "b": "B. Buh. Ball.",
 "c": "C. Kuh. Cat. And ss, as in city.",
 "d": "D. Duh. Dog.",
 "e": "E. Eh. Egg. And ee, as in see.",
 "f": "F. Fff. Fish.",
 "g": "G. Guh. Goat. And juh, as in giraffe.",
 "h": "H. Huh. Hat.",
 "i": "I. Ih. Igloo. And eye, as in ice.",
 "j": "J. Juh. Jam.",
 "k": "K. Kuh. Kite.",
 "l": "L. Lll. Lion.",
 "m": "M. Mmm. Monkey.",
 "n": "N. Nnn. Nose.",
 "o": "O. Aw, as in orange. And oh, as in go.",
 "p": "P. Puh. Pen.",
 "q": "Q. Kwuh. Queen.",
 "r": "R. Rrr. Rabbit.",
 "s": "S. Sss. Sun.",
 "t": "T. Tuh. Tiger.",
 "u": "U. Uh. Umbrella. And yoo, as in music.",
 "v": "V. Vvv. Van.",
 "w": "W. Wuh. Water.",
 "x": "X. Ks. Box.",
 "y": "Y. Yuh. Yellow. And ee, as in happy.",
 "z": "Z. Zzz. Zoo.",
}

async def main(force=False):
    os.makedirs("en", exist_ok=True)
    for k, txt in LINES.items():
        out = "en/en_%s.mp3" % k
        if os.path.exists(out) and not force:
            continue
        for attempt in range(3):
            try:
                c = edge_tts.Communicate(txt, VOICE, rate=RATE)
                await c.save(out)
                if os.path.getsize(out) > 1500:
                    break
            except Exception as e:
                await asyncio.sleep(1.2)
        print(k, os.path.getsize(out) if os.path.exists(out) else "FAIL")

asyncio.run(main(len(sys.argv) > 1))
