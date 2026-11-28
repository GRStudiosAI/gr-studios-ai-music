import re

with open("/app/music_web_bundle.js", "r", encoding="utf-8", errors="ignore") as f:
    code = f.read()

print("Bundle size:", len(code))

# 1. Search for Firestore collection references
collection_matches = re.findall(r'collection\s*\(\s*[^,]+,\s*["\']([^"\']+)["\']', code)
print("\n--- Firestore Collections ---")
print(set(collection_matches))

# 2. Search for Firestore database ID or config
firestore_configs = re.findall(r'apiKey\s*:\s*["\']([^"\']+)["\']', code)
print("\n--- Firebase API Keys ---")
print(set(firestore_configs))

database_ids = re.findall(r'databaseId\s*:\s*["\']([^"\']+)["\']', code)
print("\n--- Firestore Database IDs ---")
print(set(database_ids))

# 3. Search for API routes (/api/...)
api_routes = re.findall(r'["\'](/api/[^"\']+)["\']', code)
print("\n--- API Routes in Bundle ---")
print(set(api_routes))

# 4. Search for Firestore document paths or queries
doc_paths = re.findall(r'doc\s*\(\s*[^,]+,\s*["\']([^"\']+)["\']', code)
print("\n--- Firestore Doc Paths ---")
print(set(doc_paths))

# 5. Search for string occurrences of catalog, tracks, feed, posts, music
feed_snippets = re.findall(r'.{0,50}(?:feed|posts|catalog|tracks|albums).{0,50}', code, re.IGNORECASE)
print("\n--- Sample Feed/Catalog Snippets (first 10) ---")
for s in feed_snippets[:10]:
    print("  ", s.strip())
