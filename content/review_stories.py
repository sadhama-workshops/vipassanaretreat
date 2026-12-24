# The guest lines we show large on /testimonials/ and on the home page.
# Every line must be the guest's own words, exactly as in reviews.json: the build stops if one is not.

# (heading, one line from us, photo, large quote, two smaller quotes); quotes are (name, line)
STORIES = [
 ('Before: “Can I really do this?”', 'Most people arrive with a few nerves. These guests did too.', 'fb-belltents',
  ('Isabella H.', 'Wasn\'t sure I could manage seven days of silence and meditation but the retreat is done in a way that it never felt too much.'),
  [('Gerry H.', 'My concerns quickly dissolved as the manner in which this is set out brought me a sense of comfort and trust in the people and the experience as it unfolded.'),
   ('Rael T.', 'When I signed up for this, I didn\'t look into what the itinerary was. If I did, I might not have gone through with it. I am glad I didn\'t, as I had a truly transformational experience')]),
 ('The silence, and the phone in a drawer', 'What happens when nobody needs an answer from you for a week.', 'fb-river-shawl',
  ('Claire L.', 'It was a real weight off my shoulders when I handed my phone in. I quickly learnt to see through my eyes rather than through the lens.'),
  [('Richard S.', 'I\'d never understood the concept of connecting with nature until then, but you end up plugging into all of the sounds of the animals and flow of the land around you'),
   ('Elise S.', 'The peace of being without a phone was amazing and gave me a proper reset.')]),
 ('The practice and the teaching', 'It is real work, and you are shown how, one step each day.', 'fb-talk-meadow',
  ('John M.', 'Dmitry is an excellent teacher and it is clear that he lives what he teaches. The authenticity is obvious.'),
  [('Tony P.', 'They made a path but you have to walk it.'),
   ('Estela S.', 'Even as a beginner in meditation, the guidance, kindness, and support I received throughout the retreat helped me feel grounded and never lost.')]),
 ('The river, the oaks and Karen’s food', 'The land does part of the teaching. So does lunch.', 'karen-chef',
  ('Simon T.', 'Nature gently holds you as you are guided through your practice. Bliss.'),
  [('Caroline W.', 'I felt at peace and welcomed the opportunity to sit and walk in silence (I was even joined by a butterfly at one point).'),
   ('Tina B.', 'the Ayurvedic food from Karen was nourishing and delicious')]),
 ('Going home', 'What stayed with them afterwards.', 'fb-meal-laughter',
  ('Nicola', 'After spending a week here my mind and body feel calm and clear and I feel more confident and settled in daily life.'),
  [('Jess G.', 'Since the retreat I\'ve looked at my diet in a completely different way, I\'ve stopped wearing my smart watch, I charge my phone away from my bedroom.'),
   ('Sahra W.', 'It has helped me to let go and make peace with a lot of things.')]),
]

# three lines on the home page
HOME = [('Before', 'Isabella H.', STORIES[0][3][1]), ('During', 'Claire L.', STORIES[1][3][1]), ('After', 'Nicola', STORIES[4][3][1])]

# filter buttons: (key, label, words to look for)
TOPICS = [
 ('first', 'My first retreat', r'first (retreat|time|foray|type of retreat|silent)|beginner|newbie|never (done|having done|had done)|had never'),
 ('silence', 'Silence and phones', r'silen|phone|offline|digital'),
 ('teaching', 'The teaching', r'teach|guidance|dh?arma|instruction'),
 ('food', 'The food', r'food|meal|cook|cuisine'),
 ('nature', 'River and nature', r'river|nature|oak|meadow|forest|swim'),
 ('after', 'What stayed', r'life[- ]chang|changed|transform|since (the retreat|I returned)|daily (life|meditation)|every day life|at home'),
]

# opening line shown large on a review's own card: (name, date) -> the guest's words
PULLS = {
 ('Paula R.', 'Sep 20, 2026'): 'a truly unique experience',
 ('Benedetta V.', 'Sep 16, 2026'): 'you have nurtured us all greatly!',
 ('Gerry H.', 'Sep 15, 2026'): 'Best money I have ever spent.',
 ('Alison S.', 'Sep 15, 2026'): 'My third visit has proved to be just as amazing',
 ('Claire L.', 'Sep 15, 2026'): 'Even in the silence there was a feeling of connection.',
 ('John M.', 'Sep 15, 2026'): 'The authenticity is obvious.',
 ('Isabella H.', 'Sep 15, 2026'): 'it never felt too much',
 ('Charlie H.', 'Sep 12, 2026'): 'there’s enough space within it to make it your own',
 ('Robyn K.', 'Sep 10, 2026'): 'A perfect space of quiet and tranquility',
 ('Timothy F.', 'Sep 09, 2026'): 'had a great time in my own thoughts',
 ('James L.', 'Sep 09, 2026'): 'amazing sunsets shining through the tent as you meditate',
 ('Richard S.', 'Sep 09, 2026'): 'the bond you create with others even without engaging with them was truly special',
 ('Ms A.', 'Sep 08, 2026'): 'What the world needs now',
 ('Julie P.', 'Sep 08, 2026'): 'Vipassana retreat is no vacation.',
 ('Lucy P.', 'Sep 08, 2026'): 'A place of purity.',
 ('Ann H.', 'Sep 03, 2026'): 'the peace and stillness of silence',
 ('Karen S.', 'Sep 03, 2026'): 'I feel the teachings will stay with me for a lifetime.',
 ('Tracy E.', 'Sep 03, 2026'): 'I wish I could have stayed longer',
 ('Louise H.', 'Sep 02, 2026'): 'This was one of the highlights of my life.',
 ('Eva R.', 'Sep 02, 2026'): 'Early morning two kingfishers flew by on their breakfast hunt.',
 ('Cameron P.', 'Sep 02, 2026'): 'I left feeling calmer, clearer and far more present.',
 ('Eleanor H.', 'Sep 02, 2026'): 'such a relief not having to talk to people but still being with them',
 ('Caroline W.', 'Jun 14, 2026'): 'A taste of blissful contentment.',
 ('Estela S.', 'Jun 11, 2026'): 'helped me feel grounded and never lost',
 ('Elise S.', 'Jun 09, 2026'): 'The peace of being without a phone was amazing',
 ('Will D.', 'Jun 04, 2026'): 'his sense of humour and wisdom really shines through',
 ('Robyn K.', 'Jun 03, 2026'): 'A ultra marathon of the mind and body!',
 ('April D.', 'Jun 03, 2026'): 'I felt deeply held, supported, and safe.',
 ('Tony P.', 'Jun 03, 2026'): 'They made a path but you have to walk it.',
 ('Tina B.', 'Sep 23, 2025'): 'One of the most profound times of my life',
 ('Simon T.', 'Sep 22, 2025'): 'Nature gently holds you as you are guided through your practice.',
 ('Claire L.', 'Sep 14, 2025'): 'I quickly learnt to see through my eyes rather than through the lens.',
 ('Ms A.', 'Sep 12, 2025'): 'the chatter in your brain starts to calm',
 ('Sahra W.', 'Jun 10, 2025'): 'It has helped me to let go and make peace with a lot of things.',
 ('Rael T.', 'Jun 04, 2025'): 'I have not stopped talking about this since I returned',
 ('Dawid K.', 'Jun 19, 2024'): 'you can feel their love every single day of a retreat',
}
