import urllib.request
import re

url = "https://gr-studios-platform-test-1037539848639.us-east1.run.app/"
req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
try:
    with urllib.request.urlopen(req) as resp:
        html = resp.read().decode("utf-8", errors="ignore")
        print("HTML length:", len(html))
        scripts = re.findall(r'src=["\']([^"\']+)["\']', html)
        print("Found scripts:", scripts)
        
        # Download scripts and check for fetch/axios API URLs
        for s in scripts:
            s_url = s if s.startswith("http") else url.rstrip("/") + ("/" + s.lstrip("/"))
            print(f"\nFetching script: {s_url}")
            try:
                s_req = urllib.request.Request(s_url, headers={"User-Agent": "Mozilla/5.0"})
                with urllib.request.urlopen(s_req) as s_resp:
                    js = s_resp.read().decode("utf-8", errors="ignore")
                    print(f"JS length: {len(js)}")
                    apis = re.findall(r'["\'](/api/[^"\']+)["\']', js)
                    print("Found API routes:", set(apis))
                    routes = re.findall(r'["\'](/[^"\']+)["\']', js)
                    music_routes = [r for r in set(routes) if any(k in r for k in ["music", "feed", "track", "album", "api", "auth", "user"])]
                    print("Found music-related routes:", music_routes[:30])
            except Exception as e:
                print(f"Error fetching {s_url}: {e}")
except Exception as e:
    print(f"Error fetching index: {e}")
