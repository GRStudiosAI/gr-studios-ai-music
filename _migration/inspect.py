import os,re,json,hashlib,base64
from pathlib import Path
R=Path(r'\\?\D:\Projects\Websites\music\website');O=R/'_migration'
files=[];findings=[];apis=[];hosts={};routes=[];collections={};imports=[];stack=[R]
while stack:
 d=stack.pop()
 for p in d.iterdir():
  st=p.stat(follow_symlinks=False)
  if st.st_file_attributes&1024:continue
  if p.is_dir():
   if p.name not in {'node_modules','.git','dist','build','_migration'}:stack.append(p)
   continue
  rel=str(p.relative_to(R));raw=p.read_bytes()
  files.append({'file':rel,'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()})
  if p.suffix not in {'.ts','.tsx','.js','.css','.html','.json','.md','.xml','.txt'} or len(raw)>4_000_000:continue
  t=raw.decode('utf-8',errors='replace')
  for m in re.finditer(r'https?://([a-z0-9.-]+)',t,re.I):
   if any(x in m[1] for x in ['grstudios','run.app','supabase.co','firebasestorage']):hosts.setdefault(m[1],set()).add(rel)
  for m in re.finditer(r"['\"](/api/[^'\"\n]+)['\"]",t):apis.append({'file':rel,'line':t.count('\n',0,m.start())+1,'path':m[1]})
  for m in re.finditer(r'\bmemberApi\(\s*[\'"]([^\'"]+)[\'"]',t):apis.append({'file':rel,'line':t.count('\n',0,m.start())+1,'path':'/api/member/'+m[1]})
  for m in re.finditer(r'\b(?:collection|doc)\(db,\s*[\'"]([^\'"]+)[\'"]',t):collections.setdefault(m[1],set()).add(rel)
  for m in re.finditer(r'<Route\s+path="([^"]+)"',t):routes.append(m[1])
  for m in re.finditer(r'from\s*[\'"]([^\'"]+)[\'"]',t):
   if m[1].startswith('../..'):imports.append({'file':rel,'module':m[1],'outside_reference':'packages/' in m[1]})
  for category,pat in [('private key',r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),('Stripe private key',r'\b(?:sk_live|sk_test|rk_live)_[A-Za-z0-9]{24,}\b'),('AWS credential',r'\bAKIA[A-Z0-9]{16}\b'),('database credential URI',r'(?:mongodb(?:\+srv)?|postgres(?:ql)?|redis)://[^\s\'"]+:[^\s\'"]+@')]:
   for m in re.finditer(pat,t):findings.append({'file':rel,'line':t.count('\n',0,m.start())+1,'category':category})
  for m in re.finditer(r'eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+',t):
   try:
    b=m[0].split('.')[1];j=json.loads(base64.urlsafe_b64decode(b+'='*(-len(b)%4)))
    if j.get('role')=='service_role':findings.append({'file':rel,'line':t.count('\n',0,m.start())+1,'category':'Supabase private service-role token'})
   except Exception:pass
result={'files':files,'routes':sorted(set(routes)),'api_connections':apis,
 'official_host_evidence':{k:sorted(v) for k,v in hosts.items()},
 'firestore_collections':{k:sorted(v) for k,v in collections.items()},
 'outside_import_references_not_followed':imports,'credential_findings':findings,'server_ts_present':(R/'server.ts').exists()}
(O/'source-inventory.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'files':len(files),'routes':len(set(routes)),'api_references':len(apis),'collections':sorted(collections),'credential_findings':findings,'server_ts_present':result['server_ts_present'],'domains':sorted(hosts)},indent=2))
