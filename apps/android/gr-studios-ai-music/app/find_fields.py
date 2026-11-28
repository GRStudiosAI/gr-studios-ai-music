import re
import glob

files = ["/app/music_web_bundle.js"] + glob.glob("/app/*.js")

for fpath in files:
    with open(fpath, "r", encoding="utf-8", errors="ignore") as f:
        content = f.read()
        
    # Search for field assignments or destructured properties related to posts/tracks/albums
    posts_fields = re.findall(r'posts[^\n]{0,100}', content)
    tracks_fields = re.findall(r'tracks[^\n]{0,100}', content)
    albums_fields = re.findall(r'albums[^\n]{0,100}', content)
    
    if posts_fields:
        print(f"\n--- Posts references in {fpath} ---")
        for p in posts_fields[:5]:
            print("  ", p.strip()[:120])
            
    if tracks_fields:
        print(f"\n--- Tracks references in {fpath} ---")
        for t in tracks_fields[:5]:
            print("  ", t.strip()[:120])
