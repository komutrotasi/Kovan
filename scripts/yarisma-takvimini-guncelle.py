"""Resmî yarışma kaynaklarını Cloudflare Pages için bir takvim akışına dönüştürür."""
import argparse
import json
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from zoneinfo import ZoneInfo

from bs4 import BeautifulSoup

SEL = "https://www.tekno-sel.com.tr"
MEB = "https://robot.meb.gov.tr"
FEST = "https://teknofest.org"
ROBO = "https://konyarobofest.com"
TUB = "https://tubitak.gov.tr/tr/destekler/bilim-toplum/ulusal-destek-programlari/4006-tubitak-bilim-fuarlari-destekleme-programi"
LIVE = "https://kovan.komutrotasi.com"
HOSTS = {
    urlsplit(url).hostname for url in (SEL, MEB, FEST, ROBO, TUB, LIVE)
} | {"www.teknofest.org", "cdn.teknofest.org", "www.konyarobofest.com", "www.tubitak.gov.tr"}
TODAY = datetime.now(ZoneInfo("Europe/Istanbul")).date()
SCHEMA = 1
MONTHS = "ocak şubat mart nisan mayıs haziran temmuz ağustos eylül ekim kasım aralık".split()
MONTH_NUMBERS = {name: i for i, month in enumerate(MONTHS, 1) for name in (month, month[:3])}
MONTH = "|".join(sorted(MONTH_NUMBERS, key=len, reverse=True))
NAMED_DATE = rf"\d{{1,2}}\s+(?:{MONTH})\s+20\d{{2}}"
NUM_DATE = r"\d{1,2}[./]\d{1,2}[./]20\d{2}"
DATE = rf"(?:{NAMED_DATE}|{NUM_DATE}|20\d{{2}}-\d{{2}}-\d{{2}})"
RANGE = re.compile(rf"(?<![\d./-])(?:(?P<first>\d{{1,2}}(?:\s+(?:{MONTH})(?:\s+20\d{{2}})?)?|{DATE})\s*[-–—]\s*)?(?P<last>{DATE})(?![\d./-])")
HOUR = re.compile(r"(?<![\d.])([01]?\d|2[0-3])[:.]([0-5]\d)(?!\d|\.\d)")
EVENT_WORDS = r"takvim|başvur|kayıt|teslim|tarih|final|yarışma|fuar|çağrı|şartname|kılavuz|anket"


def plain(value):
    return " ".join((value.get_text(" ", strip=True) if hasattr(value, "get_text") else value or "").split())


def turkish(value):
    return value.translate(str.maketrans("İI", "iı")).lower()


def official_url(base, href):
    url = urljoin(base, href or "")
    parts = urlsplit(url)
    if (parts.scheme == "https" and parts.netloc in HOSTS
            and not parts.username and not parts.password):
        return url
    return None


class OfficialRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if not official_url(req.full_url, newurl):
            raise ValueError("Resmî kaynak alanı dışında yönlendirme")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def read(url, limit=4_000_000):
    if not official_url(url, url):
        raise ValueError("Geçersiz kaynak adresi")
    request = Request(url, headers={"User-Agent": "Kovan Takvim (+https://kovan.komutrotasi.com)"})
    with build_opener(OfficialRedirect()).open(request, timeout=15) as response:
        content = response.read(limit + 1)
        if len(content) > limit:
            raise ValueError("Kaynak boyut sınırını aşıyor")
        return content


def page(url):
    return BeautifulSoup(read(url), "html.parser", from_encoding="utf-8")


def links(node, base, path_pattern, selector="a[href]"):
    found = {}
    for anchor in node.select(selector):
        url = official_url(base, anchor.get("href"))
        if url and re.search(path_pattern, unquote(urlsplit(url).path), re.I):
            found.setdefault(url, plain(anchor)[:180])
    return found


def parse_day(value, end=None):
    if re.fullmatch(r"20\d{2}-\d{2}-\d{2}", value):
        return date.fromisoformat(value)
    parts = re.split(r"[./\s]+", value)
    day = int(parts[0])
    month = MONTH_NUMBERS[parts[1]] if len(parts) > 1 and parts[1] in MONTH_NUMBERS else (
        int(parts[1]) if len(parts) > 1 else end.month
    )
    year = int(parts[2]) if len(parts) > 2 else end.year
    if len(parts) == 2 and month > end.month:
        year -= 1
    return date(year, month, day)


def dates(value):
    value = turkish(plain(value))
    for match in RANGE.finditer(value):
        try:
            end = parse_day(match["last"])
            start = parse_day(match["first"], end) if match["first"] else end
        except (ValueError, KeyError):
            continue
        if start <= end:
            yield start.isoformat(), end.isoformat(), value[match.end():]


def kind(title):
    title = turkish(title)
    for tag, words in (
        ("Sonuç", r"sonuç|açıklan|kazanan|geçen takımlar|finalist"),
        ("Teslim", r"teslim|yükleme|rapor.*son gün|tanıtım videosu.*son gün"),
        ("Başvuru", r"başvur"),
        ("Kesin kayıt", r"kayıt"),
        ("Tören", r"tören|kapanış"),
        ("Değerlendirme", r"jüri|değerlendirme|kabul test"),
        ("Bilim fuarı", r"bilim fuarı|bilim fuarları"),
        ("Bildirim", r"bildirim|değiştir"),
        ("Anket", r"anket"),
    ):
        if re.search(words, title):
            return tag
    return "Yarışma"


def event(title, value, source, note="", **fields):
    window = next(dates(value), None)
    if not window or not title:
        return None
    start, end, after = window
    result = {"title": title[:250], "start": start, "kind": kind(title), "source": source}
    if start != end:
        result["end"] = end
    hours = [f"{int(hour):02}:{minute}" for hour, minute in HOUR.findall(after[:34])]
    if len(hours) == 2 and start == end:
        result["startTime"], result["endTime"] = hours
    elif len(hours) == 1:
        result["endTime" if start != end or result["kind"] in {"Başvuru", "Teslim"} else "startTime"] = hours[0]
    if note:
        result["note"] = note[:280]
    result.update(fields)
    return result


def unique_events(events):
    return list({
        (item["title"], item["start"], item.get("end"), item.get("competition", "")): item
        for item in events if item
    }.values())


def require(value, message):
    if not value:
        raise ValueError(message)
    return value


def sel_scope(title):
    if "animasyon film" in title:
        return "film"
    if "eğitici dijital oyun" in title:
        return "oyun"
    if "taahhütname" in title:
        return "universite-projesi"
    if re.search(r"serbest ve özel|finalist ve yedek", title):
        return "proje"
    if "robot" in title:
        return "robot"
    return "teknoloji"


def teknosel(_previous):
    calendar = SEL + "/takvim"
    category_page = SEL + "/yarismalar"
    document = page(calendar)
    events = []
    for icon in document.select(".card-body p .uil-calendar-alt"):
        section = icon.find_parent("div", class_="card-body")
        title = plain(section.select_one("h3"))
        when = icon.parent
        location = when.select_one(".uil-map-marker")
        location_name = plain(location.parent.extract()) if location else ""
        note = plain(section.select_one("p.fs-15"))
        scope = sel_scope(turkish(title))
        item = event(title, when, calendar, note, scope=scope)
        if not item:
            continue
        if location_name:
            item["location"] = location_name
        if item["kind"] in {"Başvuru", "Teslim", "Kesin kayıt", "Tören", "Bildirim"}:
            times = [f"{int(h):02}:{m}" for h, m in HOUR.findall(note)]
            if len(times) == 2 and item["kind"] == "Kesin kayıt":
                item["startTime"], item["endTime"] = times
            elif times:
                key = "startTime" if item["kind"] == "Tören" else "endTime"
                item[key] = times[-1]
        if scope == "teknoloji" and "ortaokul ve lisede proje raporu" in turkish(note) and item.get("end"):
            events.append({
                "title": "Ortaokul ve lise proje raporları için son gün",
                "start": item["end"],
                "scope": "okul-projesi", "kind": "Teslim", "source": calendar,
                **({"endTime": item["endTime"]} if item.get("endTime") else {}),
            })
        events.append(item)
    require(len(events) >= 2, "TEKNO-SEL takvim satırları bulunamadı")
    catalog = page(category_page)
    categories = []
    on_robot_section = True
    for node in catalog.select("h2, a.kategori-karti[href]"):
        text = turkish(plain(node))
        if node.name == "h2":
            if "teknoloji yarışmaları" in text:
                on_robot_section = False
            elif "robot yarışmaları" in text:
                on_robot_section = True
            continue
        url = official_url(category_page, node.get("href"))
        if not url or not re.fullmatch(r"/kategori/[a-z0-9-]+/?", urlsplit(url).path):
            continue
        slug = urlsplit(url).path.strip("/").split("/")[-1]
        group = "Robot" if on_robot_section else "Teknoloji"
        levels = [name for span in node.select(".badge") if (name := plain(span))]
        categories.append({
            "id": slug, "title": plain(node.select_one("h4")), "levels": levels, "group": group,
            "scopes": ["robot" if on_robot_section else "teknoloji"],
            "url": url,
        })
    require(categories, "TEKNO-SEL kategori bağlantıları bulunamadı")
    conditions = [["Kategori şartnameleri", category_page]]
    conditions.extend(
        [label, url] for url, label in links(catalog, category_page, r"^/dosya/site/\d+$").items()
        if "genel şartnamesi" in turkish(label)
    )
    return {
        "id": "teknosel", "label": "TEKNO-SEL", "events": events, "categories": categories,
        "note": "",
        "conditions": conditions,
        "sources": [["Genel takvim", calendar], ["Oturum programı", SEL + "/program"]],
    }


def paragraph_events(title, blocks, url):
    for block in blocks:
        line = plain(block)
        key = turkish(line)
        match = re.search(
            r"son başvuru(?: tarihi)?|başvuru(?:lar)?(?: süreci| dönem[ıi])?|"
            r"son teslim(?: tarihi)?|yarışma tarihi|etkinlik tarihi|festival tarihi", key
        )
        if not match:
            continue
        item = event(match[0].capitalize() + " · " + title, line[match.end():], url, line)
        if item and item["start"] >= (TODAY - timedelta(days=180)).isoformat():
            yield item


def meb_robot(previous):
    calendar = MEB + "/organizasyon/yarisma-takvimi-"
    news = MEB + "/duyurular/"
    guide = MEB + "/organizasyon/uygulama-kilavuzu"
    document = page(calendar)
    events = []
    for heading in document.select("article h3"):
        date_line = heading.find_next_sibling("p")
        if date_line:
            events.append(event(plain(heading), date_line, calendar))
    require(any(events), "MEB Robot takvim satırları bulunamadı")

    document = page(news)
    notices = []
    candidates = {
        url: title for url, title in links(document, news, r"^/duyurular/?$", "a.menu-item[href]").items()
        if re.search(EVENT_WORDS, turkish(title))
    }
    require(candidates, "MEB Robot duyuru bağlantıları bulunamadı")
    for url, title in list(candidates.items())[:5]:
        try:
            detail = page(url)
            content = require(detail.select_one(".prose.mb-6"), "MEB duyuru içeriği bulunamadı")
            published = next(dates(plain(content.find_previous_sibling("div"))), None)
            if not published or published[0] < (TODAY - timedelta(days=120)).isoformat():
                continue
            notices.append({"title": title, "date": published[0], "source": url})
            # Güncellenen başvuru tarihini resmî takvimde aynı sezonun başvuru kaydına işle.
            for item in paragraph_events(title, content.select("p, li"), url):
                if not item["title"].startswith("Son başvuru"):
                    events.append(item)
                    continue
                same_season = [row for row in events if row and row["kind"] == "Başvuru"
                               and row.get("end", row["start"])[:4] == item["start"][:4]]
                for row in same_season:
                    if row["start"] <= item["start"]:
                        row.update(end=item["start"], source=url)
                        if item.get("endTime"):
                            row["endTime"] = item["endTime"]
                if not same_season:
                    events.append(item)
        except (OSError, ValueError) as error:
            print(f"MEB Robot duyurusu atlandı: {error}")
            notices.extend(item for item in previous.get("notices", []) if item.get("source") == url)
            events.extend(item for item in previous.get("events", []) if item.get("source") == url)
    category_links = links(document, news, r"^/kategoriler/[^/]+/?$")
    return {
        "id": "meb-robot", "label": "MEB Robot", "events": unique_events(events), "notices": notices,
        "conditions": [["MEB Robot uygulama kılavuzu", guide], *[
            [title, url] for url, title in category_links.items() if title
        ]],
        "sources": [["Yarışma takvimi", calendar], ["MEB duyuruları", news]],
    }


def teknofest_detail(url):
    document = page(url)
    title = plain(document.select_one('meta[property="og:title"]').get("content")) if document.select_one(
        'meta[property="og:title"]') else plain(document.select_one("h1"))
    title = title.removesuffix(" | TEKNOFEST")
    conditions = []
    for tab in document.select('a[href^="#tabs_file"]'):
        if "şartname" not in turkish(plain(tab)):
            continue
        panel = document.find(id=tab["href"][1:])
        if not panel:
            continue
        label = plain(panel.select_one("h4"))
        if "şartname" not in turkish(label):
            label = f"{title} · şartname"
        conditions.extend([label, link] for link in links(panel, url, r"\.pdf$"))
    events = []
    for row in document.select('[id^="tabs_table"] tr'):
        cells = row.find_all("td", recursive=False)
        if len(cells) == 2:
            label, when = map(plain, cells)
            events.append(event(label, when, url, competition=title))
    if not conditions and any(events):
        conditions.append([f"{title} · yarışma sayfası", url])
    return unique_events(events), conditions


def teknofest(previous):
    listing = FEST + "/tr/yarismalar/"
    news = FEST + "/tr/duyurular/"
    document = page(listing)
    competition_urls = list(links(document, listing, r"^/tr/yarismalar/[^/]+/$"))
    competition_urls = [
        url for url in competition_urls if urlsplit(url).path.split("/")[-2] != "nasil-basvurulur"
    ]
    require(competition_urls, "TEKNOFEST yarışma bağlantıları bulunamadı")

    def collect(url):
        try:
            events, conditions = teknofest_detail(url)
            if not events and not conditions and any(item["source"] == url for item in previous.get("events", [])):
                raise ValueError("Takvim yapısı değişti")
            return events, conditions
        except (OSError, ValueError) as error:
            print(f"TEKNOFEST yarışma sayfası atlandı ({url}): {error}")
            events = [item for item in previous.get("events", []) if item["source"] == url]
            conditions = [[f"{events[0]['competition']} · yarışma sayfası", url]] if events else []
            return events, conditions

    events = []
    conditions = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for rows, docs in pool.map(collect, competition_urls[:90]):
            events.extend(rows)
            conditions.extend(docs)
    notices = []
    try:
        for card in page(news).select(".announcement-card")[:12]:
            title = plain(card.select_one(".announcement-card-title"))
            published = next(dates(card.select_one(".announcement-card-date")), None)
            anchor = card.select_one("a[href]")
            url = official_url(news, anchor.get("href")) if anchor else None
            if not url or not published or published[0] < (TODAY - timedelta(days=90)).isoformat():
                continue
            if not re.search(r"başvur|takvim|tarih|şartname", turkish(title)):
                continue
            notices.append({"title": title, "date": published[0], "source": url})
            announcement = page(url).select_one(".borderCardMob")
            if announcement:
                listed_deadlines = {row["start"] for row in events if row["kind"] == "Başvuru"}
                events.extend(
                    row for row in paragraph_events(title, announcement.select("p"), url)
                    if row["kind"] != "Başvuru" or row["start"] not in listed_deadlines
                )
                # Festivallerin yer ve tarih aralığı duyurunun özetinde yayımlanır.
                for paragraph in announcement.select("p"):
                    for sentence in re.split(r"(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ])", plain(paragraph)):
                        if re.search(r"festival|buluşuyor|gerçekleşecek", turkish(sentence)):
                            item = event(title.split(" Başvuru")[0], sentence, url, sentence)
                            if item and item.get("end"):
                                events.append(item)
    except (OSError, ValueError) as error:
        print(f"::warning::TEKNOFEST duyuruları: {error}")
        notices = previous.get("notices", [])
        events.extend(item for item in previous.get("events", []) if "/tr/duyurular/" in item["source"])
    return {
        "id": "teknofest", "label": "TEKNOFEST", "events": unique_events(events),
        "notices": notices,
        "conditions": [["TEKNOFEST yarışma şartnameleri", listing], *conditions],
        "sources": [["Yarışmalar", listing], ["Duyurular", news]],
    }


def robokaratay(previous):
    calendar = ROBO + "/takvim"
    home = page(ROBO + "/")
    document = page(calendar)
    general_docs = links(home, ROBO, r"/pdf/.*genel.*sartname.*\.pdf$")
    conditions = [["RoboFest genel şartnamesi", url] for url in general_docs]
    conditions.extend(
        [title, url] for url, title in links(home, ROBO, r"^/kategoriler/[^/]+/\d+/?$").items() if title
    )
    if not conditions:
        conditions = previous.get("conditions", [])
    days = []
    for card in document.select(".schedule-card"):
        heading = card.select_one(".schedule-date")
        if (when := next(dates(heading), None)):
            days.append(when[0])
    events = []
    if days:
        events.append(event("Konya RoboFest yarışma günleri", f"{min(days)} – {max(days)}", calendar))
    header = require(home.select_one(".kapsayici h1"), "RoboFest ana yarışma başlığı bulunamadı")
    for item in header.parent.select("li"):
        if "tüm kategoriler" in turkish(plain(item)):
            events.append(event("Konya RoboFest başvuruları", item, ROBO + "/"))
    require(any(events), "RoboFest takvim satırları bulunamadı")
    notices = []
    for card in home.select(".ann-title")[:8]:
        anchor = card.parent.select_one('a[href]')
        if not anchor:
            anchor = card.parent.parent.select_one('a.read-more[href]')
        url = official_url(ROBO + "/", anchor.get("href")) if anchor else None
        wrapper = card.find_parent("div", class_="announcement-card")
        date_box = wrapper.select_one(".date-box") if wrapper else None
        when = next(dates(date_box), None)
        if url and when and re.search(EVENT_WORDS, turkish(plain(card))):
            notices.append({"title": plain(card), "date": when[0], "source": url})
    return {
        "id": "robokaratay", "label": "RoboKaratay · Konya RoboFest",
        "events": unique_events(events), "notices": notices,
        "conditions": conditions, "sources": [["Program", calendar], ["RoboFest resmî sitesi", ROBO + "/"]],
    }


def tubitak(_previous):
    document = page(TUB)
    docs = {}
    for url in links(document, TUB, r"\.pdf$"):
        path = unquote(urlsplit(url).path)
        match = re.search(r"4006[-_ ]([ABC]).*(?:cagri|çağrı)[_ -]+metni", path, re.I)
        if match:
            key = match[1].upper()
            # Aynı çağrı için yeni dosya tarihini, sonra sürüm numarasını seç.
            version = re.search(r"[_ -]v(\d+)\.pdf$", path, re.I)
            order = (re.search(r"/(20\d{2}-\d{2})/", path) or ["", ""])[1], int(version[1]) if version else 0
            if key not in docs or order > docs[key][0]:
                docs[key] = (order, url)
    require(docs, "TÜBİTAK 4006 çağrı metni bağlantıları bulunamadı")

    updates = []
    for block in document.select(".field--name-field-icerik p"):
        line = plain(block)
        if re.search(r"başvuru (?:süreci|süresi).{0,130}(?:sona er|uzatıl)", turkish(line)):
            entry = next(dates(line), None)
            if entry and len(line) < 700:
                updates.append((entry[1], line))

    events = []
    conditions = []
    for key, (_, url) in docs.items():
        label = f"4006-{key}"
        conditions.append([label + " çağrı metni", url])
        result = subprocess.run(
            ["pdftotext", "-layout", "-l", "14", "-", "-"],
            input=read(url, limit=12_000_000), capture_output=True, check=True, timeout=15,
        )
        for line in result.stdout.decode("utf-8").splitlines():
            if re.search(r"fuar tarihleri.+tarihine kadar.+değiştirilebilir", turkish(line)):
                item = event(f"{label} · Fuar tarihini yürütücünün değiştirebildiği son gün", line, url)
                if item:
                    events.append(item)
            match = re.match(r"\s*(Başvuru Dönemi|Bilim Fuarları Dönemi|Festival Dönemi)\s{2,}(.+)", line, re.I)
            if not match:
                continue
            title = f"{label} · {match[1]}"
            item = event(title, match[2], url)
            if not item:
                continue
            if item["kind"] == "Başvuru" and key in {"A", "B"}:
                for deadline, note in sorted(updates):
                    if item.get("end", item["start"]) < deadline <= (
                        date.fromisoformat(item.get("end", item["start"])) + timedelta(days=90)
                    ).isoformat():
                        item.update(end=deadline, note=note[:280], source=TUB)
                        hours = HOUR.findall(note)
                        if hours:
                            item["endTime"] = ":".join(hours[-1])
            events.append(item)
    require(events, "TÜBİTAK çağrı takvimi satırları bulunamadı")
    return {
        "id": "tubitak-4006", "label": "TÜBİTAK 4006", "events": unique_events(events),
        "conditions": conditions, "sources": [["Güncel çağrı duyuruları", TUB]],
    }


COLLECTORS = {
    "teknosel": teknosel, "meb-robot": meb_robot, "teknofest": teknofest,
    "robokaratay": robokaratay, "tubitak-4006": tubitak,
}


def previous_snapshot():
    try:
        snapshot = json.loads(read(LIVE + "/yarisma-takvimi.json"))
        if isinstance(snapshot, dict) and snapshot.get("version") == SCHEMA and isinstance(snapshot.get("programs"), dict):
            return snapshot
    except (ValueError, OSError):
        pass
    return {"version": SCHEMA, "programs": {}}


def calendar_changes(current, previous):
    if not previous:
        return []
    cutoff = (TODAY - timedelta(days=45)).isoformat()
    today = TODAY.isoformat()
    changes = [entry for entry in previous.get("changes", [])
               if entry["announced"] >= cutoff and entry["date"] >= today]
    def key(item):
        return item.get("competition", ""), turkish(item["title"])

    old_events = {key(item): item for item in previous["events"]}
    for item in current["events"]:
        when = item.get("end", item["start"])
        if when < today:
            continue
        old = old_events.get(key(item))
        fields = ("start", "end", "startTime", "endTime")
        if old and all(item.get(field) == old.get(field) for field in fields):
            continue
        previous_date = old.get("end", old["start"]) if old else None
        title = " · ".join(part for part in (*key(item)[:1], item["title"]) if part)
        changes = [entry for entry in changes if entry["title"] != title]
        changes.insert(0, {
            "title": title, "date": when, "previous": previous_date, "announced": today,
            "start": item["start"], "previousStart": old["start"] if old else None,
            "time": item.get("endTime") or item.get("startTime"),
            "previousTime": (old.get("endTime") or old.get("startTime")) if old else None,
        })
    return changes[:25]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--github-output", type=Path)
    args = parser.parse_args()
    old = previous_snapshot()

    def collect(pair):
        key, loader = pair
        last = old["programs"].get(key, {})
        try:
            current = loader(last)
            count = len(current["events"])
            print(f"{key}: {count} takvim kaydı, {len(current['conditions'])} şartname bağlantısı")
            changes = calendar_changes(current, last)
            if changes:
                current["changes"] = changes
            current["publishedOn"] = last.get("publishedOn")
            if current != last:
                current["publishedOn"] = TODAY.isoformat()
            return key, current
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            print(f"::warning::{key}: {error}. Önceki takvim korunuyor.")
            return key, last

    with ThreadPoolExecutor(max_workers=5) as pool:
        programs = {key: result for key, result in pool.map(collect, COLLECTORS.items()) if result}
    snapshot = {"version": SCHEMA, "programs": programs}
    args.output.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if args.github_output:
        with args.github_output.open("a", encoding="utf-8") as output:
            print(f"degisti={'true' if snapshot != old else 'false'}", file=output)


if __name__ == "__main__":
    main()
