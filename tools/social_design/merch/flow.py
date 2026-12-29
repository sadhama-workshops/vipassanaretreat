import math
# The thunder flower in the middle. Brush waves either side, thick in the belly and thin at the turn, like the two strokes of the Natural Flow logo.
PHI=1.618
def wave(sgn,phase,amp,thick,L=250,x0=64):
  n=120;up=[];dn=[]
  for i in range(n+1):
    u=i/n;x=x0+L*u;env=(1-u)**.618;a=phase+u*2*math.pi*2
    y=amp*env*math.sin(a)*math.sin(math.pi/2*min(1,u*3.2))
    w=thick*(1-u)**.8*(.42+.58*math.sin(a)**2)*(.3+.7*math.sin(math.pi/2*min(1,u*5)))/2
    up.append((sgn*x,sgn*(y-w)));dn.append((sgn*x,sgn*(y+w)))
  p=up+dn[::-1]
  return '<path d="M'+' L'.join(f'{x:.1f},{y:.1f}' for x,y in p)+'Z" fill="currentColor"/>'
# the centre is the thunder flower from the approved designs (symbols.json, 'thunder'); Dmitry chose it over the Flower of Life, 29th December 2026
import json,os,re
T=re.search(r'<g.*</g>',json.load(open(os.path.dirname(os.path.abspath(__file__))+'/symbols.json'))['thunder'],re.S)[0]
g=f'<g transform="scale(.66) translate(-100 -100)">{T}</g>'
for s in(1,-1): g+=wave(s,0,21,8)+wave(s,math.pi,13,5)
svg=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-350 -55 700 110" width="700" height="110" aria-hidden="true">{g}</svg>'
open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/flow.svg','w').write(svg)
