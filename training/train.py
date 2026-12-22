"""Validate the input, split on normalized requests and export sparse models."""
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.feature_extraction.text import TfidfVectorizer
from pathlib import Path
from collections import Counter
import re,json,hashlib
import argparse
parser = argparse.ArgumentParser(description='Train both BriefReady classifiers from an Adaption Labs export.')
parser.add_argument('dataset', type=Path)
parser.add_argument('--write-holdout', action='store_true', help='Save a temporary local evaluation file with raw examples.')
args = parser.parse_args()
data = json.loads(args.dataset.read_text(encoding='utf-8-sig'))
categories = ['Software','Design','Video','Marketing','Writing','Photography','Architecture','E-commerce','Events','Animation','General']
kinds = 'deliverable feature constraint date responsibility other excluded future unclear'.split()
stats=Counter()
def unpack(row):
    def load(s):
        s=s.strip()
        if s.startswith("“") and s.endswith("”"):s=s[1:-1]
        if s.startswith('''```''') and s.endswith('''```'''):
            s=s.split('\n',1)[1][:-3].strip()
            stats['fences']+=1
        return json.loads(s)
    c=load(row['enhanced_prompt'])
    labels=load(row['enhanced_completion'])
    if not isinstance(c,list) or not c or not all(type(t)==dict and t.get('clause')==i and type(t.get('text'))==str and t['text'].strip() for i,t in enumerate(c)):raise ValueError('clauses')
    if type(labels)!=dict or set(labels)!= {'candidates'} or not 1<=len(labels['candidates'])<=48:raise ValueError('shape')
    values=labels['candidates']
    for t in values:
        if type(t)!=dict or set(t)!={'quote','kind','industry','clause'}:raise ValueError('candidate')
        if type(t['clause'])!=int or not 0<=t['clause']<len(c):raise ValueError('index')
        quote=t['quote']
        if not isinstance(quote,str) or not quote.strip() or len(quote)>500 or c[t['clause']]['text'].count(quote)!=1:raise ValueError('evidence')
        if t['kind'] not in kinds or t['industry'] not in categories:raise ValueError('label')
    return [t['text'] for t in c],values
rows=[]
seen=set()
for row in data:
    try:clauses,labels=unpack(row)
    except (ValueError,TypeError,KeyError,IndexError) as exc:
        stats['rejected '+('parse' if isinstance(exc,json.JSONDecodeError) else str(exc)[:20])]+=1
        continue
    key=' '.join(' '.join(clauses).casefold().split())
    if key in seen:stats['dup']+=1;continue
    seen.add(key)
    rows.append((hashlib.sha256(key.encode()).hexdigest(),clauses,labels))
rows.sort()
test=rows[:len(rows)//5];train=rows[len(test):]
def domain(labels):
    types=[a['industry'] for a in labels if a['kind'] in ('feature','deliverable') and a['industry']!='General']
    return Counter(types or [a['industry'] for a in labels]).most_common(1)[0][0]
def fragments(rows):
    for _,clauses,labels in rows:
        for i,c in enumerate(clauses):
            anns=[x for x in labels if x['clause']==i]
            tag={x['kind'] for x in anns}
            if not tag:yield c,'other';continue
            if len(tag)==1:yield c,anns[0]['kind']
            elif 'excluded' in tag:yield c,'excluded'
            elif 'future' in tag:yield c,'future'
            elif 'unclear' in tag:yield c,'unclear'
            elif 'responsibility' in tag:yield c,'responsibility'
            elif 'deliverable' in tag:yield c,'deliverable'
            elif 'feature' in tag:yield c,'feature'
            else:yield c,'constraint'






def tokens(text):
    words=re.findall(r"[a-z]+|[0-9]+|₹|\$|\?",text.lower())
    words=['#' if w.isdigit() else w for w in words]
    return words+[a+' '+b for a,b in zip(words,words[1:])]
def examples(dataset,task):
    if task=='industry':return [(' '.join(c),domain(l)) for _,c,l in dataset]
    return list(fragments(dataset))
def trainModel(dataset,task):
    training=examples(dataset,task)
    industry=task=='industry'
    if industry:
        for _,c,l in dataset:
            for a in l:
                if a['kind'] in ('deliverable','feature','responsibility'):
                    training.append((a['quote'],a['industry']))
    sentences,labels=zip(*training)
    model=LogisticRegression(C=25 if industry else 10,max_iter=350,random_state=47,solver='lbfgs')
    # Learn the most discriminative vocabulary on the training set only.
    vector=TfidfVectorizer(analyzer=tokens,binary=True,min_df=4 if industry else 5)
    X=vector.fit_transform(sentences)
    model.fit(X,labels)
    selected=np.max(model.coef_,axis=0)
    indices=np.argsort(-selected,kind='stable')[:1050 if industry else 950]
    selectedWords=sorted(str(vector.get_feature_names_out()[i]) for i in indices)
    vector=TfidfVectorizer(analyzer=tokens,binary=True,vocabulary=selectedWords)
    X=vector.fit_transform(sentences)
    model.fit(X,labels)
    matrix=model.coef_.copy()
    matrix[np.abs(matrix)<(1.1 if industry else 1.15)]=0
    model.coef_=np.round(matrix,3)
    model.intercept_=np.round(model.intercept_,3)
    vector.idf_=np.round(vector.idf_,3)
    return vector,model
def export(task,vec,model):
    weights=[]
    for k,idf,col in zip(vec.get_feature_names_out(),vec.idf_,model.coef_.T):
        if not np.any(col): continue
        weights.append([str(k),round(float(idf)*1000)]+[x for i,c in enumerate(col) if c for x in (i,round(float(c)*1000))])
    payload=[list(map(str,model.classes_)),[round(float(c)*1000) for c in model.intercept_],weights]
    print(task,len(weights),'features',len(json.dumps(payload)),'bytes')
    return payload
def save(path,models):
    with open(path,'w',encoding='utf-8') as f:
        print('// Learned from verified examples. Values in thousandths. Each row is a token, IDF, then sparse pairs of class index and weight.',file=f)
        print("export type Weights = [string[], number[], [string, ...number[]][]];",file=f)
        for task,(keys,bias,weights) in models.items():
            print('export const '+task+'Weights: Weights = [',file=f)
            print('  '+repr(keys)+',\n  '+repr(bias)+',\n  [',file=f)
            for row in weights:print('    '+repr(row)+',',file=f)
            print('  ],\n];',file=f)

if __name__ == '__main__':
    print('Rows', len(data), 'valid', len(rows), 'train', len(train), 'holdout', len(test), stats)
    if len(train) < 2:
        raise ValueError('Provide a full instruction export with multiple labels.')
    models = {}
    for task in ['industry', 'kind']:
        vec, model = trainModel(train, task)
        models[task] = export(task, vec, model)
    root = Path(__file__).resolve().parents[1]
    dest = root / 'backend' / 'server'
    import tempfile
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp) / 'weights.ts'
        save(path, models)
        text = path.read_text(encoding='utf-8')
    index = text.index('export const kindWeights')
    (dest / 'weights.ts').write_text(text[:index], encoding='utf-8')
    (dest / 'kindWeights.ts').write_text("import type { Weights } from './weights';\n" + text[index:], encoding='utf-8')
    if args.write_holdout:
        examples_for_test = [dict(original='\n'.join(c), labels=l, domain=domain(l), clauses=c) for _, c, l in test]
        (root / '.heldout.json').write_text(json.dumps(examples_for_test, ensure_ascii=False), encoding='utf-8')
