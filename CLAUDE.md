# Sadhama: map of the main assets (read this first)

Owner: Dmitry Glazkov (Sadhama, with Karen). Any Claude chat working on Sadhama's websites or app starts here.
The same map is kept in Claude's shared account memory as `/areas/sadhama-assets-map.md`. **Update both when anything moves.**

## Where everything lives

| Asset | Where the code or content is | How it goes live |
| --- | --- | --- |
| **vipassanaretreat.com** (retreat site, articles, Ask Ananda, library, timer, loving-kindness course) | This repo: github.com/sadhama-workshops/vipassanaretreat (public, GitHub user `sadhama-workshops`) | Push to `main` → Cloudflare Pages deploys `public/` (no build step on Cloudflare; build locally and commit `public/`) |
| **Sadhama app** (PWA at vipassanaretreat.com/app: Today, Meditate, Courses, Library, Notes, Ask, Your practice, bell) | **This same repo.** There is no separate app repo. Source `src/app/` (app.js, app.css, quotes.json, icons); shell built by `tools/build_app.py` | Same push as the website |
| **Book reader / audio player** (Dhamma library, used on read.html and inside the app's Library tab) | `src/reader.js` (+ `src/notes.js` highlights to notes, `src/tips.js` "How it works" cards); TTS workers `src/tts-*.js` | Same push |
| Library texts (Sujato translations, CC0) | `tools/build_library.py` from SuttaCentral bilara-data → `public/library/`, `public/downloads/` | Same push; bump `LIBV` at top of `src/reader.js` |
| **Instagram link-in-bio page** (vipassanaretreat.com/links, short address links.sadhama.com) | `tools/build_links.py` (offers, dates and prices in the lists at the top; `until` hides a link after its date); photos `public/img/links/` | Run `python3 tools/build_links.py`, same push |
| Guest films (video reviews on home, /retreats/, /testimonials/) | `content/video_reviews.py` (name, YouTube id, release day, exact quote); section built by `video_reviews_html()` in `tools/build_site.py`. Stills in `public/img/films/`, short captioned clips in `public/films/`: a guest's clip plays on the site until the full film is live on YouTube (5.30pm on its release day), then YouTube plays; a film with no clip stays hidden until its day; a film with no YouTube id yet plays its clip. `inner=True` keeps a film off the home page. Wide pictures for the sadhama.com cards: `public/img/films/wide/`. On sadhama.com the films sit in small HTML blocks on the home page, /naturalflow/, /practiceofpeace/, /sweatandserenity/ and the Ayurveda retreat page (styles in synced pattern 5470) | Same push |
| Written reviews | `content/reviews.json` (guests' words, never edited); which lines are shown large: `content/review_stories.py` (the build stops if a line is not word for word) | Same push; check with `node tools/tests/pages.test.mjs` (empty sections, stray borders, repeated gallery photos) |
| Articles | `content/articles/*.md`; audio by `tools/build_audio.py` (George voice) | Same push |
| Course lessons read aloud (George) | `tools/build_course_audio.py`; player `READ` in `src/app/app.js`. MP3s in the private R2 bucket `sadhama-courses`, times in KV `read/<course>/<lesson>`; the free loving-kindness course in `public/audio/courses/` | **After changing any lesson text run `python3 tools/build_course_audio.py render`** (only changed lessons are recorded; until then the lesson shows no Listen button) |
| Ask Ananda answers | `content/ananda_qa.py` | Same push |
| Server functions (accounts, notes sync, push bells, course unlock, Stripe checkout) | `functions/api/*`, `functions/_lib/*` (Cloudflare Pages Functions) | Same push; secrets in Cloudflare dashboard |
| **Social media plan** (Instagram, Facebook, YouTube) | Private planner page https://claude.ai/artifact/7oemibSNm6jLuEyHhQ2E18 (cards in its database, collection `posts`; only cards Dmitry has set to `approved` may be published) | Pictures and videos live on the `social-media` branch (`public/social/`), served at https://social-media.vipassanaretreat.pages.dev/social/ . Never merge that branch into `main` |
| **Social publisher** (our own; no paid service) | `functions/_lib/social.js` (posting, retries, learning), `functions/api/social/*`, dashboard tab Social in `src/app/admin.html`; clock `.github/workflows/social.yml` + `tools/social_run.mjs`; tests `node tools/tests/social.test.mjs` | It posts what is in `public/social/queue.json` on the `social-media` branch, built only from approved cards with `tools/social_queue.mjs`. Public health and results: https://vipassanaretreat.com/api/social/status . Connections are entered on /app/admin.html#social and kept encrypted in KV. While `ready` is false, posts go out through Windsor.ai instead; never use both for the same post. A queue entry with `schedule: true` and only `yt`/`ytd` (optional `cover` picture) is uploaded to YouTube straight away as private and goes public at its date and time |
| **Look of the social posts** (carousels, quotes, video covers) | `tools/social_design/` (README.md there; words and photos in `posts.py`, drawn by `design.js`) | Pictures go to the `social-media` branch under new names, only after Dmitry approves |
| **sadhama.com** | WordPress.com (classic theme Balasana); use the WordPress connector. Plugins include Redirection. Shared brand CSS imported from vipassanaretreat.com/brand/sadhama.css (`src/brand/`) | Edits through the WordPress connector; show Dmitry before publishing |
| Online courses | Our own shop: the Sadhama app with Stripe (`functions/api/catalog.js`, `checkout.js`); shop on sadhama.com/online-courses. Gurucan is no longer used: link to `https://vipassanaretreat.com/app/?c=<course-id>#courses` | |
| Bookings | WeTravel (embed uid 202227; trip uuids in `tools/build_site.py` WT) | |
| Free course to paid course | Last page of Salute the Day (`nextStep` in `src/app/app.js`) → dosha check-in, free lessons, five letters (`functions/_lib/follow.js`, sent by `bells.yml` through `/api/follow`); one £10 class as a gift with a course (`functions/api/gift-class.js`); tests `node tools/tests/follow.test.mjs` | Same push |
| Which course lessons are free, and in what order | `functions/_lib/free_plan.json` (free lessons, the practice lesson, invitation after them, course wording, classes that are free in the shop); applied by `planCourse()` in `functions/_lib/util.js` over the KV catalogue. Three optional letters per course: `FREE_LETTERS` in `functions/_lib/follow.js`. Steps from first lesson to buying are counted under `/app/admin.html`; tests `node tools/tests/free.test.mjs` | Same push |
| Back to Ease (lower back course, id `foundation-for-growth`) | Landing page https://sadhama.com/back-to-ease/ (WordPress page 5514, one Custom HTML block; the old vipassanaretreat.com/back-to-ease redirects there through `public/_redirects`). `tools/back_page.py` writes the block (`content/sadhama/back-to-ease.html`) and its look (`public/assets/back-course.css`, `.js`); pictures `public/img/back/`. The lessons are in KV only; their source texts are in the project files (`back-course/lessons.py`, `publish.py`) | Look: same push. Words: paste the block into page 5514. Lessons: `publish.py --live`, then record the audio again |
| Newsletter | Brevo (connector) | |

## Working from any chat
- Attach this repo yourself (add_repo `sadhama-workshops/vipassanaretreat`, access **push**) and commit directly. **Never hand work to another chat as a .patch file**: chats can't see each other's files. For a change Dmitry should review first, push a branch (e.g. `reader-fix`) and give him its Cloudflare preview link; merge to `main` when he approves.

## Build and deploy

```
python3 tools/build_site.py public      # builds the whole site AND the app (calls tools/build_app.py)
git add -A && git commit -m "…" && git push   # Cloudflare Pages deploys main in ~2 minutes
gh api repos/sadhama-workshops/vipassanaretreat/commits/<sha>/check-runs   # confirm "Cloudflare Pages: success"
```
- Phones keep the old app until the service-worker cache name `sadhama-vNN` in `tools/build_app.py` is bumped. Bump it for any app/CSS/JS change.
- A branch other than `main` gets its own Cloudflare preview URL and leaves the live site alone.
- GitHub Actions: `bells.yml` (app reminders and bells: `tools/bells_run.mjs` → `/api/push/tick`; needs no secrets, the signing key makes itself and lives encrypted in KV; tests `node tools/tests/bells.test.mjs`), `social.yml` (social publisher), `indexnow.yml` (pings Bing after deploy), `library-audio.yml`.
- The shell reaches the live sites directly (checked 25th December 2026): use `curl` or Playwright for vipassanaretreat.com, sadhama.com and *.pages.dev, never WebFetch, which can make the app ask Dmitry for permission. WebFetch only for links returned by WebSearch.

- Dmitry has said (22nd December 2026) that fetching and searching any website is always allowed in this work: don't ask him first.

## Other shared resources
- Google Drive "Dhamma Brain (Claude)" folder id `1oSsYLsOthAbvOGVSsJP30Oq80oOb5pU8` (talks, interviews, Story_Bank).
- Library audio MP3s: Cloudflare R2 bucket `sadhama-audio` (Standard class, free tier), public at https://pub-d4867397aee640b6bb48e1fb601f97c1.r2.dev, CORS for vipassanaretreat.com. GitHub secrets R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL are set; `library-audio.yml` records on dispatch and every Sunday.
- Feedback forms (every page + app) → Google Sheet `1lDrGylkmp5SKtC-zCxPIL6ZwptF3sHim3rC0xLf4eCQ`, tab "Form responses 1".
- Search Console: property sc-domain:vipassanaretreat.com (Dmitry's Google account).
- Scheduled tasks: "Weekly site care: feedback, health check, SEO" (Mondays), "Weekly article for vipassanaretreat.com (draft first)" (Wednesdays).
- Brand: Dreamers Brush wordmark (as SVG outlines), gradient #f79610→#f7310f, Unity Wheel logo in the app; the websites keep the sun logo. Golden-ratio layouts; rotating motifs turn right.

## House rules
- British English, dates with ordinals (Monday 14th December).
- Retreats are called "Insight Vipassana"; name the tradition (Mahasi) only lower down where tradition is the subject.
- Show visual mock-ups and ask before design changes, new pages, prices or teaching content; fix typos and small errors without asking.
- Never commit secrets (`.dev.vars` is gitignored). Paid lesson content lives in Cloudflare KV, not in this public repo. No bank details anywhere. Guests quoted by first name and initial only.
