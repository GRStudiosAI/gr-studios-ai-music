from pathlib import Path
import re, json, html, shutil
ROOT=Path('D:/Projects/Websites/music/website')
def write(name, text):
    p=ROOT/name;p.parent.mkdir(parents=True,exist_ok=True);p.write_text(text,encoding='utf-8')
for name in ('terms','privacy','refund'):
    source=ROOT/'src/content'/('music-'+name+'.txt')
    write('data/policies/'+name+'.txt',source.read_text(encoding='utf-8'))
# Preserve complete literal policy wording, headings, and list text. Dynamic
# protocol labels in the existing JSX arrays are included as literal labels.
for name,source in [('dmca','DMCAPolicy'),('aup','AcceptableUsePolicy'),('copyright','CopyrightPage')]:
    text=(ROOT/'src/pages'/(source+'.tsx')).read_text(encoding='utf-8')
    text=text[text.find('return ('):]
    text=re.sub(r'\{/\*.*?\*/\}','',text,flags=re.S)
    blocks=[]
    for m in re.finditer(r'<(h[1-6]|p|li)\b[^>]*>(.*?)</\1>',text,re.S):
        value=re.sub(r'<[^>]*>',' ',m.group(2))
        value=re.sub(r'\{[^{}]*\}','',value)
        value=html.unescape(re.sub(r'\s+',' ',value)).strip()
        if value:blocks.append(value)
    for m in re.finditer(r'\{\[\s*(.*?)\s*\]\.map',text,re.S):
        blocks.append(', '.join(re.findall(r'"([^"]+)"',m.group(1))))
    write('data/policies/'+name+'.txt','\n\n'.join(blocks)+'\n')
# Static placeholder pages remain honest about their existing availability.
info={}
for source in ('Developers','Jobs','Newsroom'):
    text=(ROOT/'src/pages'/(source+'.tsx')).read_text(encoding='utf-8')
    info[source.lower()]={key:html.unescape(re.search(key+r'="([^"]*)"',text).group(1)) for key in ('title','description')}
write('data/information.json',json.dumps(info,indent=2))
# Promote existing public assets to the deployment root without overwriting.
copies=[]
for source in (ROOT/'public').rglob('*'):
    if not source.is_file() or source.is_symlink():continue
    relative=source.relative_to(ROOT/'public')
    if relative.parts[0]=='native':continue
    target=ROOT/relative
    target.parent.mkdir(parents=True,exist_ok=True)
    if target.exists():
        if target.read_bytes()!=source.read_bytes():raise RuntimeError('Asset conflict: '+str(relative))
    else:shutil.copy2(source,target)
    copies.append(relative.as_posix())
write('_migration/promoted-assets.json',json.dumps(copies,indent=2))
# Correct profile media upload to the exact preexisting data-URL contract.
p=ROOT/'js/pages/profile.js';s=p.read_text(encoding='utf-8')
s=s.replace("String(reader.result).split(',')[1]","String(reader.result)")
s=s.replace("await memberApi('images',{purpose,mimeType:file.type,dataBase64})","await json('/api/upload-media',{dataBase64,filename:file.name,mimeType:file.type,folder:purpose==='avatar'?'avatars':'banners',userId:id},true)")
p.write_text(s,encoding='utf-8')
print('Published policy text and existing public assets prepared; source media and credential values not printed.')
