# The words and photos of every queued and draft post. Run from the repo root: python3 tools/social_design/posts.py, then design.js
import json
from PIL import Image
S=[]
P='tools/social_design/photos/%s.jpg'; I='public/img/%s.jpg'; B='public/img/back/%s.webp'
MIR='river-dawn autumn-path swallows meadow-dusk lily-pond golden-sunrise oak-sunburst hardwick-meadow mist-valley river-sunset moon-river'.split()   # calm water and grass: these may carry on as a reflection
def ph(src,pos='50% 50%',zoom=None,**k):
    d={'src':src,'pos':pos}
    if zoom: d['zoom']=zoom
    d.update(k)
    if 'fh' not in d:   # wide photos keep their sides and fade under the words; tall ones fill the picture
        w,h=Image.open(src).size; a=w/h
        if a<.95: d['h']=round(1080/a)
        if any(n in src for n in MIR): d['mir']=1
        if a>=.9: d['fh']=round(max(min(1080/a,1000 if a<.95 else 1120),880 if a>1.4 else 0))
    return d
def post(id,*sl,ret=None):
    for i,s in enumerate(sl,1):
        s['id']=f'{id}-{i}'
        if ret: s['ret']=ret
        if s['look']=='page': s.update(n=i,of=len(sl))
        S.append(s)
def cover(photo,title,sub='',kick='',theme='linen',**k): return dict(look='cover',photo=photo,title=title,sub=sub,kick=kick,theme=theme,**k)
def page(photo,title,*ps,num=None,**k):
    d=dict(look='page',title=title,body=''.join(p if p.startswith(('<p','<ol','<ul','<div')) else f'<p>{p}</p>' for p in ps),**k)
    if photo: d['photo']=photo
    if num: d['num']=str(num)
    return d
def close(photo,title,body,cta,**k): k.pop('wheel',None); return dict(look='close',photo=photo,title=title,body=body,cta=cta,**k)
RQ={'Insight Vipassana':'insight','Practice of Peace':'peace'}
def quote(photo,q,name,ret='',**k): return cover(photo,f'“{q}”',f'*{name}*',**({'ret':RQ[ret]} if ret else {}),**k)
f=lambda n:I%('fb-'+n)
q5=[('This is the real deal.','Bob S.',''),('Didn’t miss my phone one bit.','Simon T.','Insight Vipassana'),('I feel like I’ve found myself again.','Eleanor H.','Practice of Peace'),('The food was another level!','Rachel B.','Insight Vipassana'),('The authenticity is obvious.','John M.','Insight Vipassana')]
post('pin2',quote(ph(I%'dmitry-in-tree','46% 100%',1.3,origin='44% 90%',fh=960),*q5[0]),quote(ph(f('river-twilight'),'50% 45%'),*q5[1]),quote(ph(P%'pin2-3','50% 100%'),*q5[2]),quote(ph(I%'karen-chef','50% 0%',dy=110),*q5[3]),quote(ph(P%'teaching','40% 30%'),*q5[4]))
post('tongue1',cover(ph(P%'tongue-1','50% 10%'),'What matters more than brushing your teeth in the morning?','The Ayurvedic and yogic answer. Full article inside','',),
 page(ph(P%'tongue-1','50% 10%'),'Your toothbrush isn’t made for your tongue','Morning breath comes from gases made by bacteria on the tongue. How much did each one clear?','<div class="bar"><span>Tongue scraper</span><div><i style="width:560px"></i>75%</div></div><div class="bar b"><span>Toothbrush on the tongue</span><div><i style="width:336px"></i>45%</div></div>','<p class="note">Clinical trial, Journal of Periodontology, 2004</p>','<p><b>Brush your teeth, then scrape. Do both.</b></p>',size=68,blur=1,th=900),
 cover(ph(P%'tongue-3','50% 12%',dy=60),'Yoga knew it first','Hatha yoga’s cleansing, dhauti, begins with the mouth: the roots of the teeth and the root of the tongue, every morning.',size=80),
 page(ph(I%'meadow-salute'),'How to scrape your tongue','<ol><li>Brush your teeth first.</li><li>Hold the scraper by both ends; place the curve as far back as is comfortable.</li><li>Draw it gently to the tip. Rinse.</li><li>Repeat a few times, then rinse your mouth.</li></ol>','Copper is the traditional choice. Light pressure: it should never hurt.',side=P%'tongue-4',size=68,blur=1,th=900),
 page(ph(f('morning-sit')),'Step one: a simple morning','<ul><li>Wake at the same time</li><li>Empty the bowels, without rushing</li><li>Brush, then scrape your tongue</li><li>A glass of warm water</li><li>Gentle yoga and breath</li><li>Warm bath, cool water on the head</li><li>Breakfast, sitting down</li></ul>','<b>One habit at a time.</b>',side=P%'tongue-5',size=68,blur=1,th=900),
 close(ph(f('morning-sit'),dy=150,fh=760),'Go deeper','<p>The full article has steps two and three: oil pulling and warm oil self-massage.</p><p>To learn the morning step by step, take the free 3-minute check-in at <b style="color:#fff">sadhama.com/dosha</b></p>','sadhama.com/tongue-scraping',wheel=300))
post('b1',cover(ph(B%'by-the-river','52% 45%',1.4,origin='56% 42%',dy=80),'Sore lower back? Stretch the front','One stretch in 3 steps, and 2 free lessons','Back to Ease'),
 page(ph(P%'b1-2b','100% 30%',dy=60),'Why the front?','The psoas joins your lower back to the top of your thigh bone. When you sit, it stays short. Then you stand up, and it pulls on your lower back.'),
 page(ph(B%'arm-1-reach','50% 12%',dy=150),'Reach','One knee down on something soft. The arm goes up and away, and the whole side of the body grows long.',num=1,tall=1),
 page(ph(B%'arm-2-lift-the-chest','50% 12%',dy=150),'Lift the chest','Look up, if your neck likes it. Stay at half of what you could do today. A sharp pain means stop.',num=2,tall=1),
 page(ph(B%'arm-3-turn','50% 40%',dy=110),'Look back','Can you see the heel of your back leg? Relax the hips down. Then change sides.',num=3,tall=1),
 page(ph(B%'by-the-river','50% 45%'),'I fell in the Siberian snow','I was snowboarding, and I fell on my tailbone. The pain brought me to yoga, and later to Ayurveda. What keeps my lower back healthy is now a course for you.'),
 close(ph(B%'half-bridge','50% 80%',fh=580,dy=50),'Back to Ease','<p>Yoga and Ayurveda for lower back pain</p><ul><li>4 short stretches for the day</li><li>A 22-minute breath practice</li><li>Hot oil at home, step by step</li><li>A 40-day plan</li></ul><p><b style="color:#fff">Start with 2 free lessons</b></p>','sadhama.com/back-to-ease',wheel=230))
post('c02',cover(ph(f('moon-river'),'50% 60%'),'A New Year wish you can give to anyone','A 5-minute practice','Loving-kindness','night'),
 page(ph(f('shawl-meditator'),'50% 12%',fh=1350,dy=115),'Yourself','You can’t give what you don’t have. Silently repeat:','<p><b>May I be happy.<br>May I be peaceful.<br>May I be free from suffering.</b></p>',num=1),
 page(ph(f('interview'),'50% 22%'),'Someone who helped you','A teacher, a grandparent. Picture them smiling.','<p><b>May you be happy.<br>May you be peaceful.</b></p>',num=2),
 page(ph(f('meal-friends'),'50% 20%',dy=130),'A friend, then a stranger','Someone you love easily. Then the person at the shop, whose name you don’t know.','<b>The same wish, for both.</b>',num=3),
 page(ph(f('river-twilight'),'50% 48%'),'Someone difficult','Start with someone mildly difficult, not your greatest enemy.','Holding resentment is holding a hot coal. This is putting it down.',num=4),
 page(ph(f('evening-sky'),'50% 40%'),'Everyone','This town, this country, the whole world. Animals, insects, all that are seen and unseen, all living beings in all the worlds.','<b>May all beings be happy.</b>',num=5),
 close(ph(f('river-sunset'),'50% 40%'),'Practise it with Dmitry, free','Six short sessions recorded live on retreat, in the Sadhama app.','vipassanaretreat.com/loving-kindness'))
ART='vipassanaretreat.com/articles'
post('c03',cover(ph(f('river-dawn'),'50% 60%'),'Overthinking? It’s only ever one of these 6 thoughts','A map from our silent retreats'),
 page(ph(f('autumn-path'),'50% 60%'),'1. Planning\n2. Remembering','What’s next, what if.','The same conversation replayed, almost word for word. A hundred times.'),
 page(ph(f('swallows-river'),'50% 75%'),'3. Reflecting\n4. Commenting','Going over ideas and views.','The inner chitter-chatter about everything you do.'),
 page(ph(f('meadow-dusk'),'50% 55%'),'5. Imagining\n6. Judging','Fantasies and daydreams.','Am I better, worse or the same as them?'),
 page(ph(I%'lily-pond-mist','60% 50%'),'What to do when you catch one','Name it softly: <b>planning, planning</b>.','Don’t finish the thought. Come back to your breath, a sound, or your feet on the floor.'),
 page(ph(f('meditator-red'),'60% 10%'),'You’ll drift a thousand times','It’s like finding a pebble in your shoe.','You’re not upset you found it. You take it out and keep walking.'),
 close(ph(f('riverbank-rest'),'40% 40%'),'How to stop overthinking','The full guide, with the step-by-step practice.',ART))
post('c04',cover(ph(f('meditator-red'),'45% 10%'),'You don’t brush your teeth for 7 days, then stop for a month','How to keep meditating in 2027'),
 page(ph(f('shawl-meditator'),'50% 12%',fh=1350,dy=115),'Start smaller than you want to','Beginners: 15 to 20 minutes, once a day.','Two and a half hours every morning lasts about two weeks.'),
 page(ph(f('golden-sunrise'),'50% 55%'),'Don’t decide every day','Early morning, before the phone asks for you. Or just before sleep.','Make it non-negotiable, like the teeth.'),
 page(ph(f('hanging-chair'),'40% 35%'),'Three minutes every hour','Link it to something you already do: before your cup of tea, after lunch, in the car before driving.'),
 page(ph(f('sunset-walk'),'50% 60%'),'Waiting time is free practice','In a queue: <b>rising, falling</b>.','On the platform: <b>lifting, placing</b>, very slowly.'),
 close(ph(f('buttercup-oak'),'50% 40%'),'Free meditation timer and bells','No account needed. Works on any phone.','vipassanaretreat.com/app'))
post('c05',cover(ph(P%'c05-1b','30% 30%'),'Why your friend’s healthy routine doesn’t work for you','Find your type in 4 slides','Ayurveda'),
 page(ph(f('oak-sunburst'),'50% 50%'),'Mind races, light sleep, energy in bursts?','<b>That’s Vata: air.</b>','You need warmth, rhythm and grounding.'),
 page(ph(f('river-dip'),'50% 40%'),'Drive hard, run hot, can’t switch off?','<b>That’s Pitta: fire.</b>','You need cooling, patience and softness.'),
 page(ph(f('hardwick-meadow'),'50% 40%'),'Heavy, slow to start, stuck in habits?','<b>That’s Kapha: earth and water.</b>','You need lightness, warmth and movement.'),
 page(ph(I%'meadow-salute','50% 25%'),'Same advice, different body','Your neighbour relaxes easily but struggles to get going. You have energy but can’t calm down.','<b>The same routine can’t balance you both.</b>'),
 close(ph(P%'c13-5b-tall','50% 60%'),'Which one is out of balance in you?','Take the free 3-minute Ayurveda check-in.','sadhama.com/dosha'))
nf=dict(size=80)
post('c06',cover(ph(P%'c06-1','40% 0%'),'Come alone. Leave with a field full of friends','23rd–25th July 2027','Natural Flow'),
 cover(ph(P%'c06-2-tall','50% 10%'),'Yoga to live drums and birdsong',**nf),cover(ph(P%'c06-3-tall','50% 100%',dy=-250),'Cold river, hot sauna',**nf),
 cover(ph(P%'c06-4-tall','50% 0%',dy=130),'Karen’s food, grown on the estate',**nf),cover(ph(P%'c06-5-tall','50% 0%',dy=135),'A fire walk under the stars',size=80),
 cover(ph(P%'c06-6-tall','50% 10%',dy=110),'Songs around the campfire',**nf),
 close(ph(f('group-dip'),'60% 50%'),'Three days by the Thames, midsummer','£270 with all meals, workshops and a riverside pitch. A £75 deposit holds your place.','sadhama.com/naturalflow'),ret='flow')
post('c07',cover(ph(f('sunset-walk'),'60% 60%'),'Can’t sit still? Meditate with your feet','In 4 steps','Walking meditation'),
 page(ph(f('hardwick-meadow'),'50% 40%'),'Find a path','10 to 20 steps, straight. Indoors or outside.','Hands together, eyes open, looking at the ground a couple of metres ahead.',num=1),
 page(ph(f('autumn-path'),'50% 60%'),'Left… right…','Walk a little slower than normal and note each step.','Feel the foot as it moves, not the idea of the foot.',num=2),
 page(ph(f('buttercup-oak'),'50% 45%'),'Lifting, moving, placing','Slow down more. Three parts to each step.','Note each one exactly as it happens. Not before, not after.',num=3),
 page(ph(f('oak-meadow'),'50% 45%'),'Stop. Turn. Begin again','At the end, stand and note: <b>hearing, hearing</b>.','Turn slowly, and walk back.',num=4),
 page(ph(f('mist-valley'),'50% 50%'),'Mind wandered?','Stop walking. Note: <b>thinking, thinking</b>. Then carry on.','10 to 15 minutes before you sit makes your sitting much better.'),
 close(ph(f('marquee-hills'),'60% 50%'),'Walking meditation, step by step','The full guide, and our silent retreats by the Thames.',ART))
post('c08',cover(ph(f('mist-valley'),'30% 50%'),'Why your mind won’t settle: 5 reasons, one bowl of water','A teaching from the Buddha','','night'),
 page(ph(f('river-twilight'),'50% 50%'),'The bowl','You want to see your face in a bowl of water. You can’t, if the water is…'),
 page(ph(f('river-sunset'),'50% 40%'),'Dyed: wanting','Food, comfort, a person, a plan.','Note: <b>wanting, wanting</b>.',num=1),
 page(ph(f('river-firecircle'),'50% 25%'),'Boiling: irritation','A hot coal you hold to throw at someone. It burns you first.','Note: <b>disliking, disliking</b>. Then loving-kindness.',num=2),
 page(ph(f('autumn-reflections'),'50% 45%'),'Full of moss: sleepiness','Heavy, dull, nodding off.','Stand up. Walk briskly. Open your eyes.',num=3),
 page(ph(f('river-dip'),'50% 40%'),'Stirred by wind: restlessness','Planning, replaying, regretting.','Come back to the body, again and again.',num=4),
 page(ph(f('moon-river'),'50% 45%'),'Muddy and dark: doubt','“Am I doing it right?”','Note: <b>doubting, doubting</b>. Doubt is answered by experience, not by thinking.',num=5),
 close(ph(I%'lily-pond-mist','70% 50%'),'They aren’t the enemy','You can meditate on the restless mind, too. Read the full article.',ART))
post('c09',cover(ph(I%'marquee-dawn','70% 60%'),'A real silent retreat, 40 minutes from London','Three dates in 2027','Insight Vipassana'),
 cover(ph(f('sitting-marquee'),'30% 40%',dy=110),'Sitting and walking meditation, taught step by step',size=72),
 cover(ph(f('yoga-misty'),'50% 40%'),'Yoga every day, to look after the body',size=80),
 cover(ph(f('interview'),'50% 10%'),'A teacher you can talk to, not a recording',size=80),
 cover(ph(f('meal-friends'),'50% 20%',dy=130),'Simple, good food, and an evening sauna by the river',size=72),
 page(ph(f('belltents-valley'),'50% 55%'),'2027 dates','<p><b>31st May to 6th June<br>26th July to 1st August<br>30th August to 5th September</b></p>','Hardwick Estate, Oxfordshire'),
 close(ph(f('marquee-oak')),'£149, and the teaching is offered for dāna','You give what you can at the end. Beginners welcome. £75 deposit.','vipassanaretreat.com/retreats'),ret='insight')
post('c10',cover(ph(P%'c10-1','50% 30%'),'What actually happens in a sweat lodge?','A calm guide to a hot ceremony','Sweat and Serenity','night'),
 page(ph(P%'s-fire'),'The dome','A low dome of bent hazel poles, covered with blankets. A sacred fire outside, where the stones are heated.'),
 page(ph(P%'s-bonfire'),'The heat','The stones are carried in and water is poured over them. It’s dark, it’s hot, there’s steam, drumming and song.'),
 page(ph(P%'s-round'),'The rounds','Several rounds, with rest and cooling between. Everything is explained before we begin, and you can leave between rounds if you need to.'),
 page(ph(P%'s-silhouettes'),'Why people come','To let go of something. To mark a change. To pray for someone they love.'),
 page(ph(f('group-dip'),'60% 50%'),'And afterwards, the calm','River, sauna, gentle yoga, Karen’s food, and stories by the fire wrapped in blankets.'),
 close(ph(f('marquee-sunset'),'50% 50%'),'28th–31st May 2027','£325 with all meals. £75 deposit. Please read the health notes before you book.','sadhama.com/sweatandserenity'),ret='sweat')
post('c11',cover(ph(f('oak-meadow'),'50% 40%'),'Next time you’re angry, freeze like a tree','5 steps that take 30 seconds'),
 page(ph(f('buttercup-oak'),'50% 45%'),'Freeze like a tree','A Tibetan saying. Don’t speak. Don’t send the message.','<b>Just pause.</b>',num=1),
 page(ph(f('swallows-river'),'50% 75%'),'Name it','Softly, in the mind: <b>angry, angry</b>. Annoyed. Irritated.','Keep the tone kind, not “caught you again”.',num=2),
 page(ph(f('meditator-red'),'60% 10%'),'Go to the body','Heat. Tightness. Pressure.','That’s the raw data. What they did is the story.',num=3),
 page(ph(f('hardwick-meadow'),'50% 40%'),'Come back to the senses','<b>Hearing, hearing. Seeing, seeing.</b>','Here, now.',num=4),
 page(ph(f('evening-sky'),'50% 40%'),'Let it pass','It’s a cloud, not the sky.','It arises, stays a while, and goes.',num=5),
 close(ph(f('river-dawn'),'60% 50%'),'Meditation for anger','The full article, with the loving-kindness antidote.',ART))
post('c12',cover(ph(I%'lily-pond-mist','60% 50%'),'Equanimity doesn’t mean you don’t care','What a balanced mind really is'),
 page(ph(f('river-dawn'),'50% 60%'),'The lake','Drop in a pebble: a ripple. Drop in a big stone: a wave.','The ripple is our reaction. <b>I want more. Take it away.</b>'),
 page(ph(f('interview'),'50% 22%'),'It isn’t coldness','If someone falls and breaks a leg, you don’t say “I’m equanimous”.','You help. There’s care, and there’s room.'),
 page(ph(f('oak-sunburst'),'50% 50%'),'Eight winds blow on everyone','Gain and loss. Fame and disgrace. Praise and blame. Pleasure and pain.','If you buy the coin, you get both sides.'),
 page(ph(f('buttercup-oak'),'50% 60%'),'Meditate like the earth','The Buddha’s advice to his son.','People throw clean things and dirty things on the earth. It just stays the earth.'),
 close(ph(f('marquee-pink-sky'),'50% 60%'),'What is equanimity?','Read the full article, and listen to the original teachings, free.',ART))
post('c13',cover(ph(f('group-smiling'),'50% 60%',1.15,origin='50% 70%'),'What people say after a retreat with us','Five guests, in their own words'),
 quote(ph(f('river-dawn'),'50% 60%'),*q5[0]),quote(ph(f('oak-sunburst'),'50% 50%'),*q5[1]),quote(ph(f('riverbank-rest'),'50% 40%'),*q5[2]),quote(ph(P%'c13-5b-tall','50% 60%'),*q5[3]),quote(ph(f('hall-circle'),'60% 60%'),*q5[4]),
 close(ph(f('belltents-valley'),'50% 50%'),'Come and see for yourself','4.9 out of 5, from over 250 guest reviews.','vipassanaretreat.com/retreats'))
post('p01',cover(ph(P%'p01-1','50% 0%'),'Seven days of silence on Koh Phangan','25th–31st January 2027. Beginners welcome','Insight Vipassana'),ret='thailand')
post('p02',cover(ph(I%'dmitry-in-tree','46% 100%',1.3,origin='44% 90%',fh=960),'Tomorrow, the phones go off for 7 days','What would you miss first?'),ret='thailand')
post('p03',cover(ph(f('shawl-meditator'),'50% 5%',fh=1350,dy=115),'May I be happy. May I be peaceful.','The first person on the list is you','Loving-kindness'))
N,W='Natural Flow','Sweat and Serenity'
M=[(1,N,'When did you last lie down and just listen?','Handpan: Joe Jordan','60% 50%'),(2,N,'Flute and violin, in no hurry at all','James Turner, flute, and Zack, violin','50% 80%'),(3,W,'Lie down. Close your eyes. Let the gong do the rest','Gong: Brian Queen','50% 30%'),(4,N,'Moving slowly to live flute','James Turner and Rose Music. Workshop: Kary Stewart','50% 40%'),(5,W,'A fire, a river and a few good songs','Cheetah Ram','50% 10%',1.17,'100% 0%'),(6,N,'Stay up a little later. The music is worth it','Magic Tree Collective','50% 75%'),(7,W,'No stage. Just a fire and a song','Cheetah Ram','50% 0%'),(8,N,'A harp by the river. That’s the whole plan','India Blue','50% 0%'),(9,N,'Homam: an offering to the fire','Antarma','50% 20%'),(10,N,'One voice, one guitar, one riverbank','Lana Jagger','50% 0%'),(11,W,'When did you last sit round a fire?','Cheetah Ram','50% 85%'),(12,N,'A flute, a cello and a few candles','Magic Tree Collective','50% 25%'),(13,N,'Come and sit by the fire','River Roots','50% 0%'),(14,N,'Singing by the water as the light goes','Api Ascaso','50% 65%'),(15,N,'Sit by the river. Let someone sing to you','Lana Jagger','50% 70%'),(16,N,'You are already home','Chantelle Blackwood','50% 60%'),(17,N,'What would you leave in the fire?','Chanting: Antarma','50% 50%'),(18,N,'Hatha Yoga with Dmitry, to live handpan music','Handpan: Somesh','50% 30%'),(19,N,'Yoga under the trees, to live flute and gong','Flute: Tree','50% 60%'),(20,W,'No more holding on','Kitty Stewart','50% 10%',1.2,'100% 20%')]
for i,k,t,s,pos,*z in M:
    p=ph(P%f'm{i}',pos,*(z[:1]),dy={5:50,8:60,13:60,10:40}.get(i,0),**({'origin':z[1]} if z else {}))
    S.append(dict(cover(p,t,s,k,'night',**({'pend':False} if i==10 else {})),id=f'm{i}-cover',reel=True,ret='flow' if k==N else 'sweat'))
R=[(1,'The best hotel in the world. And no peanut butter'),(2,'“To start a new year with a fresh mind”'),(3,'The food reflection Karen banned from our retreat'),(4,'How perfectionism made me tense and critical'),(5,'A development code for your mind'),(6,'Ayurveda isn’t a list of forbidden foods'),(7,'Why meditating “now and then” never catches fire'),(8,'You brush your teeth. What about your tongue?'),(9,'Which oil suits your body?'),(10,'It isn’t a climb. It’s a slide'),(11,'It works for your friend. Why not for you?')]
who={2:'Kristina, retreat guest'}
for i,t in R: S.append(dict(cover(ph(P%f'r{i}','50% 0%' if i in(1,5,7,8,9,10) else '50% 60%',**({'filter':'brightness(1.22) saturate(.9)'} if i in (4,9,11) else {})),t,who.get(i,'With Dmitry'),'',size=80,nokn=True),id=f'r{i}-cover',reel=True))
# One photo, one post (Dmitry, 31st December 2026: "Try not to repeat them too often"). These replace photos that were already used elsewhere.
# Nearest repeat left: over five weeks. The check at the end prints any photo used twice.
SWAP={
 'c03-1':ph(I%'forest-meditator'),'c03-2':ph(I%'sauna-dmitry','50% 0%',dy=110),'c03-7':ph(f('instruction'),'40% 40%'),
 'tongue1-2':ph(P%'heron-river','42% 50%'),'tongue1-4':ph(f('rainbow-dusk'),'50% 60%'),'tongue1-6':ph(I%'therapy-head','50% 40%'),
 'b1-6':ph(I%'dmitry-portrait-lamp','60% 0%',dy=155),
 'c04-1':ph(f('sitting-blankets'),'50% 20%'),'c04-2':ph(f('misty-hall')),'c04-3':ph(I%'oak-marquee-dawn'),'c04-5':ph(f('belltents')),'c04-6':ph(f('belltents-oak')),
 'c13-2':ph(f('talk-meadow')),'c13-4':ph(I%'riverside-talk','40% 40%'),'c13-5':ph(P%'c13-5-tall',dy=110),'c13-7':ph(f('belltent-riverside'),'70% 50%'),
 'c06-2':ph(I%'stupa-pose','50% 40%'),'p02-1':ph(I%'dmitry-teaching','20% 30%'),
 'c05-2':ph(f('rainbow-meadow')),'c05-5':ph(f('yoga-marquee')),
 'c09-2':ph(f('teaching')),'c09-4':ph(f('peace-teaching'),'50% 0%',dy=95),'c09-5':ph(f('meal-laughter'),'40% 0%',dy=185),
 'c07-2':ph(f('hardwick-house')),'c07-4':ph(f('marquee-summer')),
 'c11-1':ph(f('buttercup-oak'),'50% 45%'),'c11-2':ph(I%'hollow-oak-sit'),'c11-3':ph(f('dawn-sit'),'30% 30%'),'c11-4':ph(f('wrapped-sit'),'50% 20%'),'c11-5':ph(f('river-shawl'),'85% 40%'),'c11-7':ph(I%'circle-dmitry'),
 'c08-1':ph(f('river-dawn'),'50% 60%'),'c08-6':ph(f('after-sauna'),'35% 50%'),'c08-8':ph(f('group-autumn')),
 'c10-5':ph(I%'group-hills'),'c10-6':ph(f('sauna-autumn')),
 'c12-2':ph(f('swallows-river'),'50% 75%'),'c12-4':ph(f('golden-sunrise'),'50% 55%'),'c12-5':ph(f('riverbank-rest'),'40% 40%')}
for s in S:
    if s['id'] in SWAP: s['photo']=SWAP[s['id']]
# the merch border on every picture; the painted tigers only with the sweat lodge, the Unity Wheel only on teachings with open sky or water
SIGN={'c10-1':{'tigers':1},'c10-7':{'tigers':1}}
# which border each post wears, chosen for its feeling (Dmitry, 29th December 2026). Not worn now, but still in the tool: knot, stupa, wave, sown, sayagata, chain, knotkey, key.
WEAR={
 'unity':'pin2 c02 c03 c04 c07 c08 c09 c11 c12 c13 p01 p02 p03 r1 r2 r4 r5 r7 r10',   # Unity Wheel, people holding hands as the dharma wheel: dhamma, silent retreats, meditation
 'flow':'c06 m1 m2 m4 m6 m8 m10 m12 m14 m15 m16 m18 m19',   # Natural Flow: the thunder flower between two flowing strokes from the logo
 'thunder':'c10 m5 m7 m11 m9 m13 m17',   # thunder wheel: fire and sweat lodge, at Sweat and Serenity and Natural Flow
 'conch':'m3','lotus':'m20',             # sound (the gong) and letting go
 'vase':'c05 tongue1 r3 r6 r8 r9 r11',   # treasure vase: health, food, Ayurveda
 'plait':'b1'}                           # breath and body
BORDER={i:b for b,l in WEAR.items() for i in l.split()}
for s in S:
    b='vase' if s['id']=='b1-7' else BORDER[s['id'].split('-')[0]]
    s['trim']=dict(SIGN.get(s['id'],{}),**({'key':1} if b=='key' else {'band':b} if b else {'plain':1}),**({'corners':False} if s['id'][0]=='r' else {}))   # no corner knots beside a close-up face
# the large border (arch, corner knots, corner spirals) only on the first and last slide of a post (Dmitry, 29th December 2026)
last={}
for s in S: last[s['id'].split('-')[0]]=s['id']
for s in S:
    if not s.get('reel') and s['id']!=last[s['id'].split('-')[0]] and not s['id'].endswith('-1'): s['trim']['frame']=False
use={}
for s in S: use.setdefault(s['photo']['src'],[]).append(s['id'])
for k,v in use.items():
    if len(v)>1: print('used twice:',k.split('/')[-1],v)
json.dump(S,open('tools/social_design/posts.json','w'),ensure_ascii=False,indent=0); print(len(S))
