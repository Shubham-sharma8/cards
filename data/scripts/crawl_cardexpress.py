#!/usr/bin/env python3
"""
Batch crawl https://cardexpress.in using Crawl4AI (AsyncWebCrawler + arun_many)
and extract structured Indian credit card datasets into data/raw/cardexpress/:
  - cards_catalog.json     (/cards + /check-lounge-access)
  - airports.json          (50+ /airports/<slug> terminal lounges, hours, networks, cardAccess)
  - reviews.json           (97 /reviews/<slug> scores, MITC updates, fees, exclusions, pros/cons)
  - mcc_master.json        (/mcc-guide/* + /sbi-cashback-mcc-codes + /swiggy-hdfc-mcc-codes)
  - transfer_partners.json (/points-and-miles-calculator 53 programs & 65 transfer partners)
  - articles.json          (27 /articles/<slug> 2026 devaluation/enhancement analysis)
  - offers.json            (/offers live bank/card promotions)
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import urllib.request
from pathlib import Path
from typing import Any
from bs4 import BeautifulSoup
from crawl4ai import AsyncWebCrawler, BrowserConfig, CacheMode, CrawlerRunConfig

os.environ["CRAWL4AI_NO_CLOUD_NOTICE"] = "1"

ROOT = Path("/Users/shubhamsharma/Downloads/Credit Card")
OUT_DIR = ROOT / "data" / "raw" / "cardexpress"
OUT_DIR.mkdir(parents=True, exist_ok=True)
USER_AGENT = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"


def http_get_text(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8", errors="replace")


def discover_sitemap_urls() -> list[str]:
    xml = http_get_text("https://cardexpress.in/sitemap.xml")
    return sorted(set(re.findall(r"<loc>([^<]+)</loc>", xml)))


def extract_rsc_blob(html: str) -> str:
    chunks = re.findall(r'self\.__next_f\.push\(\[\d+,\s*("(?:\\.|[^"\\])*")\s*\]\)', html)
    decoded: list[str] = []
    for chunk in chunks:
        try:
            decoded.append(json.loads(chunk))
        except Exception:
            pass
    return "".join(decoded)


def extract_json_value_at(text: str, marker: str) -> Any:
    pos = text.find(marker)
    if pos == -1:
        return None
    start = text.find("[", pos)
    obj_start = text.find("{", pos)
    if start == -1 or (obj_start != -1 and obj_start < start):
        start = obj_start
    if start == -1:
        return None
    try:
        val, _ = json.JSONDecoder().raw_decode(text, start)
        return val
    except Exception:
        return None


def extract_js_string_literal(text: str, start_quote_idx: int) -> str | None:
    """Reads a JS single- or double-quoted string literal starting at start_quote_idx."""
    quote = text[start_quote_idx]
    if quote not in ("'", '"'):
        return None
    i = start_quote_idx + 1
    out: list[str] = []
    n = len(text)
    while i < n:
        ch = text[i]
        if ch == "\\":
            if i + 1 < n:
                nxt = text[i + 1]
                out.append("\\" + nxt)
                i += 2
                continue
        if ch == quote:
            raw = "".join(out)
            # Decode JS escape sequences safely into raw text for JSON.loads
            return (
                raw.replace("\\'", "'")
                .replace('\\"', '"')
                .replace("\\\\", "\\")
                .encode("utf-8")
                .decode("unicode_escape", errors="replace")
            )
        out.append(ch)
        i += 1
    return None


def extract_transfer_partners() -> dict[str, Any]:
    html = http_get_text("https://cardexpress.in/points-and-miles-calculator")
    chunk_paths = sorted(
        set(re.findall(r"/_next/static/chunks/app/points-and-miles-calculator/page-[a-z0-9]+\.js", html))
    )
    if not chunk_paths:
        # Fallback: scan all page chunks referenced
        chunk_paths = sorted(set(re.findall(r"/_next/static/chunks/[^\"']+\.js", html)))
    for cp in chunk_paths:
        code = http_get_text("https://cardexpress.in" + cp)
        idx = code.find("JSON.parse('{\"w\":")
        if idx == -1:
            idx = code.find('JSON.parse("{\\"w\\":')
        if idx == -1:
            continue
        q_idx = code.find("(", idx) + 1
        # Decode JS single-quoted string literally without breaking UTF-8
        quote = code[q_idx]
        i = q_idx + 1
        chars: list[str] = []
        n = len(code)
        while i < n:
            ch = code[i]
            if ch == "\\" and i + 1 < n:
                nxt = code[i + 1]
                if nxt == quote:
                    chars.append(quote)
                    i += 2
                    continue
                if nxt in ("\\", "n", "r", "t", "b", "f", "/", "u", '"', "'"):
                    chars.append("\\" + nxt)
                    i += 2
                    continue
            if ch == quote:
                break
            chars.append(ch)
            i += 1
        json_text = "".join(chars)
        try:
            parsed = json.loads(json_text)
            if isinstance(parsed, dict) and parsed:
                print(f"[transfer_partners] Extracted {len(parsed.get('w', {}))} programs from {cp}")
                return parsed
        except Exception as exc:
            print(f"[transfer_partners] JSON parse failed on {cp}: {exc}")
    return {}


def extract_mcc_bundle_data() -> dict[str, Any]:
    html = http_get_text("https://cardexpress.in/mcc-guide/lookup")
    rsc = extract_rsc_blob(html)
    popular_merchants = extract_json_value_at(rsc, '"popularMerchants":') or []

    # Check client chunks linked from /mcc-guide/lookup for full MCC catalog
    mcc_codes: list[dict[str, Any]] = []
    chunk_paths = sorted(set(re.findall(r"/_next/static/chunks/[^\"']+\.js", html)))
    for cp in chunk_paths:
        if any(x in cp for x in ["webpack", "fd9d1056", "2117", "main-app", "polyfills"]):
            continue
        code = http_get_text("https://cardexpress.in" + cp)
        if "5411" in code and "Grocery Stores" in code:
            matches = re.findall(
                r'\{code:"(\d{4})",description:"([^"]+)",category:"([^"]+)"\}',
                code,
            )
            if matches:
                seen = set()
                for c, desc, cat in matches:
                    if c not in seen:
                        seen.add(c)
                        mcc_codes.append({"code": c, "description": desc, "category": cat})
                print(f"[mcc_bundle] Found {len(mcc_codes)} MCC codes in {cp}")
                break

    # Also parse full categorized MCC tables from /mcc-guide/categories HTML
    cat_html = http_get_text("https://cardexpress.in/mcc-guide/categories")
    soup = BeautifulSoup(cat_html, "html.parser")
    by_code: dict[str, dict[str, Any]] = {m["code"]: m for m in mcc_codes}
    for tr in soup.select("table tr"):
        tds = [td.get_text(" ", strip=True) for td in tr.find_all("td")]
        if len(tds) >= 2 and re.fullmatch(r"\d{4}", tds[0]):
            code_num = tds[0]
            desc = tds[1]
            cat = tds[2] if len(tds) >= 3 else by_code.get(code_num, {}).get("category", "General")
            by_code[code_num] = {"code": code_num, "description": desc, "category": cat}

    return {
        "popular_merchants": popular_merchants,
        "mcc_codes": sorted(by_code.values(), key=lambda x: x["code"]),
    }


def parse_merchant_directory_page(html: str, card_label: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(html, "html.parser")
    items: list[dict[str, Any]] = []
    seen: set[str] = set()
    # Look for merchant cards containing <img> logo + name + category + % pill
    for img in soup.find_all("img"):
        alt = (img.get("alt") or "").strip()
        src = (img.get("src") or "").strip()
        if not alt.endswith(" logo"):
            continue
        brand_name = alt[:-5].strip()
        domain_m = re.search(r"domain=([^&]+)", src)
        domain = domain_m.group(1) if domain_m else None
        card_node = img.find_parent("div")
        for _ in range(3):
            if card_node and len(card_node.get_text(" | ", strip=True).split(" | ")) >= 3:
                break
            card_node = card_node.find_parent("div") if card_node else None
        if not card_node:
            continue
        parts = [p.strip() for p in card_node.get_text("\n", strip=True).splitlines() if p.strip()]
        rate_str = next((p for p in parts if re.fullmatch(r"\d+(?:\.\d+)?%", p)), None)
        if not brand_name or not rate_str:
            continue
        key = brand_name.lower()
        if key in seen:
            continue
        seen.add(key)
        other_parts = [p for p in parts if p not in (brand_name, rate_str)]
        category_label = other_parts[0] if other_parts else ""
        items.append(
            {
                "brand_name": brand_name,
                "domain": domain,
                "category": category_label,
                "rate_pct": float(rate_str.rstrip("%")),
                "rate_label": rate_str,
                "card": card_label,
            }
        )
    return items


def parse_exclusion_page(url: str, html: str) -> dict[str, Any]:
    soup = BeautifulSoup(html, "html.parser")
    h1 = soup.find("h1")
    title = h1.get_text(" ", strip=True) if h1 else url.split("/")[-1]
    lines: list[str] = []
    main = soup.find("main") or soup.body
    if main:
        for el in main.find_all(["h2", "h3", "li", "td", "p"]):
            t = el.get_text(" ", strip=True)
            if t and len(t) > 3 and t not in lines:
                lines.append(t)
    mccs = sorted(set(re.findall(r"\b\d{4}\b", " ".join(lines))))
    return {
        "slug": url.rstrip("/").split("/")[-1],
        "url": url,
        "title": title,
        "mccs_mentioned": mccs,
        "highlights": lines[:40],
    }


def parse_airport_page(url: str, html: str, markdown_text: str) -> dict[str, Any]:
    rsc = extract_rsc_blob(html)
    lounges = extract_json_value_at(rsc, '"lounges":[') or []
    card_access = extract_json_value_at(rsc, '"cardAccess":{') or {}

    soup = BeautifulSoup(html, "html.parser")
    h1 = soup.find("h1")
    title = h1.get_text(" ", strip=True) if h1 else url.split("/")[-1]
    slug = url.rstrip("/").split("/")[-1]
    code_match = re.search(r"-([a-z]{3})$", slug)
    airport_code = code_match.group(1).upper() if code_match else ""

    # Parse operating hours + facilities from DOM cards if present
    hours_by_lounge: dict[str, str] = {}
    facilities_by_lounge: dict[str, list[str]] = {}
    for lobj in lounges:
        lname = lobj.get("name", "")
        if not lname:
            continue
        # Search around lounge heading in markdown
        idx = markdown_text.find(f"### {lname}")
        if idx != -1:
            block = markdown_text[idx : idx + 1200]
            hr_m = re.search(r"((?:\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}|24\s*[Hh]ours)[^\n]*)", block)
            if hr_m:
                hours_by_lounge[lname] = hr_m.group(1).strip()
            fac_m = re.search(r"Facilities\s+((?:\s*\* [^\n]+\n)+)", block)
            if fac_m:
                facilities_by_lounge[lname] = [
                    line.lstrip("* ").strip()
                    for line in fac_m.group(1).splitlines()
                    if line.strip().startswith("*")
                ]

    enriched_lounges: list[dict[str, Any]] = []
    for lobj in lounges:
        lname = lobj.get("name", "")
        enriched_lounges.append(
            {
                **lobj,
                "hours": lobj.get("hours") or hours_by_lounge.get(lname, ""),
                "facilities": lobj.get("facilities") or facilities_by_lounge.get(lname, []),
            }
        )

    city_guess = slug.rsplit("-", 1)[0].replace("-", " ").title() if "-" in slug else title
    return {
        "slug": slug,
        "url": url,
        "airport_code": airport_code,
        "city": city_guess,
        "title": title,
        "lounges": enriched_lounges,
        "card_access": card_access,
    }


def parse_review_page(url: str, html: str, md_text: str) -> dict[str, Any]:
    soup = BeautifulSoup(html, "html.parser")
    slug = url.rstrip("/").split("/")[-1]
    h1 = soup.find("h1")
    title = h1.get_text(" ", strip=True) if h1 else slug

    score_m = re.search(r"\b(\d{1,3})/100\b", md_text)
    grade_m = re.search(r"Grade\s+([A-Z][+-]?)\b", md_text)
    updated_m = re.search(r"Updated\s+([A-Za-z]+\s+\d{4})", md_text)
    mitc_m = re.search(r"Terms\s*&\s*Conditions,\s*read\s*on\s*([^\.\n]+)", md_text, re.I)

    # Extract Pros & Cons bullets from markdown sections
    def extract_bullets(header_pat: str, next_pat: str) -> list[str]:
        m = re.search(rf"{header_pat}\s*\n([\s\S]*?)(?:\n{next_pat}|\Z)", md_text, re.I)
        if not m:
            return []
        return [
            ln.strip().lstrip("*- ").strip()
            for ln in m.group(1).splitlines()
            if ln.strip().startswith(("*", "-")) and len(ln.strip()) > 4
        ]

    pros = extract_bullets(r"### What's good", r"### The catches|## The bottom line")
    cons = extract_bullets(r"### The catches", r"## The bottom line|Ranked in our guides")
    bottom_line = extract_bullets(r"## The bottom line", r"Ranked in our guides|## Is this card right")
    exclusions_m = re.search(r"## What Earns Nothing[\s\S]{0,1200}", md_text, re.I)
    exclusions_block = exclusions_m.group(0) if exclusions_m else ""
    excluded_mccs = sorted(set(re.findall(r"MCC\s*([\d,\s]+)", exclusions_block)))

    # JSON-LD Product/Review rating fallback
    ld_data: dict[str, Any] = {}
    for sc in soup.find_all("script", type="application/ld+json"):
        try:
            txt = sc.string or ""
            if '"reviewRating"' in txt or '"FinancialProduct"' in txt or '"Product"' in txt:
                ld_data = json.loads(txt)
                break
        except Exception:
            pass

    return {
        "slug": slug,
        "url": url,
        "title": title.replace(": Review, Benefits & Fees", "").strip(),
        "score": int(score_m.group(1)) if score_m else None,
        "grade": grade_m.group(1) if grade_m else None,
        "updated_label": updated_m.group(1) if updated_m else None,
        "mitc_checked_date": mitc_m.group(1).strip() if mitc_m else None,
        "pros": pros,
        "cons": cons,
        "bottom_line": bottom_line,
        "excluded_mccs": excluded_mccs,
        "markdown_excerpt": md_text[:3500],
        "has_json_ld": bool(ld_data),
    }


def parse_article_page(url: str, html: str, md_text: str) -> dict[str, Any]:
    soup = BeautifulSoup(html, "html.parser")
    slug = url.rstrip("/").split("/")[-1]
    h1 = soup.find("h1")
    title = h1.get_text(" ", strip=True) if h1 else slug
    meta_desc = soup.find("meta", attrs={"name": "description"})
    desc = meta_desc["content"].strip() if meta_desc and meta_desc.get("content") else ""

    date_val = None
    for sc in soup.find_all("script", type="application/ld+json"):
        m = re.search(r'"date(?:Modified|Published)"\s*:\s*"([^"]+)"', sc.string or "")
        if m:
            date_val = m.group(1)[:10]
            break

    lines = [
        ln.strip()
        for ln in md_text.splitlines()
        if ln.strip() and not ln.strip().startswith(("[CardExpress", "Browse Cards", "[Follow", "Affiliate disclosure"))
    ]
    return {
        "slug": slug,
        "url": url,
        "title": title,
        "date": date_val,
        "summary": desc,
        "body_preview": "\n".join(lines[:45])[:3000],
    }


async def run_crawl() -> None:
    sitemap_urls = discover_sitemap_urls()
    print(f"[sitemap] Discovered {len(sitemap_urls)} URLs on cardexpress.in")

    # 1. Extract structured JS bundles first (fastest & exact)
    transfer_data = extract_transfer_partners()
    (OUT_DIR / "transfer_partners.json").write_text(
        json.dumps(transfer_data, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    mcc_bundle = extract_mcc_bundle_data()

    # 2. Extract /cards & /check-lounge-access RSC catalog
    cards_html = http_get_text("https://cardexpress.in/cards")
    cards_rsc = extract_rsc_blob(cards_html)
    cards_list = extract_json_value_at(cards_rsc, '"cards":[') or []
    lounge_chk_html = http_get_text("https://cardexpress.in/check-lounge-access")
    lounge_chk_rsc = extract_rsc_blob(lounge_chk_html)
    tracked_list = extract_json_value_at(lounge_chk_rsc, '"itemListElement":[') or []
    (OUT_DIR / "cards_catalog.json").write_text(
        json.dumps(
            {
                "total_cards": len(cards_list),
                "cards": cards_list,
                "lounge_checker_ranked_sample": tracked_list,
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    print(f"[cards_catalog] Saved {len(cards_list)} structured cards")

    # 3. Crawl multi-page groups concurrently with Crawl4AI
    browser_cfg = BrowserConfig(
        headless=True,
        viewport_width=1440,
        viewport_height=900,
        ignore_https_errors=True,
        verbose=False,
    )
    run_cfg = CrawlerRunConfig(
        wait_until="networkidle",
        page_timeout=45000,
        cache_mode=CacheMode.BYPASS,
        excluded_tags=["nav", "footer"],
        remove_overlay_elements=True,
        verbose=False,
    )

    airport_urls = [u for u in sitemap_urls if "/airports/" in u]
    review_urls = [u for u in sitemap_urls if "/reviews/" in u]
    article_urls = [u for u in sitemap_urls if "/articles/" in u]
    exc_index_html = http_get_text("https://cardexpress.in/mcc-guide/exclusions")
    exc_paths = sorted(set(re.findall(r"/mcc-guide/exclusions/[a-z0-9-]+", exc_index_html)))
    exc_urls = [
        f"https://cardexpress.in{p}"
        for p in exc_paths
        if not p.endswith("page-004519d1393daae8")
    ]
    mcc_merchant_urls = [
        "https://cardexpress.in/sbi-cashback-mcc-codes",
        "https://cardexpress.in/swiggy-hdfc-mcc-codes",
        "https://cardexpress.in/offers",
    ]

    async with AsyncWebCrawler(config=browser_cfg) as crawler:
        print(f"[crawl4ai] Crawling {len(mcc_merchant_urls)} MCC & Offer hubs...")
        hub_results = await crawler.arun_many(mcc_merchant_urls, config=run_cfg)
        sbi_merchants: list[dict[str, Any]] = []
        swiggy_merchants: list[dict[str, Any]] = []
        offers_md = ""
        for res in hub_results:
            if not res.success:
                continue
            if "sbi-cashback-mcc-codes" in res.url:
                sbi_merchants = parse_merchant_directory_page(res.html, "SBI Cashback")
            elif "swiggy-hdfc-mcc-codes" in res.url:
                swiggy_merchants = parse_merchant_directory_page(res.html, "Swiggy HDFC")
            elif "/offers" in res.url:
                offers_md = res.markdown.raw_markdown if hasattr(res.markdown, "raw_markdown") else str(res.markdown)

        print(f"[crawl4ai] Crawling {len(exc_urls)} MCC exclusion guides...")
        exc_results = await crawler.arun_many(exc_urls, config=run_cfg)
        exclusions = [
            parse_exclusion_page(res.url, res.html)
            for res in exc_results
            if res.success and res.html
        ]

        mcc_payload = {
            **mcc_bundle,
            "sbi_cashback_merchants": sbi_merchants,
            "swiggy_hdfc_merchants": swiggy_merchants,
            "card_exclusions": exclusions,
        }
        (OUT_DIR / "mcc_master.json").write_text(
            json.dumps(mcc_payload, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        print(
            f"[mcc_master] Saved {len(mcc_bundle.get('mcc_codes', []))} MCCs, "
            f"{len(sbi_merchants)} SBI merchants, {len(swiggy_merchants)} Swiggy merchants, {len(exclusions)} exclusion guides"
        )

        # Offers
        (OUT_DIR / "offers.json").write_text(
            json.dumps({"url": "https://cardexpress.in/offers", "markdown": offers_md}, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )

        print(f"[crawl4ai] Crawling {len(airport_urls)} airport pages...")
        airport_results = await crawler.arun_many(airport_urls, config=run_cfg)
        airports = []
        for res in airport_results:
            if res.success and res.html:
                md_str = res.markdown.raw_markdown if hasattr(res.markdown, "raw_markdown") else str(res.markdown)
                airports.append(parse_airport_page(res.url, res.html, md_str))
        (OUT_DIR / "airports.json").write_text(
            json.dumps({"total_airports": len(airports), "airports": airports}, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        print(f"[airports] Saved {len(airports)} Indian airports")

        print(f"[crawl4ai] Crawling {len(article_urls)} articles...")
        article_results = await crawler.arun_many(article_urls, config=run_cfg)
        articles = []
        for res in article_results:
            if res.success and res.html:
                md_str = res.markdown.raw_markdown if hasattr(res.markdown, "raw_markdown") else str(res.markdown)
                articles.append(parse_article_page(res.url, res.html, md_str))
        (OUT_DIR / "articles.json").write_text(
            json.dumps({"total_articles": len(articles), "articles": articles}, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        print(f"[articles] Saved {len(articles)} articles")

        print(f"[crawl4ai] Crawling {len(review_urls)} card reviews in batches...")
        reviews: list[dict[str, Any]] = []
        batch_size = 25
        for start_idx in range(0, len(review_urls), batch_size):
            batch = review_urls[start_idx : start_idx + batch_size]
            res_list = await crawler.arun_many(batch, config=run_cfg)
            for res in res_list:
                if res.success and res.html:
                    md_str = res.markdown.raw_markdown if hasattr(res.markdown, "raw_markdown") else str(res.markdown)
                    reviews.append(parse_review_page(res.url, res.html, md_str))
        (OUT_DIR / "reviews.json").write_text(
            json.dumps({"total_reviews": len(reviews), "reviews": reviews}, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        print(f"[reviews] Saved {len(reviews)} card reviews")


if __name__ == "__main__":
    asyncio.run(run_crawl())
