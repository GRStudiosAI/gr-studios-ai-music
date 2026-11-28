import urllib.request
import re

base_url = "https://gr-studios-platform-test-1037539848639.us-east1.run.app/apps/music/"

with open("/app/music_web_bundle.js", "r", encoding="utf-8", errors="ignore") as f:
    code = f.read()

chunks = re.findall(r'assets/[a-zA-Z0-9_\-]+\.js', code)
unique_chunks = set(chunks)
print("Found chunks:", len(unique_chunks), unique_chunks)

for chunk in unique_chunks:
    url = base_url + chunk
    print(f"\n--- Downloading {chunk} ---")
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req) as resp:
            js = resp.read().decode("utf-8", errors="ignore")
            print(f"Size: {len(js)}")
            
            # Search for collections, routes, urls, endpoints
            cols = re.findall(r'["\']([a-zA-Z0-9_\-]+)["\']', js)
            routes = re.findall(r'["\'](/api/[^"\']+)["\']', js)
            urls = re.findall(r'https?://[^\s"\']+', js)
            print("  API routes:", set(routes))
            print("  URLs:", set(urls)[:10])
            
            # Save chunk locally for searching
            chunk_filename = chunk.replace("assets/", "")
            with open(f"/app/{chunk_filename}", "w", encoding="utf-8") as out:
                out.write(js)
    except Exception as e:
        print(f"Error: {e}")
