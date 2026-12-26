# Guests on film. Only people who sat an Insight Vipassana retreat (or Practice of Peace, marked) belong here.
# yt: YouTube id, added once the film is uploaded. Until then the clip in public/films plays; with neither, the guest is left off.
# inner=True: shown on /retreats/ and /testimonials/ but not on the home page. label and alt: for guests whose name we do not have.
# live: the day the film goes public on YouTube (5pm UK). The page shows it from 5.30pm that day by itself; no new build is needed.
# The picture is our own still, public/img/films/<k>.jpg. If public/films/<k>.mp4 exists, that short captioned clip plays on the site until the film is live.
# Quotes are the guest's own words, shortened with … where something is left out.
VIDEO_REVIEWS = [
 dict(k='lisa', name='Lisa', about='teaches meditation, Cornwall · May 2026', yt='30IWsajcEBk', live='2026-12-25', cat='vipassana', quote='Oh my god, it’s like my insides are sprinkled with gold.'),
 dict(k='kian', name='Kian', about='September 2025', yt='4QAK-Ci23kc', live='2026-12-27', cat='vipassana', quote='Oh god, how am I going to keep silent for this long?'),
 dict(k='vicky', name='Vicky', about='first Vipassana · May 2026', yt='CsnJbYTmE-o', live='2026-12-29', cat='vipassana', quote='The challenges are with the mind and getting through the practice.'),
 dict(k='tina', name='Tina', about='September 2025', yt='75zLGJzApSM', live='2027-01-04', cat='vipassana', quote='…you really can stop the overthinking and control your mind…'),
 dict(k='robin', name='Robin', about='very first Vipassana · May 2026', yt='I3yPKcpsD4Y', live='2027-01-02', cat='vipassana', quote='It’s all about just feeling the earth and finding the breath.'),
 dict(k='karl', name='Karl', about='16 years of practice · September 2026', yt='2bW3RunxlNM', live='2026-12-31', cat='vipassana', quote='It’s a wonderful combination to contract and expand within seven days of practice.'),
 dict(k='marco', name='Marco', about='first meditation retreat · September 2025', yt='KmNZ6DM5Irs', live='2027-01-06', cat='vipassana', quote='Put the phone away for a week… and just see what you find.'),
 dict(k='lauren', name='Lauren', about='September 2026', yt='STddaskLOPQ', live='2027-01-10', cat='vipassana', quote='No, be present, I’m here doing this now.'),
 dict(k='gina', name='Gina', about='September 2025', yt='-cazxBGum2k', live='2027-01-12', cat='vipassana', quote='I found this to be the missing key.'),
 dict(k='spim', name='Spim', about='September 2025', yt='t0JCPSlx9F8', live='2027-01-14', cat='vipassana', quote='All I wanted from a retreat was a river, we got that.'),
 dict(k='ali', name='Ali', about='third Vipassana here · September 2026', yt='zuE4MfYKpZc', live='2027-01-08', cat='vipassana', quote='They just make you feel so at home, so welcome.'),
 dict(k='conor', name='Conor', about='September 2025', yt='xfNdB10mpMc', live='2027-01-16', cat='vipassana', quote='I barely thought about my phone.'),
 dict(k='santos', name='Santos', about='May 2026', yt='L9cntbEBo4Q', live='2027-01-18', cat='vipassana', quote='Immensely satisfying as a reset from busy, busy life.'),
 dict(k='nicky', name='Nicky', about='from Jersey · May 2026', yt='ruepB5MZfnE', live='2027-01-20', cat='vipassana', quote='By far my most favourite.'),
 dict(k='kim', name='Kim', about='September 2025', yt='qfqANZzbsLQ', live='2027-01-22', cat='vipassana', quote='Experience the river and the trees here at Hardwick.'),
 dict(k='chrissie', name='Chrissie', about='Practice of Peace · 2026', yt='5gCeC4RNBlE', live='2026-12-26', cat='peace', quote='It will be the best thing you’ve ever done.'),
 dict(k='clare', name='Clare', about='Practice of Peace · 2026', yt='36tES3I2nq8', live='2026-12-30', cat='peace', quote='When I told my colleagues I was going to be quiet for three days they didn’t believe me.'),
 # Sharing circle films, filmed in the marquee at the end of the retreat. Only for this website: never put them on YouTube, so yt and live stay empty (Dmitry, 26th December 2026).
 dict(k='stubborn', name='A guest', about='sharing circle · May 2026', yt='', live='', cat='vipassana', quote='And then I just sat and I managed to sit for the entire session in one position…', label='a guest’s story about sitting still', alt='A guest speaking in the sharing circle at Hardwick Estate'),
 dict(k='avoiding', name='A guest', about='sharing circle · May 2026', yt='', live='', cat='vipassana', quote='For the past week, I’ve thoroughly enjoyed avoiding every single one of you.', label='a guest’s confession after a week of silence', alt='A guest speaking in the sharing circle at Hardwick Estate'),
 dict(k='silence', name='A guest', about='sharing circle · September 2026', yt='', live='', cat='vipassana', quote='The biggest challenge would have been the silence, but it hasn’t been. I loved it.', label='a guest’s story about the silence', alt='A guest speaking in the sharing circle at Hardwick Estate', inner=True),
 dict(k='tea', name='A guest', about='sharing circle · September 2026', yt='', live='', cat='vipassana', quote='But now that I’ve given it a go, I completely understand what she’s talking about.', label='a guest’s story about giving it a go', alt='A guest speaking in the sharing circle at Hardwick Estate', inner=True),
 dict(k='hearing', name='A guest', about='sharing circle · September 2026', yt='', live='', cat='vipassana', quote='…oh my goodness, I never knew hearing could be so good.', label='a guest’s story about hearing', alt='A guest speaking in the sharing circle at Hardwick Estate', inner=True),
 dict(k='cement', name='A guest', about='second retreat here · May 2026', yt='', live='', cat='vipassana', quote='I’d just put this heavy bag of stories and attachments down.', label='a guest’s story about the bag of cement', alt='A guest speaking in the sharing circle at Hardwick Estate', inner=True),
 # Sarah goes to YouTube; live is the planned day, used once yt is filled in.
 dict(k='sarah', name='Sarah', about='Practice of Peace · August 2026', yt='', live='2027-01-31', cat='peace', quote='My belly is happy and my heart is full.', alt='Sarah, filmed at home after the retreat'),
]
