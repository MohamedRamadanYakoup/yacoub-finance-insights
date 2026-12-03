# Finance Insights v2: how to update your GitHub site

Your issues, login, Supabase database and DNS records don't change.

## 1. Upload the new files (about 5 minutes)
1. Unzip `finance-insights-v2.zip`.
2. Open your **finance-insights** repository on GitHub, then click **Add file → Upload files**.
3. Drag in everything from the unzipped folder: `index.html`, `404.html`, `robots.txt`, `UPDATE.md` and the folders `admin`, `assets`, `scripts`, `supabase` and `.github`.
   - **Don't delete** `config.js` or `seed-posts.js` from your repository. They aren't in this zip, so your keys and posts stay safe.
   - The `.github` folder is hidden on some computers. In Windows File Explorer, go to **View → Show → Hidden items**.
4. Click **Commit changes**.

## 2. Switch GitHub Pages to the automatic publisher (recommended)
This step gives every issue a proper preview (title, hook and image) when you share it on LinkedIn.
1. In the repository, go to **Settings → Pages**.
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Go to the **Actions** tab, click **Publish Finance Insights**, then **Run workflow**.
4. Wait for the green ✓, then check that **Settings → Pages → Custom domain** still shows `mohamedyacoub.com` with **Enforce HTTPS** ticked.

The publisher runs automatically every 30 minutes and whenever you change a file. If you skip this step, the site still works, but LinkedIn shows the general Finance Insights card for every link instead of each issue's own.

## 3. Your new dashboard address
**https://mohamedyacoub.com/admin/** (bookmark it)

The public blog no longer has a Dashboard button. Old links like `/#/admin` and `/#/post/...` still work and redirect.

## Writing an issue
1. **Writing plan:** open the issue you want to write and click **Write**.
2. **Paste your `_article.md` text** into the empty editor, or click **⬆ Import .md**. The title, issue number, hook and hashtags fill in automatically.
3. **Cover:** click **⬆ Upload image** and choose your `_thumbnail.png`. If you get an error about the "covers" bucket, run `supabase/covers-bucket.sql` once in the Supabase SQL Editor.
4. **👁 Preview** opens the issue exactly as readers will see it.
5. Choose **Schedule**, click **⬢ Issue day**, then click **🗓 Schedule**.

Your work autosaves every few seconds. If the browser closes, you'll be offered your unsaved changes when you open the issue again.

---

# Client website (December 2026)

The site now has client pages in plain HTML, so Google can read them:

| Address | File |
|---|---|
| `/` (home) | `index.html` |
| `/services/` | `services/index.html` |
| `/how-it-works/` | `how-it-works/index.html` |
| `/contact/` | `contact/index.html` |
| `/privacy/` | `privacy/index.html` |
| `/insights/` (the newsletter) | `insights/index.html` |

Old issue links (`/post/...`) still work. The publisher adds every page to `sitemap.xml`.

## Changing the client pages
The client pages are **generated**. Don't edit `index.html`, `services/`, `how-it-works/`, `contact/` or `privacy/` by hand, because your changes would be overwritten.
1. Change the text in **`scripts/client-pages.mjs`** (the source for all client pages).
2. From the repository folder, run `node scripts/client-pages.mjs`.
3. Commit the changed `.html` files together with the script.

Styles are in `assets/site.css`. The newsletter (`/insights/`) and dashboard (`/admin/`) are not affected.

## Things you can add later
1. **Client quote.** In `scripts/client-pages.mjs`, search for `const QUOTE` to change the quote or its caption, then run the script. Use only real words from a real client.
2. **Your photo.** It's `assets/yacoub.jpg` (square, about 600×600). To change it, replace that file with the same name. If the file is missing, the "MY" initials show instead.
3. **Google Analytics and Search Console.** Google Analytics (`G-BZ9JHBEVQV`) is on. Its tag is placed once, right after `<head>`, on every public page. The newsletter page has its own copy in `insights/index.html`, which also covers `/post/` links. The dashboard (`/admin/`) isn't tracked. At the top of `scripts/client-pages.mjs`:
   - `GA4_ID`: the Analytics Measurement ID. Set it to `''` to switch Analytics off on the client pages.
   - `GOOGLE_SITE_VERIFICATION`: in Search Console choose **HTML tag** and paste only the `content="…"` value.

   Save, run `node scripts/client-pages.mjs`, and commit.

   **Cookie banner:** visitors see a cookie banner with Accept and Decline (`assets/consent.js`). Until they click Accept, Analytics runs in Google Consent Mode with cookies off. Their choice is saved in their browser, and **Cookie settings** in the footer reopens the banner. To change the banner text, edit `assets/consent.js`.
4. **Share image.** `assets/og-client.png` (1200×630) is the preview LinkedIn and others show for the client pages.

## Newsletter settings
**Dashboard → Settings** has two new switches. Both are off for now:
- **Show “New issue every …”**: turn it on once you publish weekly again.
- **Show public read counts**

The newsletter's tagline ("Weekly insights for finance professionals") is also set in **Dashboard → Settings**.
