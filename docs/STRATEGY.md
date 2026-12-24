# JobsGhar strategy brief (2026-12-23) - paste into any AI before giving it a task

## Owner
Lalita (Nepal). Does not code; AI tools write all code. Repo: binodchataut-design/jobsghar (branch main). Free Firebase Spark only. Free for everyone, AdSense baseline.

## Positioning decision (owner's idea, refined)
JobsGhar = "the one place for Nepal jobs": one search and one daily list that points users DIRECTLY to the real vacancy (company site, official notice, email, WhatsApp, or the original portal), instead of making them check MeroJob, JobsNepal, Rojgari, Kumari Job, newspapers and Facebook separately.
- Main audience: urban office and professional job seekers (Kathmandu valley, Pokhara, Biratnagar, Butwal and similar), plus government/Lok Sewa, NGO/INGO, banks. Kaam stays small and simple.
- Hybrid model (same path Indeed took): own direct postings + curated link-outs. Link-outs show title, organisation, deadline, short summary and a clear "Source" link. Never copy a competitor's full listing text or logo. Respect robots.txt and terms. Official public notices (Lok Sewa, ministries, banks, NGOs) are the safest source.

## Why people should visit (the 7 promises)
1. One search across portals and official sources, duplicates merged ("also on MeroJob").
2. Direct apply: show the real apply route; no login wall for browsing.
3. Trust: scam check, "workers never pay", verified badge, report button, fake job-centre warnings.
4. Deadlines first: BS and AD dates, countdown, "closing soon", "new today".
5. Lok Sewa and government corner: calendar, notices, results (biggest Nepali search intent).
6. Free tools: CV builder (Nepal formats), CV vs job keyword check, later salary guide.
7. Alerts by WhatsApp/Viber/Telegram/email, later. Mobile first, light pages for cheap phones.

## Facts found (research 2026-12-23)
- Market is small and mobile-first: MeroJob about 258K visits/month, JobsNepal about 172K, Kumari Job about 100K (Semrush, Oct 2026); about 52% mobile. Search engines are the main traffic source, so SEO can win.
- Nepal has about 14.9M internet users and 15M social media identities (DataReportal, Oct 2026). Facebook dominates; many vacancies and scams live there.
- Fake job centres are a real problem (Kathmandu Post, Khabarhub, Himal Press 2024-2026). Trust is a genuine gap.
- Google for Jobs cards do not appear to be available in Nepal (not on the supported-country lists found), so JobPosting schema is still useful for SEO but will not give a special card. Re-check later.
- Competitors publish many Lok Sewa notices as blog posts (collegenp, educatenepal, loksewatayariapp). A structured Lok Sewa calendar and notice feed is a gap.

## Current state (done)
Brand and glass theme, icon system (14/16/20/24 px, semantic tones), six-level button system (BT1, BT2 done), Kaam hubs and worker accounts, newsroom agents (admin review queue), CV builder, blog.

## Next steps in order
1. BT3-A (cookie bar hides sticky Apply on phones; back-to-top overlaps), BT3-B (CV builder, modals, Admin buttons).
2. Wave 0 fixes: Safety page button overflow, og:image link preview, resume-builder page 2-column grid, tiny text and tap targets, lang="ne" and hreflang, compact error states, bun.lock push.
3. Strategy build: (a) "Source" model for link-out jobs (source name, original URL, seen-on list, dedupe), (b) Lok Sewa and government calendar, (c) trust badges and scam check on every card, (d) BS/AD deadline chips, (e) home page rebuilt around "today's list" and one search, (f) alerts.
4. De-template look: different hero per section, Nepal motifs, real photos, lakh formatting, WhatsApp and Viber share.
5. Content: real jobs and business notices daily, guides.

## Rules every prompt must repeat
Do not touch firestore.rules, server.ts, package.json, bun.lock, .github/workflows unless the step says so. No new libraries, fonts or images unless stated. Free Firebase only. Workers never pay. Business section: no government or construction tenders. Orange = one finish action per page; navbar Post a Job is royal blue. CV template palettes and layout never change. Icons only via the Icon component; buttons only via the Button component.
