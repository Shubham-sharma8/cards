# SEO, AI-Search (GEO) & Indian Growth Marketing Playbook — Cards by cogify (`https://card.cogify.me`)

> A product of [cogify.me](https://cogify.me) ❤️

---

## 1. Technical SEO & Structured Data Foundation (Audited & Hardened)

- **Canonical Domain & CDN**:
  - Primary Web Domain: `https://card.cogify.me` (Next.js 16 + `@opennextjs/cloudflare` on Cloudflare Workers)
  - Media & JSON CDN: `https://media.card.cogify.me` (`preconnect` + `dns-prefetch` + `max-age=31536000, immutable` across `/card-images`, `/brand-logos`, `/lounge-photos`, `/golf-photos`, `/logos`, `/illustrations`)
- **Hreflang & Regional Targeting**:
  - Every `buildPageMetadata` route emits self-referencing `canonical` plus explicit `alternates.languages` (`en-IN` and `x-default`) and `<html lang="en-IN">`.
- **Crawlability & Indexation**:
  - `/sitemap.xml`: Static comprehensive sitemap indexing **710+ canonical URLs** (`/`, `/cards`, `/merchants`, `/calculator`, `/advisor`, `/my-cards`, `/lounges`, `/lounges/guide`, `/categories`, `/devaluations`, `/banks`, `/compare`, `/help`, 38 `/help/[bankSlug]` pages, 506 `/[bankSlug]/[cardSlug]` dossiers, and 155+ `/lounges/[code]` airport terminal & golf club pages).
  - `/robots.txt`: Allows Googlebot, Bingbot (powering ChatGPT Search), social bots (`WhatsApp`, `Twitterbot`, `LinkedInBot`), and AI engines (`OAI-SearchBot`, `GPTBot`, `PerplexityBot`, `ClaudeBot`, `Google-Extended`), disallowing only `/api/`.
- **Rich Results Schema (`JSON-LD`) Coverage**:
  - **Root**: `Organization` + `WebSite` (`SearchAction`)
  - **Card Dossiers (`/[bankSlug]/[cardSlug]`)**: `FinancialProduct` + `CreditCard` (`AggregateRating`, `Offer`) + `BreadcrumbList` + **`FAQPage`** (for Q&A rich snippets & AI Overviews)
  - **Airport Lounges & Golf Courses (`/lounges/[code]`)**: `CivicStructure` / `GolfCourse` (`AggregateRating` stars + `PostalAddress`) + `BreadcrumbList`
  - **Bank Escalation Desks (`/help/[bankSlug]`)**: `ContactPage` + `BankOrCreditUnion` (`ContactPoint` toll-free & PNO email) + `BreadcrumbList`
  - **Interactive Free Tools (`/calculator`, `/advisor`, `/merchants`, `/my-cards`, `/compare`)**: `WebApplication` (`FinanceApplication`, ₹0 Free Offer) + `BreadcrumbList`
  - **Lounge QR Guide (`/lounges/guide`)**: `HowTo` (4-step cardless QR flow)
- **AI Search / Answer Engine Optimization (GEO)**:
  - `/llms.txt` & `/llms-full.txt`: Direct, structured fact tables (2026 category winners, MCC 5094/6513/9311/6300 exclusion rules, Priority Pass domestic fee trap, HDFC Core-first rule, RBI ₹500/day delayed closure rule) engineered so ChatGPT, Perplexity, Gemini, and Claude cite `card.cogify.me` verbatim.

---

## 2. Programmatic SEO (pSEO) Expansion Playbooks (Next 1,500 High-Intent Pages)

Using proprietary data already in `data/master/`, prioritize these 4 non-thin programmatic clusters:

1. **Head-to-Head Card Comparisons (`/compare/[pairSlug]`, ~150 curated pairs)**:
   - Target queries: *"SBI Cashback vs HDFC Millennia"*, *"HDFC Infinia vs ICICI Emeralde Private Metal"*, *"Axis Atlas vs HSBC TravelOne"*, *"Scapia vs AU Ixigo"*.
   - Why it ranks: Pre-render static comparison routes for the top 150 searched rivalries (instead of query-string-only `/compare?ids=...`) with unique break-even rupee math at ₹25k, ₹50k, ₹1L, and ₹2L monthly spend.
2. **Merchant-Specific Card Guides (`/merchants/[brandSlug]`, 185 pages)**:
   - Target queries: *"Best credit card for Tanishq gold purchase"*, *"Does SBI Cashback work on LIC / Acko / IRCTC / Zepto?"*, *"Best credit card for Advance Tax payment India"*.
   - Data already ready in `merchant_mcc_directory.json` (statement descriptors + probable MCC + SBI 5% vs 0% status + top 3 earning cards).
3. **City Airport Lounge Hubs (`/lounges/airport/[iata]`, 51 airport pages)**:
   - Target queries: *"Delhi T3 domestic lounge credit card list 2026"*, *"080 lounge Bangalore T2 free credit cards"*, *"Mumbai T2 lounge QR pass LoungeOne"*.
4. **MCC Code Reference Pages (`/mcc/[code]`, top 50 disputed MCCs)**:
   - Target queries: *"MCC 5094 credit card rewards India"*, *"MCC 6513 rent surcharge"*, *"MCC 4900 utility cashback cards"*.

---

## 3. High-Leverage Marketing & Distribution Playbook (India Web + App)

### Channel 1: `r/CreditCardsIndia` & TechnoFino Community Led Growth (Zero CAC, Highest Intent)
- **Do NOT post generic self-promo links.** Instead, post **data-backed original investigations** once a week:
  1. *"We mapped 262 real payment statement descriptors & 21 bank MCC exclusion PDFs — here is every brand where SBI Cashback silently pays 0%"* (include clean table + interactive checker link).
  2. *"Interactive SmartBuy / GyFTR Voucher Break-Even Sheet after the 3.5% + 18% GST Amazon Pay fee"* (`/calculator?tab=vouchers`).
  3. *"Every truly Spend-Free Airport Lounge Credit Card left in India in late 2026 (verified against bank MITCs)"*.
  4. *"Free RBI ₹500/day Delayed Card Closure & LTF Conversion Email Generator with L1/L2/L3 PNO directory"* (`/help?tab=draft`).
- **Built-In Viral Sharing Loops (Already Shipped in Product)**:
  - **WhatsApp Swipe Verdict Share** on the *Live Checkout Co-Pilot*
  - **WhatsApp Challenge Link** on the *60-Second MITC Trap Quiz* (streak gamification)
  - **1-Click WhatsApp & Visual PDF Export** on Card Dossiers & Comparisons

### Channel 2: Short-Form Video ("MITC Trap Busting" Reels / YouTube Shorts / X Threads)
- Format: **30-second green-screen math breakdowns** using the live `card.cogify.me` UI:
  - Episode 1: *"Why swiping SBI Cashback at Tanishq for ₹60,000 earns ₹0 instead of ₹3,000 (MCC 5094)"*
  - Episode 2: *"Never swipe Priority Pass inside India — the ₹2,700 Delhi/Mumbai lounge mistake"*
  - Episode 3: *"Why taking Swiggy HDFC first blocks you from HDFC Regalia Gold & Infinia"*
  - Episode 4: *"Bank didn't close your card in 7 days? Claim ₹500/day under RBI rules"*
- CTA on every reel: *"Comment SWIPE or check `card.cogify.me` (free, zero login, zero spam calls — unlike Paisabazaar/BankBazaar!)."*
- **Positioning Wedge**: Position **Cards by cogify** explicitly as the **"Zero-Spam, Zero-Phone-Call Anti-Lead-Gen Credit Card Calculator"** — Indian users *hate* giving their phone number & CIBIL consent just to compare cards! Make *"No login. No mobile number. No spam calls. Stored 100% on your device."* your #1 hero hook in ads and social bios.

### Channel 3: Lightweight Chrome / Edge Checkout Extension (Massive Retention Wedge!)
- Repackage `evaluateLiveCheckoutSwipe` + `merchant_mcc_directory.json` into a 50KB Chrome Extension:
  - Whenever a user lands on `amazon.in`, `flipkart.com`, `tanishq.co.in`, `makemytrip.com`, `irctc.co.in`, `acko.com`, or `eportal.incometax.gov.in`, a tiny calm badge whispers: *"Swipe Cashback SBI (5% · ₹420) — Watch MCC 5094!"* and links back to `card.cogify.me/my-cards`.

### Channel 4: App Store Optimization (ASO) & Sticky Retention Loops for Mobile
- **App Store / Play Store Title**: `Cardify: Credit Card & Lounge`
- **Subtitle**: `Cashback, MCC, Bill & PNO Tool`
- **Keyword Field Priorities**: `credit cardindia, lounge access, rupay upi, cashback calculator, mcc lookup, golf, cibil, hdfc infinia, sbi cashback`
- **Why Users Now Keep the App Installed Month After Month**:
  1. **At Checkout**: *Live Checkout Swipe Co-Pilot* + *1-Tap Spend Logging*
  2. **Every Month (1st–20th)**: *Bill Due Countdown & "Mark Paid" Checklist* + *CIBIL <30% Utilization Check*
  3. **Every Quarter / Before Flights**: *Airport Terminal Checker* + *1-Tap Lounge & Golf Visit Quota Counter*
  4. **Before Buying Vouchers / Paying Tax**: *SmartBuy/GyFTR Voucher & Tax Surcharge Arbitrage Lab*
  5. **Before Renewal**: *Clear Your Clutter Audit* + *1-Tap LTF Conversion / RBI Escalation Email Generator*
