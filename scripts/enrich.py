import json,re
CL={
'play':('Play','Things that respond to a touch, a click or a gesture and reward it.'),
'handmade':('Handmade','Hand-drawn, paper, crayon and sketchbook looks, even when built with code.'),
'pixel':('Pixel worlds','Pixel art and isometric scenes, small games and tiny living places.'),
'render':('Light and render','3D, shader and rendered scenes where light, fog or material is the subject.'),
'keepsakes':('Keepsakes','Made to be given or kept: gifts, memories, places and people.'),
'archives':('Archives and explainers','Collections, history and take-apart explainers you learn from by poking.'),
'sites':('Sites with a voice','Websites and portfolios with their own identity, type and point of view.'),
}
A={ # id: (primary, secondary list)
'littlewild':('play',['keepsakes']),'nook':('handmade',['play']),'bloops':('play',['render']),'peel':('play',['keepsakes']),
'snowglobes':('keepsakes',['render']),'dood':('handmade',['keepsakes']),'sketchbook':('handmade',['play']),'photobouquet':('keepsakes',['handmade']),
'trackpad':('play',[]),'waterlilies':('handmade',['render']),'cottage':('render',['handmade']),'button':('pixel',['play']),
'fog':('render',[]),'forum':('pixel',['archives']),'firstgame':('pixel',['play']),'skeleton':('pixel',['play']),
'candy':('archives',['sites']),'travelsketch':('handmade',['keepsakes']),'ogvideo':('sites',['play']),'colors':('handmade',['render']),
'watch':('archives',['render']),'shopscene':('sites',['play']),'astra':('render',['sites']),'neelhome':('sites',['keepsakes']),
'rug':('play',['handmade']),'coleblobs':('sites',['handmade']),'loveletter':('keepsakes',['handmade']),'nijimu':('keepsakes',['sites']),
'unfolding':('handmade',['play']),'parade':('archives',['sites']),
'idea-places':('keepsakes',['handmade']),'idea-doodle':('handmade',['keepsakes']),
}
REL=[('idea-places','idea-doodle','idea-extends'),('dood','idea-doodle','same-technique'),('snowglobes','idea-doodle','same-feeling'),
('neelhome','idea-places','same-idea'),('photobouquet','littlewild','same-technique'),('nook','sketchbook','same-feeling'),
('waterlilies','sketchbook','same-feeling'),('forum','firstgame','same-technique'),('button','firstgame','same-technique'),
('skeleton','firstgame','same-technique'),('candy','parade','same-idea'),('forum','parade','same-idea'),('watch','unfolding','same-idea'),
('peel','littlewild','same-idea'),('trackpad','rug','same-technique'),('fog','astra','same-technique'),('travelsketch','dood','same-idea')]
items=json.load(open('/tmp/items.json'))
ids={i['id'] for i in items}
for i in items:
    p,s=A[i['id']]; i['cluster']=p; i['also']=s
    if i['section']=='ideas': i['alt']='Text card for the idea. No picture yet.'
    else:
        n=i['note'].split('. ')[0].rstrip('.')
        i['alt']=f"Screenshot from the post: {n}."
    i['rel']=[[b if a==i['id'] else a,t] for a,b,t in REL if i['id'] in (a,b)]
for a,b,t in REL: assert a in ids and b in ids,(a,b)
json.dump(items,open('/tmp/items.json','w'),indent=1)
json.dump({k:list(v) for k,v in CL.items()},open('/tmp/clusters.json','w'),indent=1)
