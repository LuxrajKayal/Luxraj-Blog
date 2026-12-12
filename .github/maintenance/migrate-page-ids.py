import collections, html, pathlib, re, subprocess, sys
from html.parser import HTMLParser
from pathlib import Path

def git(*args):
    return subprocess.check_output(["git", *args])

TAG_ATTR = re.compile(r'''(?P<name>[^\s=<>/"']+)(?:\s*=\s*(?P<value>"[^"]*"|'[^']*'|[^\s>]+))?''')
ID = re.compile(r"LUX(?:_(?:EN|AR|ES))?-[A-Z0-9_]+(?:-[A-Z0-9_]+)+\Z")
PLACEHOLDER = re.compile(r"\{\{[^{}]+\}\}|\{[^{}]+\}|PAGE_ID", re.I)

class Scan(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=False)
        self.source = source
        self.offsets = [0]
        self.offsets += [m.end() for m in re.finditer("\n", source)]
        self.root = []
        self.head = False
        self.ids = []
        self.feed(source)
        self.close()
    def handle_endtag(self, tag):
        if tag == "head":
            self.head = False
    def handle_starttag(self, tag, attrs):
        if tag == "html":
            self.root.append(attrs)
        if tag == "head":
            self.head = True
        if tag == "meta" and any(k == "name" and (v or "").lower() == "luxraj:page-id" for k,v in attrs):
            line,col = self.getpos()
            self.ids.append((self.offsets[line-1]+col, self.get_starttag_text(), attrs, self.head))
    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)

def migrate():
    paths = [Path(p.decode("utf-8")) for p in git("ls-files","-z","--","site").split(b"\0") if p and Path(p.decode("utf-8")).suffix.lower() in (".html",".htm")]
    assert paths, "No HTML files discovered"
    pending = {}
    seen = {}
    counts = collections.Counter()
    old_values = {}
    for p in paths:
        assert not p.is_symlink(), f"Unexpected symlink: {p}"
        raw = p.read_bytes()
        source = raw.decode("utf-8")
        scan = Scan(source)
        assert len(scan.root) <= 1, f"Multiple html tags: {p}"
        root = dict(scan.root[0]) if scan.root else {}
        eligible = root.get("data-cms-page-id") == "true" and root.get("data-feature") != "true"
        counts["eligible" if eligible else "ineligible"] += 1
        if not eligible:
            # Do not modify ineligible pages, but reserve any already assigned identity.
            for _,_,attrs,_ in scan.ids:
                value = dict(attrs).get("content") or ""
                if ID.fullmatch(value):
                    assert value not in seen, f"Duplicate existing ID: {p} and {seen.get(value)}"
                    seen[value] = p
            continue
        assert len(scan.root[0]) == len(root), f"Duplicate opening attributes: {p}"
        lang = root.get("lang")
        assert lang in ("en","ar","es"), f"Unsupported language: {p}"
        assert len(scan.ids) <= 1, f"Duplicate metadata tags: {p}"
        if not scan.ids:
            counts["missing"] += 1
            continue
        offset,tag,attrs,in_head = scan.ids[0]
        data = dict(attrs)
        assert len(attrs) == len(data) and in_head, f"Ambiguous Page ID metadata: {p}"
        old = data.get("content") or ""
        if not old.strip() or PLACEHOLDER.fullmatch(old.strip()):
            counts["unassigned"] += 1
            continue
        assert ID.fullmatch(old), f"Unrecognized Page ID {old!r}: {p}"
        prefix = "LUX_" + lang.upper() + "-"
        new = prefix+old[4:] if old.startswith("LUX-") else old
        assert new.startswith(prefix), f"Language prefix conflict: {p}"
        assert new not in seen, f"Duplicate resulting ID {new}: {p} and {seen.get(new)}"
        seen[new] = p
        if new == old:
            counts["already_prefixed"] += 1
            continue
        # Only replace the content value within the exact parsed meta tag.
        candidates = [m for m in TAG_ATTR.finditer(tag[5:-1]) if m["name"].lower()=="content"]
        assert len(candidates)==1 and candidates[0]["value"], f"Ambiguous content attribute: {p}"
        m = candidates[0]
        token = m["value"]
        quote = token[:1] if token[:1] in ('"',"'") else ""
        value = token[1:-1] if quote else token
        assert value == old, f"Encoded or ambiguous value: {p}"
        start = offset+5+m.start("value")+len(quote)
        end = start+len(old)
        assert source[start:end]==old
        changed = source[:start]+new+source[end:]
        assert changed[:start]+old+changed[start+len(new):]==source
        verify = Scan(changed)
        assert len(verify.ids)==1 and dict(verify.ids[0][2]).get("content")==new
        assert old not in old_values, f"Duplicate legacy ID: {old}"
        old_values[old] = p
        pending[p] = changed.encode("utf-8")
        counts["migrated"] += 1

    # Check tracked source for runtime references to old IDs, not just metadata.
    # Documentation is historical and remains untouched; report any references.
    if old_values:
        tracked = [Path(p.decode("utf-8")) for p in git("ls-files","-z").split(b"\0") if p]
        regex = re.compile(rb"(?<![A-Za-z0-9_-])(?:" + b"|".join(re.escape(x.encode()) for x in old_values) + rb")(?![A-Za-z0-9_-])")
        docs = []
        for p in tracked:
            if p.is_symlink() or not p.is_file():
                continue
            # Read only text-like tracked source; do not parse binary assets.
            if p.suffix.lower() not in (".html",".htm",".js",".mjs",".cjs",".ts",".tsx",".jsx",".json",".jsonl",".css",".md",".txt",".yml",".yaml",".xml",".svg",".csv",".py",".toml",".sh"):
                continue
            raw = pending.get(p)
            if raw is None: raw = p.read_bytes()
            hits = {x.group().decode() for x in regex.finditer(raw)}
            if hits:
                if p.suffix.lower() == ".md":
                    docs.append(str(p))
                else:
                    raise AssertionError(f"Unmigrated ID reference in {p}: {sorted(hits)}")
        print("Historical documentation references:", docs)
    print("HTML files:",len(paths), "counts:",dict(counts))
    print("Final registered existing IDs:",len(seen))
    for old,p in sorted(old_values.items(),key=lambda pair:str(pair[1])):
        print(f"{p}: {old} -> {dict(Scan(pending[p].decode()).ids[0][2])['content']}")
    assert sum(counts[k] for k in ("missing","unassigned","already_prefixed","migrated"))==counts["eligible"]
    for p,data in pending.items(): p.write_bytes(data)
    changed = set(Path(x.decode("utf-8")) for x in git("diff","--name-only","-z").split(b"\0") if x)
    assert changed == set(pending), f"Unexpected diff paths: {changed ^ set(pending)}"
    subprocess.run(["git","diff","--check"],check=True)
    print("Verified migration; changed files:",len(changed))

if __name__ == "__main__":
    migrate()
