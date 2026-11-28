import re

with open("/app/music_web_bundle.js", "r", encoding="utf-8", errors="ignore") as f:
    code = f.read()

# Search for object properties in Firestore documents mapping
props = set(re.findall(r'([a-zA-Z0-9_]+)\s*:\s*(?:doc|data|snapshot|item|docData|post|track|album)\.([a-zA-Z0-9_]+)', code))
print("Document property mappings:", list(props)[:30])

# Search for snippet containing 'collection(' or 'getDocs('
snippets = re.findall(r'.{0,100}(?:getDocs|onSnapshot|collection|addDoc|setDoc).{0,100}', code)
print("\nFirestore operations:")
for s in set(snippets[:15]):
    print("  ", s.strip())
