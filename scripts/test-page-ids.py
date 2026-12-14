import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

spec=importlib.util.spec_from_file_location("engine",Path(__file__).with_name("assign-page-ids.py"))
e=importlib.util.module_from_spec(spec);spec.loader.exec_module(e)
def page(lang="en",typ="BlogPosting",meta="",eligible="true",extra=""):
    return f'<!doctype html>\n<html lang="{lang}" data-cms-seo-type="{typ}" data-cms-page-id="{eligible}" {extra}><head>{meta}</head><body>Original body</body></html>\n'
def meta(value): return f'<meta name="luxraj:page-id" content="{value}">'
class Tests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.root=Path(self.tmp.name)
        (self.root/"site").mkdir()
        (self.root/"page-id-data").mkdir()
        self.registry=self.root/"page-id-data/registry.json"
        self.registry.write_text('{"schemaVersion":1,"pages":{}}\n')
    def tearDown(self): self.tmp.cleanup()
    def put(self,p,s):
        f=self.root/"site"/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(s.encode());return f
    def id(self,f): return e.Document(f.read_text()).inspect(str(f))[2]
    def records(self): return json.loads(self.registry.read_text())["pages"]
    def runit(self): return e.run(self.root)
    def test_languages_hierarchy_and_ignored(self):
        h=self.put("index.html",page(typ="homepage"))
        a=self.put("ar/index.html",page("ar","homepage"))
        mixed=self.put("ar/pages/technical-guide.html",page("en"))
        deep=self.put("es/categories/engineering/drone-technology/standard-article/a-pre-flight.html",page("es"))
        feature=self.put("partials/footer.html",'<footer data-feature="true">x</footer>')
        ignored=self.put("pages/no.html",page(eligible="false"))
        empty=self.put("pages/empty.html","")
        old=[x.read_bytes() for x in (feature,ignored,empty)]
        self.runit()
        self.assertEqual(self.id(h),"LUX_EN-HOME-LUXRAJ_BLOG-SITE-INDEX-01")
        self.assertEqual(self.id(a),"LUX_AR-HOME-SITE-AR-INDEX-01")
        self.assertEqual(self.id(mixed),"LUX_EN-ARTICLE-AR-PAGES-TECHNICAL_GUIDE-01")
        self.assertEqual(self.id(deep),"LUX_ES-ARTICLE-DRONE_TECHNOLOGY-STANDARD_ARTICLE-A_PRE-01")
        self.assertEqual(old,[x.read_bytes() for x in (feature,ignored,empty)])
        self.assertFalse(e.plan(self.root)[0])
    def test_article_layout_hierarchy_and_shared_sequences(self):
        a=self.put("categories/buying-advice/phones/standard-article/a.html",page())
        b=self.put("categories/reviews/phones/standard-article/b.html",page())
        c=self.put("categories/reviews/phones/custom-article/c.html",page())
        self.runit()
        self.assertEqual(self.id(a),"LUX_EN-ARTICLE-PHONES-STANDARD_ARTICLE-A-01")
        self.assertEqual(self.id(b),"LUX_EN-ARTICLE-PHONES-STANDARD_ARTICLE-B-02")
        self.assertEqual(self.id(c),"LUX_EN-ARTICLE-PHONES-CUSTOM_ARTICLE-C-01")
        self.assertFalse(e.plan(self.root)[0])
    def test_existing_and_restore_and_move(self):
        old="LUX_EN-ARTICLE-SITE-PAGES-OLD-01"
        a=self.put("pages/old.html",page(meta=meta(old)))
        self.runit()
        a.write_text(page(meta=meta("{{PAGE_ID}}")))
        self.runit();self.assertEqual(self.id(a),old)
        b=a.with_name("renamed.html");a.rename(b)
        self.runit();self.assertEqual(self.id(b),old)
        self.assertEqual(self.records()[old]["previousPaths"],["site/pages/old.html"])
        b.unlink();self.runit();self.assertEqual(self.records()[old]["status"],"retired")
        c=self.put("pages/new.html",page());self.runit()
        self.assertTrue(self.id(c).endswith("-02"))
        self.put("pages/copied.html",page(meta=meta(old)))
        with self.assertRaises(ValueError):self.runit()
    def test_copy_conflict_no_writes(self):
        a=self.put("pages/a.html",page());self.runit()
        b=self.put("pages/b.html",a.read_text())
        c=self.put("pages/c.html",page())
        before=self.registry.read_bytes()
        with self.assertRaises(ValueError): self.runit()
        self.assertEqual(before,self.registry.read_bytes());self.assertEqual(self.id(c),"")
    def test_stretch_and_ceiling(self):
        a=self.put("pages/a.html",page(meta=meta("LUX_EN-ARTICLE-SITE-PAGES-A-99")))
        b=self.put("pages/b.html",page())
        self.runit();self.assertTrue(self.id(b).endswith("-100"))
        self.put("pages/c.html",page(meta=meta("LUX_EN-ARTICLE-SITE-PAGES-C-9999")))
        d=self.put("pages/d.html",page())
        self.runit();self.assertTrue(self.id(d).endswith("-10000"))
        x=self.put("pages/e.html",page())
        with self.assertRaises(ValueError):self.runit()
        self.assertEqual(self.id(x),"")
    def test_empty_missing_content_crlf_and_legacy(self):
        a=self.put("pages/a.html",page(meta='<meta content="" name="luxraj:page-id">').replace("\n","\r\n"))
        b=self.put("pages/b.html",page(meta='<meta name="luxraj:page-id">'))
        c=self.put("pages/tribute.html",page(meta=meta(e.LEGACY_ZERO)))
        self.runit()
        self.assertIn(b"\r\n",a.read_bytes())
        self.assertEqual(self.id(c),e.LEGACY_ZERO)
        self.assertTrue(self.id(a));self.assertTrue(self.id(b))
    def test_inactive_and_conflict(self):
        a=self.put("pages/a.html",page());self.runit();value=self.id(a)
        a.write_text(page(eligible="false",meta=meta(value)));before=a.read_bytes()
        self.runit();self.assertEqual(a.read_bytes(),before);self.assertEqual(self.records()[value]["status"],"inactive")
        a.write_text(page(meta=meta("LUX_EN-ARTICLE-SITE-PAGES-WRONG-02")))
        with self.assertRaises(ValueError):self.runit()
    def test_invalid_and_registry_loss(self):
        self.put("a.html",page("xx"))
        with self.assertRaises(ValueError):self.runit()
        self.registry.unlink()
        with self.assertRaises(ValueError):self.runit()
    def test_same_number_different_filename_conflict(self):
        self.put("pages/a.html",page(meta=meta("LUX_EN-ARTICLE-SITE-PAGES-A-01")))
        self.put("pages/b.html",page(meta=meta("LUX_EN-ARTICLE-SITE-PAGES-B-01")))
        with self.assertRaises(ValueError):self.runit()
if __name__=="__main__":unittest.main()
