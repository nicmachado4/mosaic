import json,pickle,numpy as np
from fastembed import TextEmbedding
import umap
items=json.load(open('/tmp/items.json'))
def doc(i):
    return f"{i['title']}. {i['what']}. {i['note']} {i['why']} Technique: {i['tool']}. Idea: {i['idea']}. Tags: {i['tags']}."
docs=[doc(i) for i in items]
m=TextEmbedding('BAAI/bge-small-en-v1.5')
E=np.array(list(m.embed(docs)),dtype=np.float32); E/=np.linalg.norm(E,axis=1,keepdims=True)
C=E@E.T
RW={'same-technique':0.9,'same-feeling':0.9,'same-idea':0.8,'idea-extends':1.0}
idx={i['id']:k for k,i in enumerate(items)}
S=C.copy(); bonus=0.10
rel={}
for it in items:
    for o,t in it['rel']:
        a,b=idx[it['id']],idx[o]; rel[(min(a,b),max(a,b))]=t
for (a,b),t in rel.items():
    S[a,b]=S[b,a]=min(1.0,C[a,b]+bonus*RW[t])
n=len(items)
iu=np.triu_indices(n,1); print('cos pct',np.percentile(C[iu],[5,25,50,75,95]).round(3))
reducer=umap.UMAP(n_components=2,n_neighbors=8,min_dist=0.6,spread=1.5,metric='cosine',random_state=42,n_epochs=500)
X=reducer.fit_transform(E)
pickle.dump(reducer,open('/downloads/inspo-text/umap_model.pkl','wb'))
lo,hi=X.min(0),X.max(0); P=(X-lo)/(hi-lo)
K=4; THR=float(np.percentile(S[iu],55))
ed={}
nb={}
for a in range(n):
    order=[b for b in np.argsort(-S[a]) if b!=a]
    nb[items[a]['id']]=[[items[b]['id'],round(float(S[a,b]),3)] for b in order[:5]]
    for b in order[:K]:
        if S[a,b]>=THR: ed[(min(a,b),max(a,b))]=0
for k in rel: ed[k]=1
edges=[[int(a),int(b),round(float(S[a,b]),3),ed[(a,b)]] for (a,b) in sorted(ed)]
print('thr',round(THR,3),'edges',len(edges),'cross',sum(1 for a,b,s,k in edges if items[a]['cluster']!=items[b]['cluster']),'rel',len(rel))
json.dump(dict(edges=edges,nbrs=nb,pos=[[round(float(x),4),round(float(y),4)] for x,y in P],thr=THR),open('/tmp/sim.json','w'))
json.dump(dict(model='BAAI/bge-small-en-v1.5',dim=int(E.shape[1]),ids=[i['id'] for i in items],vectors=[[round(float(v),4) for v in row] for row in E],umap=dict(n_neighbors=8,min_dist=0.6,spread=1.5,metric='cosine',random_state=42),coords=[[round(float(x),4),round(float(y),4)] for x,y in P]),open('/downloads/inspo-text/inspiration-embeddings.json','w'))
for k in (3,5,14,24,29): print(items[k]['id'],nb[items[k]['id']][:4])
