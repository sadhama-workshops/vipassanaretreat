# vipassanaretreat.com — deployable site

Static site: upload this whole folder to any web host (WordPress.com Business plan via SFTP, Netlify, Cloudflare Pages, GitHub Pages). Point vipassanaretreat.com at it.

## Booking (WeTravel)
Every "Book" button uses your WeTravel embed (uid 202227, trip uuid 68342383) with `embed_checkout.js`, so on the live domain it opens the floating WeTravel checkout window, same as sadhama.com. The retreats page also loads your WeTravel reviews widget.
- Trips: Vipassana UK 68342383 (2027 dates), Thailand 7915926147 (25–31 Jan 2027), Practice of Peace 3370709561 — uuids in tools/build_site.py (WT).

## After going live
1. Google Search Console: add the domain, submit /sitemap.xml.
2. Keep vipassanaretreat.com detached from sadhama.com (or 301-redirect any old paths).
3. Link to the new site from sadhama.com's Vipassana page and your BookRetreats/WeTravel profiles.

## Ask Ananda
assets/ananda-data.json holds 49 curated answers in Dmitry's voice (source: content/ananda_qa.py). No AI key needed. To upgrade to a live AI later, the same answers can become its knowledge base.

## Library
Sujato translations (CC0, SuttaCentral bilara-data). library/<book>/*.json for the reader; downloads/*.epub and *.txt. "Listen" uses Piper neural voices running in the browser (assets/tts-worker.js + assets/tts/: onnxruntime-web MIT, piper_phonemize/espeak-ng GPL-3, source github.com/rhasspy/piper-phonemize). Voice models load from Hugging Face rhasspy/piper-voices and are cached. Plays through an <audio> element, so it continues with the screen off; Media Session gives lock-screen controls; position saved in localStorage. Device voices remain as a fallback.

## Meditation timer
timer.html + assets/timer.js. Gong segments in assets/gong/ (cut from the Spim gong recording: gong1 = one strike, gong3 = three strikes 7 s apart, gong-soft = one quiet strike for intervals; MP3 24 kHz mono 48 kbps CBR) are joined in the browser into one continuous track, so it plays with the screen locked. Add guided recordings to GUIDED in tools/build_site.py (encode with the same settings; set dur = frames x 576 / 24000).

## Article read-aloud (George)
Every article has a recording in George's voice (Kokoro-82M `bm_george`, Apache-2.0), made at build time, so it plays at once on any phone, sounds the same everywhere and keeps playing with the screen off. Files: public/audio/articles/<slug>.mp3 (24 kHz mono, 48 kbps) and <slug>.json (start and end time of each spoken block). The article page tags each spoken block with data-ai="N" and assets/article-audio.js plays the recording with the library's floating player: tap any paragraph to jump there, ±15 s, paragraph back/forward, speed, lock-screen controls, place remembered.
After adding or changing an article:

    python3 tools/build_site.py public && python3 tools/build_audio.py public && python3 tools/build_site.py public

(`pip install --break-system-packages kokoro-onnx soundfile`; the model downloads from GitHub the first time; about 1.3x real time on 2 cores, so ~10 minutes per article. Only changed articles are rendered again.) Until its audio is rendered, an article simply shows no Listen button.

## Library read-aloud (George, recorded)
The Dhamma library is recorded in George's voice in advance (same voice and model as the articles), so Listen starts at once, jumps to any paragraph instantly and sounds the same on every phone. The recording is the default; the Voice menu keeps every other voice (Lewis, Daniel, Emma, the Piper voices and the phone's own voices), which still read on the device as before. In the menu George shows as "George · recorded, instant" for recorded chapters.
- Script: tools/build_library_audio.py. It picks the spoken blocks exactly as the reader does (`h1, h2, p, li:not(.division):not(.subdivision)`, same filters), so block N of a recording is block N on the page (checked against read.html in a browser). Pāḷi names get sayable spellings (the SAY list; add to it as needed).
- Output per chapter: one MP3 (24 kHz mono, 40 kbps CBR, ID3 title) named <chunk>-<hash>.mp3, and public/library/<book>/<chunk>.audio.json `{hash, voice, dur, start[], end[], url}` (start/end of each spoken block). public/assets/library-audio.json lists what is recorded; the reader reads it on load (tools/build_site.py and the workflow rewrite it).
- Where the MP3s live: Cloudflare R2 (bucket sadhama-audio, public URL in R2_PUBLIC_URL, e.g. https://audio.vipassanaretreat.com/library/<book>/...). Until R2 is set up, only the Dhammapada is recorded, into public/audio/library/ (Cloudflare Pages allows 25 MiB a file).
- Rendering runs on GitHub Actions (free for this public repo): Actions → "Library audio (George)" → Run workflow (books: `all` or e.g. `dhammapada,majjhima-nikaya`; tick force to re-record). It also runs every Sunday and records only chapters whose text changed or that are still missing. The plan job splits the work into jobs of up to ~4.5 hours (very long chapters are split into parts and joined afterwards); up to 20 run at once. The last job commits all the timing files in one commit. The whole library is about 180 hours of audio, roughly 6–10 hours of wall-clock time.
- R2 setup (once): R2 → create bucket sadhama-audio → Settings → connect custom domain audio.vipassanaretreat.com (or the r2.dev URL) → CORS: GET and HEAD from https://vipassanaretreat.com, allowed header Range → Manage API tokens → Object Read & Write for that bucket. Then GitHub → Settings → Secrets and variables → Actions: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL (secret or variable).
- To re-record everything (new voice settings): bump REV in the script. To test locally: `pip install --break-system-packages kokoro-onnx soundfile beautifulsoup4`, then `python3 tools/build_library_audio.py render --book jataka --chunks ja1 --out /tmp/out` (no --base writes the MP3 for the site itself).
- Player (src/reader.js): plays the MP3 through the page's <audio> element: tap a paragraph, back/forward and previous/next text seek straight away; speed uses playbackRate (pitch kept); the sleep timer is also written into the address as a media fragment (#t=from,to), so playback stops on time even when a locked phone freezes the page; lock-screen controls and seeking, resume from the saved place, and carrying on into the next chapter all work. If a recording fails to load, the chapter is read on the device instead.
