#!/usr/bin/env python3
"""Permanent source Page ID allocator. No third-party dependencies."""
import argparse
import collections
import json
import re
import unicodedata
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath

TYPES = {
    "BlogPosting": "ARTICLE", "NewsArticle": "NEWS", "opinionEditorial": "EDITORIAL",
    "ProfilePage": "AUTHOR", "homepage": "HOME", "categoryLanding": "CATEGORY",
    "AboutPage": "ABOUT", "FAQPage": "FAQ", "QAPage": "QA", "privacyPolicy": "PRIVACY",
    "legalNotice": "LEGAL_NOTICE", "ContactPage": "CONTACT", "social": "SOCIAL",
    "newsletter": "NEWSLETTER", "helpSupport": "HELP_SUPPORT", "htmlSitemap": "SITEMAP",
    "disclaimer": "DISCLAIMER", "team": "TEAM", "subcategoryLanding": "SUBCATEGORY",
    "promotionalLanding": "PROMOTIONAL", "multimedia": "MULTIMEDIA", "careers": "CAREERS",
    "termsAndConditions": "TERMS", "authorDirectory": "AUTHOR_DIRECTORY",
    "attributionPage": "ATTRIBUTION", "archivePage": "ARCHIVE", "errorPage": "ERROR",
}
# The same edition registry is used by the HTML assembler.
_EDITION_CONFIG = json.loads((Path(__file__).resolve().parent / "config/site-editions.json").read_text(encoding="utf-8"))
LANGUAGES = {lang: entry["idPrefix"] for lang, entry in _EDITION_CONFIG["editions"].items()}
LEGACY_ZERO = "LUX_EN-ARTICLE-PIONEERS-TRIBUTE-00"
META = "luxraj:page-id"
LIMIT = 10000
ATTR = re.compile(r"""(?P<name>[^\s=<>/"']+)(?:\s*=\s*(?P<value>"[^"]*"|'[^']*'|[^\s>]+))?""")
PLACEHOLDER = re.compile(r"\{\{[^{}]+\}\}|\{[^{}]+\}|PAGE_ID", re.I)

def need(condition, message):
    if not condition:
        raise ValueError(message)

def token(value, words=None):
    value = unicodedata.normalize("NFKC", value).upper()
    parts = re.findall(r"[^\W_]+", value, flags=re.UNICODE)
    result = "_".join(parts if words is None else parts[:words])
    need(result, f"Cannot derive ID token from {value!r}")
    return result

def number(n):
    return str(n).zfill(2)

def parse_id(value):
    if value == LEGACY_ZERO:
        return "EN", None, 0
    parts = value.split("-")
    need(len(parts)==6 and parts[0] in {"LUX_"+v for v in LANGUAGES.values()}, f"Invalid ID: {value}")
    need(all(re.fullmatch(r"[^\W_]+(?:_[^\W_]+)*", p, re.UNICODE) and p==p.upper() for p in parts[1:5]), f"Invalid ID tokens: {value}")
    need(parts[1] in TYPES.values(), f"Unknown ID page type: {value}")
    need(re.fullmatch(r"[0-9]{2,5}",parts[5]), f"Invalid ID sequence: {value}")
    n = int(parts[5])
    need(1<=n<=LIMIT and number(n)==parts[5], f"Out-of-range or noncanonical ID: {value}")
    return parts[0][4:], "-".join(parts[:4]), n

def valid_path(p):
    return isinstance(p,str) and p.startswith("site/") and "\\" not in p and PurePosixPath(p).as_posix()==p and ".." not in PurePosixPath(p).parts and PurePosixPath(p).suffix.lower() in (".html",".htm")

class Document(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.source=source
        self.offsets=[0]+[m.end() for m in re.finditer("\n",source)]
        self.first=None
        self.roots=[]
        self.heads=[]
        self.in_head=False
        self.ids=[]
        self.feed(source)
        self.close()
    def handle_starttag(self, tag, attrs):
        pos=self.offsets[self.getpos()[0]-1]+self.getpos()[1]
        raw=self.get_starttag_text()
        if self.first is None: self.first=(tag,dict(attrs))
        if tag=="html": self.roots.append(attrs)
        if tag=="head":
            self.heads.append(pos+len(raw))
            self.in_head=True
        if tag=="meta" and any(k=="name" and (v or "").lower()==META for k,v in attrs):
            self.ids.append((pos,raw,attrs,self.in_head))
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag,attrs)
        if tag=="head": self.in_head=False
    def handle_endtag(self, tag):
        if tag=="head": self.in_head=False

    def eligible(self):
        return bool(self.first and self.first[0]=="html" and self.first[1].get("data-feature")!="true" and self.first[1].get("data-cms-page-id")=="true")

    def inspect(self, p):
        need(len(self.roots)==1 and len(self.roots[0])==len(dict(self.roots[0])), f"{p}: ambiguous html attributes")
        root=dict(self.roots[0])
        lang=root.get("lang")
        need(lang in LANGUAGES, f"{p}: missing or unsupported lang: {lang!r}")
        typ=root.get("data-cms-seo-type")
        need(typ in TYPES, f"{p}: missing or unsupported page type: {typ!r}")
        need(len(self.heads)==1, f"{p}: expected exactly one head")
        need(len(self.ids)<=1, f"{p}: duplicate Page ID tags")
        value=""
        if self.ids:
            _,_,attrs,in_head=self.ids[0]
            need(in_head and len(attrs)==len(dict(attrs)), f"{p}: ambiguous Page ID metadata")
            value=dict(attrs).get("content") or ""
        if not value.strip() or PLACEHOLDER.fullmatch(value.strip()): value=""
        return lang,typ,value

    def inject(self, value):
        source=self.source
        if not self.ids:
            i=self.heads[0]
            nl="\r\n" if "\r\n" in source else "\n"
            return source[:i]+nl+'  <meta name="'+META+'" content="'+value+'">'+source[i:]
        pos,raw,attrs,_=self.ids[0]
        matches=[m for m in ATTR.finditer(raw[5:-1]) if m["name"].lower()=="content"]
        if not matches:
            i=pos+len(raw)-(2 if raw.endswith("/>") else 1)
            return source[:i]+' content="'+value+'"'+source[i:]
        m=matches[0]
        if m["value"] is None:
            i=pos+5+m.end("name")
            return source[:i]+'="'+value+'"'+source[i:]
        old=m["value"]
        q=old[0] if old[0] in ("'",'"') else '"'
        start=pos+5+m.start("value")
        end=pos+5+m.end("value")
        return source[:start]+q+value+q+source[end:]

def group_for(p,lang,typ):
    parts=[x for x in ["Luxraj-Blog",*PurePosixPath(p).parts[:-1]] if x.lower()!="articles"]
    need(len(parts)>=2,f"{p}: insufficient hierarchy")
    return "-".join(["LUX_"+LANGUAGES[lang],TYPES[typ],token(parts[-2]),token(parts[-1])])

def load_registry(file):
    need(file.is_file(),f"Permanent registry missing: {file}; restore from Git history, never recreate")
    def unique(pairs):
        d={}
        for k,v in pairs:
            need(k not in d,f"Duplicate registry key: {k}")
            d[k]=v
        return d
    data=json.loads(file.read_text(encoding="utf-8"),object_pairs_hook=unique)
    need(isinstance(data,dict) and data.get("schemaVersion")==1 and isinstance(data.get("pages"),dict),"Invalid registry schema")
    return data["pages"]

def plan(root):
    registry_path=root/"page-id-data"/"registry.json"
    pages=load_registry(registry_path)
    live_paths={}
    reserved={}
    high=collections.defaultdict(int)
    def reserve(value):
        _,group,n=parse_id(value)
        if group is not None:
            key=(group,n)
            need(key not in reserved or reserved[key]==value, f"Sequence collision: {value} and {reserved.get(key)}")
            reserved[key]=value
            high[group]=max(high[group],n)
    for value,rec in pages.items():
        reserve(value)
        need(isinstance(rec,dict) and rec.get("status") in ("active","inactive","retired") and valid_path(rec.get("path")), f"Invalid record: {value}")
        lang=rec.get("language")
        need(lang in LANGUAGES and parse_id(value)[0]==LANGUAGES[lang],f"Registry language conflict: {value}")
        history=rec.get("previousPaths")
        need(isinstance(history,list) and len(set(history))==len(history) and all(valid_path(p) for p in history),f"Invalid history: {value}")
        if rec["status"]!="retired":
            need(rec["path"] not in live_paths,f"Multiple registry records for {rec['path']}")
            live_paths[rec["path"]]=value
    files={}
    eligible={}
    seen={}
    for file in sorted((root/"site").rglob("*")):
        need(not file.is_symlink(),f"Symlink in site tree: {file}")
        if not file.is_file() or file.suffix.lower() not in (".html",".htm"): continue
        p=file.relative_to(root).as_posix()
        files[p]=file
        raw=file.read_bytes()
        # Keep ineligible/feature documents untouched, but inspect the real opening element.
        source=raw.decode("utf-8")
        doc=Document(source)
        if not doc.eligible(): continue
        lang,typ,value=doc.inspect(p)
        if value:
            need(parse_id(value)[0]==LANGUAGES[lang],f"{p}: ID language mismatch")
            need(value not in seen,f"Duplicate Page ID: {p} and {seen.get(value)}: {value}")
            seen[value]=p
            reserve(value)
        eligible[p]=(doc,lang,typ,value)
    # Validate all identities and moves before allocating anything.
    for value,p in seen.items():
        existing=pages.get(value)
        if existing:
            need(existing["status"]!="retired",f"{p}: retired ID cannot be reused: {value}")
            old=existing["path"]
            if old!=p:
                need(old not in files, f"{p}: possible copied ID; original still exists at {old}")
        old_value=live_paths.get(p)
        need(old_value is None or old_value==value, f"{p}: ID differs from registry ({old_value} vs {value})")
    changes={}
    counts=collections.Counter(total=len(files),eligible=len(eligible),ignored=len(files)-len(eligible))
    def assign(p,lang,value):
        rec=pages.get(value)
        if rec:
            old=rec["path"]
            if old!=p:
                if old not in rec["previousPaths"]: rec["previousPaths"].append(old)
                rec["path"]=p
            rec["status"]="active"
        else:
            pages[value]={"path":p,"language":lang,"status":"active","previousPaths":[]}
    # Existing IDs are registered before any new numbering.
    for value,p in sorted(seen.items()):
        _,lang,_,_=eligible[p]
        counts["preserved"]+=1
        if value not in pages: counts["registered"]+=1
        assign(p,lang,value)
    for p,(doc,lang,typ,value) in eligible.items():
        if value: continue
        value=live_paths.get(p)
        if value:
            need(parse_id(value)[0]==LANGUAGES[lang],f"{p}: registered ID language mismatch")
            need(value not in seen,f"{p}: registered identity already present at {seen.get(value)}")
            counts["restored"]+=1
        else:
            group=group_for(p,lang,typ)
            n=high[group]+1
            need(n<=LIMIT,f"{p}: numbering ceiling 10000 reached for {group}")
            stem=token(PurePosixPath(p).stem,2)
            value=f"{group}-{stem}-{number(n)}"
            need(value not in pages and value not in seen,f"{p}: new ID collision")
            reserve(value)
            counts["generated"]+=1
        seen[value]=p
        assign(p,lang,value)
        new=doc.inject(value)
        check=Document(new)
        need(check.eligible() and check.inspect(p)[2]==value,f"{p}: injection verification failed")
        changes[files[p]]=new.encode("utf-8")
    for value,rec in pages.items():
        if value not in seen:
            if rec["status"]!="retired":
                rec["status"]="inactive" if rec["path"] in files else "retired"
    counts["registry"]=len(pages)
    counts["retired"]=sum(r["status"]=="retired" for r in pages.values())
    counts["inactive"]=sum(r["status"]=="inactive" for r in pages.values())
    registry=(json.dumps({"schemaVersion":1,"pages":dict(sorted(pages.items()))},ensure_ascii=False,indent=2)+"\n").encode()
    if registry_path.read_bytes()!=registry: changes[registry_path]=registry
    return changes,dict(counts)

def run(root,check=False):
    changes,counts=plan(root)
    if check:
        need(not changes,f"Page IDs or registry not synchronized: {len(changes)} files would change")
    else:
        # All validation completed before writes. Git persistence is one atomic commit.
        for file,data in changes.items(): file.write_bytes(data)
        need(not plan(root)[0],"Second-pass verification failed")
    print(json.dumps({**counts,"changedFiles":len(changes)},sort_keys=True))
    return counts

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    run(args.root.resolve(),args.check)
