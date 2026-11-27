# -*- coding: utf-8 -*-
"""Stage 1 (short vowels + first words) — 24 lessons, Egyptian Arabic script for the owner's voice."""
import json

VOWELS = {
 'a': dict(ar='أ قصيرة', hint='افتح بقك نص فتحة، ولسانك واطي، والصوت قصير'),
 'e': dict(ar='إ قصيرة', hint='افتح بقك نص فتحة وشفايفك مفرودة، والصوت قصير'),
 'i': dict(ar='إ قصيرة مرتخية', hint='افتح بقك قليل ولسانك قدام، والصوت قصير وأضيق'),
 'o': dict(ar='آ قصيرة', hint='افتح بقك واسع وشفايفك مش مدورة'),
 'u': dict(ar='أ قصيرة مرتخية', hint='افتح بقك نص فتحة ولسانك مرتخي في النص'),
}


FAM_AR = {'at':'آت','an':'آن','ap':'آب','ag':'آج','et':'إت','en':'إن','ed':'إد','eg':'إج',
          'it':'إيت','in':'إن','ig':'إيج','ip':'إيب','ot':'أوت','op':'أوب','og':'أوج','ox':'أوكس',
          'un':'أن','ut':'أت','ug':'أج','ub':'أب','up':'أب'}

# (lesson, vowel, title_ar, families, words, sentences)
LESSONS = [
 (1,'a','أول صوت: أ القصيرة',['at'],['cat','bat','hat','mat'],['A cat.','A hat.']),
 (2,'a','كلمات بتنتهي بـ آت',['at'],['rat','sat','fat','pat'],['The cat sat.','A fat rat.']),
 (3,'a','كلمات بتنتهي بـ آن',['an'],['can','fan','man','pan'],['A man.','A fan.']),
 (4,'a','كلمات بتنتهي بـ آب وآج',['ap','ag'],['cap','map','nap','bag','tag'],['A red cap.','A big bag.']),
 (5,'e','الصوت التاني: إ القصيرة',['et'],['net','wet','jet','pet'],['A pet.','A wet net.']),
 (6,'e','كلمات بتنتهي بـ إت',['et'],['get','let','met','set'],['Let me.','A red net.']),
 (7,'e','كلمات بتنتهي بـ إن وإد',['en','ed'],['hen','pen','ten','bed','red'],['A red bed.','Ten hens.']),
 (8,'e','كلمات بتنتهي بـ إج ومراجعة',['eg'],['leg','peg','beg'],['My leg.','A peg.']),
 (9,'i','الصوت التالت: إ المرتخية',['it'],['sit','hit','fit','bit'],['Sit down.','A big bit.']),
 (10,'i','كلمات بتنتهي بـ إيت',['it'],['kit','lit','pit','sit'],['A lit pit.','Sit here.']),
 (11,'i','كلمات بتنتهي بـ إن',['in'],['pin','win','bin','fin'],['A pin.','I win.']),
 (12,'i','كلمات بتنتهي بـ إيج وإيب',['ig','ip'],['big','dig','pig','lip','hip'],['A big pig.','My lip.']),
 (13,'o','الصوت الرابع: آ القصيرة',['ot'],['hot','pot','dot','cot'],['A hot pot.','A dot.']),
 (14,'o','كلمات بتنتهي بـ أوت',['ot'],['lot','not','got','hot'],['Not hot.','A lot.']),
 (15,'o','كلمات بتنتهي بـ أوب وأوج',['op','og'],['top','mop','hop','dog','log'],['A big dog.','A mop.']),
 (16,'o','كلمات بتنتهي بـ أوكس ومراجعة',['ox'],['box','fox'],['A red box.','A fox.']),
 (17,'u','الصوت الخامس: أ المرتخية',['un'],['sun','run','fun','bun'],['The sun.','Run fast.']),
 (18,'u','كلمات بتنتهي بـ أن',['un'],['gun','nun','bun','sun'],['A big bun.','Fun!']),
 (19,'u','كلمات بتنتهي بـ أت',['ut'],['cut','hut','nut','but'],['A hut.','A nut.']),
 (20,'u','كلمات بتنتهي بـ أج وأب',['ug','ub','up'],['bug','hug','cub','tub','cup','pup'],['A big bug.','My cup.']),
 (21,None,'قراءة أول جمل',[],['cat','hat','sun','dog','big','red'],['I see a cat.','The dog is big.','A red hat.']),
 (22,None,'كلمات بتتكرر كتير',[],['a','the','and','is','it','I','see','my'],['I see my cat.','It is a hat.']),
 (23,None,'مراجعة كبيرة',[],['cat','pen','pig','dog','sun','box','hat','bed'],['The pig is big.','A hot sun.']),
 (24,None,'اختبار المرحلة',[],['bat','ten','lip','fox','cup','red','big','not'],['I see a red box.','The sun is hot.']),
]

SHARED = {
 's1_intro': "أهلًا بيك في المرحلة الأولى. هنبدأ بأصوات الحروف القصيرة، وبعدها نقرا أول كلمات إنجليزي. خد وقتك، درس ورا درس.",
 's1_how': "كل درس فيه خمس خطوات: نسمع الصوت، نشوف بقنا وبقك، نقرا كلمات، نكتب، وبعدها أسئلة. لو غلطت مش مشكلة، هنرجع للكلمة تاني.",
 's1_dict': "دلوقتي إملاء. هسمعك كلمة، اسمعها مرتين، وبعدها اكتبها في ورقة أو في المكان اللي تحت.",
 's1_dict2': "اسمع الكلمة تاني، وبعدها اكتبها حرف حرف.",
 's1_praise1': "برافو عليك، صح.",
 's1_praise2': "تحفة، كمل كده.",
 's1_praise3': "إنت شاطر، إجابة صح.",
 's1_praise4': "جميل أوي، صح.",
 's1_fix1': "مش مشكلة، الصح إن الصوت الأول هو اللي بنبدأ بيه. اسمعني تاني وجرب.",
 's1_fix2': "قربت خالص. ركز في الصوت اللي في النص، وبعدها اقرا الكلمة كلها.",
 's1_end': "خلصت الدرس. النقاط اللي جمعتها بتوريك إنك ماشي صح. يلا للدرس اللي بعده.",
 's1_stage_end': "مبروك! خلصت المرحلة الأولى كلها. بقيت تقرا كلمات إنجليزي قصيرة لوحدك. أنا فخور بيك.",
}

def build():
    rows = [{"id": k, "text": v} for k, v in SHARED.items()]
    for (n, v, title, fams, words, sents) in LESSONS:
        p = "s1_l%02d" % n
        rows.append({"id": p + "_goal", "text": "الدرس %d. %s. هدف الدرس إنك تسمع الصوت، وتقرا كلمات، وتكتب كلمة لوحدك." % (n, title)})
        if v:
            rows.append({"id": p + "_snd", "text": "الصوت بتاع الدرس: %s. %s. اسمعني وأنا بقوله، وبعدها قوله معايا." % (VOWELS[v]['ar'], VOWELS[v]['hint'])})
            rows.append({"id": p + "_mouth", "text": "شوف بقك في المراية: %s. جرب تاني ببطء." % VOWELS[v]['hint']})
        else:
            rows.append({"id": p + "_snd", "text": "الدرس ده مراجعة. هنقرا الكلمات اللي اتعلمناها بالصوت القصير، وبعدها نجمعها في جملة."})
        if fams:
            rows.append({"id": p + "_fam", "text": "كل الكلمات في الدرس ده بتنتهي بنفس الصوت: %s. يعني الصوت الأخير ثابت، وأول الكلمة هو اللي بيتغير." % "، ".join(FAM_AR[f] for f in fams)})
        rows.append({"id": p + "_d1", "text": "أول تدريب: اسمع الكلمة، وبعدها قولها معايا ببطء، صوت صوت. مش مهم السرعة، المهم كل صوت يطلع صح."})
        rows.append({"id": p + "_d2", "text": "تاني تدريب: هنقسم الكلمة لأصوات. هسمعك الصوت الأول لوحده، وبعدها الصوت اللي في النص، وبعدها الصوت الأخير."})
        rows.append({"id": p + "_d3", "text": "تالت تدريب: هسمعك كلمة، واختار الكلمة اللي زيها في الصوت الأخير. ركز في آخر الصوت مش أوله."})
        rows.append({"id": p + "_d4", "text": "رابع تدريب: اقرا الكلمة اللي على الشاشة بصوت عالي، وبعدها دوس على السماعة واسمعها، وشوف إذا نطقتها زيها."})
        rows.append({"id": p + "_d5", "text": "خامس تدريب: هتلاقي جملة قصيرة. اقراها كلمة كلمة، وبعدها اقراها كلها مرة واحدة."})
        rows.append({"id": p + "_wr", "text": "دلوقتي اكتب. شوف الحروف على الشاشة، واكتب الكلمة في ورقة. لو نسيت حرف، ارجع للكلمة اللي فوق."})
        rows.append({"id": p + "_test", "text": "أسئلة الدرس. خمس أسئلة على الصوت والكلمة والجملة. جاوب على راحتك، والتصحيح هيجيلك على طول."})
        rows.append({"id": p + "_end", "text": "خلصت الدرس %d. %s" % (n, "خد نفس، وبعدها نكمل." if n < 24 else "ده آخر درس في المرحلة.")})
    # stage-level dictation lesson voice (used in lessons 21-24)
    return rows

if __name__ == '__main__':
    rows = build()
    json.dump(rows, open('/downloads/stage1-voice-list.json','w',encoding='utf-8'), ensure_ascii=False, indent=1)
    with open('/downloads/stage1-voice-list.txt','w',encoding='utf-8') as f:
        for r in rows:
            f.write("%s\t%s\n" % (r['id'], r['text']))
    print('rows', len(rows), 'lessons', len(LESSONS))
