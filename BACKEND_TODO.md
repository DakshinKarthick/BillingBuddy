module 1:
update GST Info, purchasing cost, estimated option default
module 2:
3. 🌐 Web Version Shows Old Version on Other PC — Browser Cache
This is 100% browser caching, not a server issue. Here's exactly what happens:

Server PC: You rebuild & restart the JAR → new index.html + new JS chunks are served
Other PC:  Browser previously loaded index.html and cached it with the old JS file names
           → It still loads the old cached JS, so the UI looks old
Why Vite makes this worse: In vite build, JS/CSS files get content-hashed names like main-Dq83kX.js. The browser caches main-Ab12cd.js forever. But the new build produces main-Dq83kX.js. The browser only asks for index.html again, sees the new script tag, and loads the new chunk.

The issue: If the browser has aggressively cached index.html itself, it never even sees the new script tag.

Fix options:

Hard refresh on the other PC: Ctrl + Shift + R or Ctrl + F5 — this forces a fresh load. This should be near-instant.
Better fix (server-side): Add a no-cache header for index.html in Spring Boot. I can add this to prevent index.html from ever being cached:
java
// In a WebMvcConfigurer, set no-cache for index.html specifically
response.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
The JS/CSS assets (with hash names) can stay cached forever — that's fine and fast. Only index.html must never be cached.

4. 🔄 DB Changes from Web PC Not Showing in Real-Time
This is expected behavior — there is no real-time push mechanism. Here's what actually happens:

Web PC (admin) adds product → POST /api/products → DB updated ✅
Server PC Tauri app          → still showing old in-memory state, 
                               has no idea DB changed
Other web PCs                → loaded data on page load, won't refresh 
                               unless they navigate away and back
Why: Your app fetches data once on component mount (e.g., useEffect(() => { productService.getAll()... }, [])). There is no polling, no WebSocket, no SSE — so changes made on one client are invisible to all other clients until they refresh their page.

Solutions (from easiest to proper):

Option	Complexity	How it works
Manual refresh	Zero	Tell users to press F5 when they want fresh data
Auto-poll every N seconds	Low	setInterval(() => fetchProducts(), 15000)
SSE (Server-Sent Events)	Medium	Spring Boot sends push events when DB changes
WebSocket	High	Full bidirectional real-time updates
For a shop billing app, polling every 15–30 seconds is the pragmatic solution — products don't change that rapidly, and it
mov