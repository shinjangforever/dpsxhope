"""ทดสอบ hope.py: python -m unittest discover -s tests"""
import http.client
import json
import sys
import tempfile
import threading
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import hope  # noqa: E402


class ServerTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = tempfile.TemporaryDirectory()
        cls.home = Path(cls.tmp.name) / "HopeWorld"
        cls.srv = hope.make_server(cls.home, 0)
        cls.port = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()
        cls.tmp.cleanup()

    def req(self, method, path, body=None, headers=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        h = {"host": f"127.0.0.1:{self.port}", **(headers or {})}
        data = json.dumps(body).encode() if body is not None else None
        if data is not None:
            h["content-type"] = "application/json"
        c.request(method, path, data, h)
        r = c.getresponse()
        raw = r.read()
        c.close()
        try:
            return r.status, json.loads(raw)
        except ValueError:
            return r.status, raw

    def test_info_before_and_after_world(self):
        code, info = self.req("GET", "/api/info")
        self.assertEqual(code, 200)
        self.assertEqual(info["app"], "hope-world")
        world = {"version": 1, "user": {"name": "ทดสอบ"}, "notes": [{"title": "ภาษาไทย ✦"}]}
        self.assertEqual(self.req("PUT", "/api/world", world)[0], 200)
        code, got = self.req("GET", "/api/world")
        self.assertEqual(got["world"]["notes"][0]["title"], "ภาษาไทย ✦")
        self.assertTrue((self.home / "world.json").is_file())
        # บันทึกครั้งที่สองต้องเก็บรุ่นก่อนหน้าไว้
        self.req("PUT", "/api/world", {**world, "user": {"name": "ใหม่"}})
        prev = json.loads((self.home / "world.prev.json").read_text(encoding="utf-8"))
        self.assertEqual(prev["user"]["name"], "ทดสอบ")

    def test_rejects_bad_world(self):
        self.assertEqual(self.req("PUT", "/api/world", {"version": 99})[0], 400)
        self.assertEqual(self.req("PUT", "/api/world", [1, 2])[0], 400)

    def test_keys_are_write_only(self):
        self.assertEqual(self.req("PUT", "/api/keys", {"provider": "openai", "key": "sk-secret-123"})[0], 200)
        code, status = self.req("GET", "/api/keys")
        self.assertEqual(status["openai"], True)
        self.assertNotIn("sk-secret-123", json.dumps(status))
        self.assertEqual(self.req("PUT", "/api/keys", {"provider": "evil", "key": "x"})[0], 400)
        self.req("PUT", "/api/keys", {"provider": "openai", "key": ""})
        self.assertFalse(self.req("GET", "/api/keys")[1]["openai"])

    def test_dns_rebinding_blocked(self):
        code, _ = self.req("GET", "/api/world", headers={"host": "evil.example:4777"})
        self.assertEqual(code, 403)

    def test_cross_site_write_blocked(self):
        code, _ = self.req("PUT", "/api/world", {"version": 1}, headers={"origin": "https://evil.example"})
        self.assertEqual(code, 403)
        code, _ = self.req("POST", "/api/chat", {"provider": "openai"}, headers={"origin": "https://evil.example"})
        self.assertEqual(code, 403)
        code, _ = self.req("PUT", "/api/world", {"version": 1}, headers={"origin": f"http://localhost:{self.port}"})
        self.assertEqual(code, 200)

    def test_only_app_and_library_served(self):
        self.assertEqual(self.req("GET", "/app/index.html")[0], 200)
        self.assertEqual(self.req("GET", "/library/story-hope/books.json")[0], 200)
        self.assertEqual(self.req("GET", "/hope.py")[0], 404)
        for bad in ("/app/../hope.py", "/app/%2e%2e/hope.py", "/library/../tests/test_hope.py", "/app/..%5chope.py"):
            self.assertEqual(self.req("GET", bad)[0], 404, bad)

    def test_chat_without_key(self):
        code, data = self.req("POST", "/api/chat", {"provider": "gemini", "messages": [{"role": "user", "content": "hi"}]})
        self.assertEqual(code, 400)
        self.assertIn("API key", data["error"])


class EraseTest(ServerTest):
    """ผู้ใช้ลบข้อมูลของตัวเองได้จริง (ใช้เซิร์ฟเวอร์และโฟลเดอร์แยก)"""

    def test_key_gone_from_disk(self):
        self.req("PUT", "/api/keys", {"provider": "anthropic", "key": "sk-ant-delete-me"})
        self.req("PUT", "/api/keys", {"provider": "anthropic", "key": ""})
        self.assertNotIn("sk-ant-delete-me", (self.home / "keys.json").read_text(encoding="utf-8"))

    def test_forget_prev_and_erase_all(self):
        w = {"version": 1, "user": {"name": "ลบ"}, "chats": {"a": [{"role": "user", "content": "ความลับ"}]}}
        self.req("PUT", "/api/world", w)
        self.req("PUT", "/api/world", {**w, "chats": {}})
        self.assertIn("ความลับ", (self.home / "world.prev.json").read_text(encoding="utf-8"))
        self.assertEqual(self.req("DELETE", "/api/world/prev")[0], 200)
        self.assertFalse((self.home / "world.prev.json").exists())
        self.req("PUT", "/api/keys", {"provider": "openai", "key": "sk-x"})
        code, out = self.req("DELETE", "/api/world")
        self.assertEqual(code, 200)
        self.assertIn("keys.json", out["removed"])
        self.assertFalse(any(self.home.glob("*.json")))
        self.assertFalse(self.req("GET", "/api/info")[1]["exists"])

    def test_erase_needs_same_origin(self):
        code, _ = self.req("DELETE", "/api/world", headers={"origin": "https://evil.example"})
        self.assertEqual(code, 403)


class BookTest(ServerTest):
    """นำเข้าไฟล์ลงชั้น: รับเฉพาะชนิดที่ปลอดภัย ตรวจเนื้อไฟล์ ลบได้ และไม่หลุดออกนอกโฟลเดอร์ library"""

    def upload(self, ext, data, headers=None):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        c.request("POST", f"/api/books?ext={ext}", data, {"host": f"127.0.0.1:{self.port}", "content-type": "application/octet-stream", **(headers or {})})
        r = c.getresponse()
        out = json.loads(r.read())
        c.close()
        return r.status, out

    def raw_get(self, path):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        c.request("GET", path, headers={"host": f"127.0.0.1:{self.port}"})
        r = c.getresponse()
        body, hdr = r.read(), dict((k.lower(), v) for k, v in r.getheaders())
        c.close()
        return r.status, body, hdr

    def test_upload_read_delete_text(self):
        code, out = self.upload("md", "# บันทึก\nสวัสดี ✦".encode("utf-8"))
        self.assertEqual(code, 200)
        self.assertRegex(out["file"], r"^[0-9a-f]{16}\.md$")
        code, body, hdr = self.raw_get("/api/books/" + out["file"])
        self.assertEqual(code, 200)
        self.assertEqual(body.decode("utf-8"), "# บันทึก\nสวัสดี ✦")
        self.assertTrue(hdr["content-type"].startswith("text/plain"))  # ไม่ให้เบราว์เซอร์ตีความเป็น html
        self.assertIn("sandbox", hdr["content-security-policy"])
        self.assertEqual(hdr["x-content-type-options"], "nosniff")
        self.assertEqual(self.req("DELETE", "/api/books/" + out["file"])[0], 200)
        self.assertEqual(self.raw_get("/api/books/" + out["file"])[0], 404)

    def test_pdf_and_image_magic(self):
        self.assertEqual(self.upload("pdf", b"%PDF-1.4\n%%EOF")[0], 200)
        self.assertEqual(self.upload("png", b"\x89PNG\r\n\x1a\n" + b"0" * 20)[0], 200)
        # นามสกุลไม่ตรงเนื้อไฟล์ (เช่น html ปลอมเป็น pdf) ต้องถูกปฏิเสธ
        self.assertEqual(self.upload("pdf", b"<html><script>alert(1)</script>")[0], 400)
        self.assertEqual(self.upload("jpg", b"GIF89a")[0], 400)

    def test_rejects_bad_types_and_text(self):
        for ext in ("html", "svg", "js", "exe", "", "../x"):
            self.assertEqual(self.upload(ext, b"hello")[0], 400, ext)
        self.assertEqual(self.upload("txt", b"\xff\xfe\x00bad")[0], 400)  # ไม่ใช่ UTF-8
        self.assertEqual(self.upload("txt", b"")[0], 400)

    def test_too_big(self):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        c.putrequest("POST", "/api/books?ext=txt", skip_host=True)
        c.putheader("host", f"127.0.0.1:{self.port}")
        c.putheader("content-length", str(hope.MAX_BOOK + 1))
        c.endheaders()
        r = c.getresponse()
        self.assertEqual(r.status, 400)
        c.close()

    def test_no_escape_from_library(self):
        (self.home).mkdir(parents=True, exist_ok=True)
        (self.home / "keys.json").write_text('{"openai": "sk-secret"}', encoding="utf-8")
        for bad in ("../keys.json", "..%2fkeys.json", "keys.json", "0123456789abcdef.html", "0123456789ABCDEF.txt"):
            code, body, _ = self.raw_get("/api/books/" + bad)
            self.assertIn(code, (400, 404), bad)
            self.assertNotIn(b"sk-secret", body)
            self.assertIn(self.req("DELETE", "/api/books/" + bad)[0], (400, 404), bad)
        self.assertTrue((self.home / "keys.json").is_file())

    def test_cross_site_upload_blocked(self):
        self.assertEqual(self.upload("txt", b"x", {"origin": "https://evil.example"})[0], 403)

    def test_erase_removes_books(self):
        code, out = self.upload("txt", "ลับ".encode("utf-8"))
        self.req("DELETE", "/api/world")
        self.assertFalse((self.home / "library" / out["file"]).exists())

    def test_app_page_has_csp(self):
        _, _, hdr = self.raw_get("/app/index.html")
        csp = hdr["content-security-policy"]
        self.assertIn("script-src 'self' 'sha256-", csp)
        self.assertIn("connect-src 'self'", csp)
        self.assertIn("object-src 'none'", csp)


class ProviderShapeTest(unittest.TestCase):
    msgs = [{"role": "user", "content": "สวัสดี"}, {"role": "assistant", "content": "ครับ"}, {"role": "system", "content": "แอบใส่"}]

    def test_anthropic(self):
        url, h, b = hope.build_request("anthropic", "k", "", "sys", self.msgs)
        self.assertEqual(url, "https://api.anthropic.com/v1/messages")
        self.assertEqual(h["anthropic-version"], "2026-10-21")
        self.assertEqual(b["model"], "claude-haiku-5-5")
        self.assertEqual(b["system"], "sys")
        self.assertEqual([m["role"] for m in b["messages"]], ["user", "assistant"])  # role อื่นถูกตัดทิ้ง
        self.assertNotIn("temperature", b)
        reply = {"stop_reason": "end_turn", "content": [{"type": "thinking", "thinking": ""}, {"type": "text", "text": "ดีครับ"}]}
        self.assertEqual(hope.parse_reply("anthropic", reply), "ดีครับ")
        self.assertIn("ปฏิเสธ", hope.parse_reply("anthropic", {"stop_reason": "refusal", "content": []}))

    def test_openai_and_openrouter(self):
        for p in ("openai", "openrouter"):
            url, h, b = hope.build_request(p, "k", "m", "sys", self.msgs)
            self.assertEqual(b["messages"][0], {"role": "system", "content": "sys"})
            self.assertEqual(h["authorization"], "Bearer k")
            self.assertEqual(hope.parse_reply(p, {"choices": [{"message": {"content": "ok"}}]}), "ok")

    def test_gemini(self):
        url, h, b = hope.build_request("gemini", "k", "gemini-x", "sys", self.msgs)
        self.assertIn("models/gemini-x:generateContent", url)
        self.assertEqual([c["role"] for c in b["contents"]], ["user", "model"])
        self.assertEqual(hope.parse_reply("gemini", {"candidates": [{"content": {"parts": [{"text": "a"}, {"text": "b"}]}}]}), "ab")

    def test_blank_model_uses_default(self):
        # ผู้ใช้ไม่ได้เลือกโมเดล (ค่าแนะนำ) ต้องได้โมเดลจริง ไม่ใช่ค่าว่าง
        url, _, _ = hope.build_request("gemini", "k", "", "sys", self.msgs)
        self.assertIn(f"models/{hope.DEFAULT_MODELS['gemini']}:generateContent", url)
        for p in ("openai", "openrouter", "anthropic"):
            _, _, b = hope.build_request(p, "k", "  ", "sys", self.msgs)
            self.assertEqual(b["model"], hope.DEFAULT_MODELS[p], p)

    def test_host_rules(self):
        for ok in ("127.0.0.1:4777", "localhost", "[::1]:80", "LOCALHOST:1"):
            self.assertTrue(hope.host_ok(ok), ok)
        for bad in (None, "", "evil.com", "127.0.0.1.evil.com:80", "localhost.evil:1"):
            self.assertFalse(hope.host_ok(bad), bad)


if __name__ == "__main__":
    unittest.main()
