from forecast import *
def inputs(history,start):
    sequence=[history[start-i*900] for i in range(17)]
    returns=np.diff(np.log(sequence[::-1]))*1000
    scale=max(.25,float(np.std(returns)))
    return [.5,1.,0.,*np.clip([returns[-1]/scale,returns[-4:].sum()/(2*scale),returns.sum()/(4*scale)],-3,3).tolist()]
def build():
    data=json.loads((HERE/'strikes.json').read_text());history={};rows=[]
    split=json.loads((HERE/'results.json').read_text())['test_start']
    for t,k,y,end in data:
        history[t]=k
        try:rows.append(dict(x=inputs(history,t),start=t,y=y,settled=end))
        except KeyError:continue
    beta=fit([r for r in rows if r['settled']<split])
    test=[r for r in rows if r['start']>=split]
    values=[predict(r['x'],beta) for r in test]
    out=dict(beta=beta,opening=metrics(test,values),neutral=metrics(test,[.5]*len(test)),calls=sum(abs(p-.5)>=.15 for p in values))
    (HERE/'opening.json').write_text(json.dumps(out,indent=2));print(out)
if __name__=='__main__':build()
