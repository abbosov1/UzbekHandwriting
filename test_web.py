from serve_web import ASSETS, META, ROOT, Site, ThreadingHTTPServer, verify
import unittest, threading, json
from urllib.request import urlopen
from urllib.error import HTTPError

class Release(unittest.TestCase):
    def test_files(self):
        for key in META["files"]:
            if key in ASSETS:
                self.assertTrue(ASSETS[key]["url"].startswith("https://"))
                self.assertRegex(ASSETS[key]["sha256"], "^[0-9a-f]{64}$")
            else:
                self.assertTrue((ROOT/key).is_file(),key)
        self.assertTrue(json.loads((ROOT.parent/"sources.json").read_text()))
    def test_web(self):
        with ThreadingHTTPServer(("127.0.0.1",0),Site) as srv:
            t=threading.Thread(target=srv.serve_forever,daemon=True)
            t.start()
            try:
                u=f"http://127.0.0.1:{srv.server_port}/"
                with urlopen(u,timeout=5) as r:self.assertIn(b"app.js",r.read())
                with urlopen(u+"app.js",timeout=5) as r:self.assertIn("javascript",r.headers['Content-Type'])
                with self.assertRaises(HTTPError):urlopen(u+"../sources.json",timeout=5)
            finally:srv.shutdown()
if __name__=="__main__":unittest.main()
