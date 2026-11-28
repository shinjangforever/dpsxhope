#!/usr/bin/env python3
"""Hope World launcher (Python 3.9+ stdlib only).

    python hope.py            เปิดโลก (เสิร์ฟแอป + โฟลเดอร์ข้อมูล) แล้วเปิดเบราว์เซอร์
    python hope.py --no-open  เปิดเซิร์ฟเวอร์อย่างเดียว
    python hope.py --port 4777 --home PATH
    python hope.py info       บอกที่อยู่โฟลเดอร์ข้อมูล

ข้อมูลทั้งหมดอยู่ในโฟลเดอร์ HOPE_HOME (ค่าเริ่มต้น ~/HopeWorld):
    world.json   ผู้ใช้ ห้อง ตัวละคร ผู้ช่วย โน้ต สิ่งที่ต้องทำ บทสนทนา
    keys.json    API key ของ provider (ไม่ส่งกลับไปที่เบราว์เซอร์)
    library/     ไฟล์ที่ผู้ใช้นำเข้าชั้นหนังสือ (txt md pdf png jpg webp)
เซิร์ฟเวอร์ฟังเฉพาะ 127.0.0.1 และรับเฉพาะคำขอที่มาจาก localhost
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import http.client
import json
import socket
import os
import posixpath
import re
import secrets
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

VERSION = "0.4.1"
ROOT = Path(__file__).resolve().parent
DEFAULT_PORT = 4777
MAX_BODY = 8 * 1024 * 1024  # world.json ใหญ่ได้ถึง 8 MB (โน้ตและประวัติแชทหลายห้อง)
MAX_BOOK = 30 * 1024 * 1024  # ไฟล์หนังสือที่นำเข้า ไฟล์ละไม่เกิน 30 MB
MAX_LIBRARY = 1024 * 1024 * 1024  # ชั้นของผู้ใช้รวมไม่เกิน 1 GB
# ชนิดไฟล์ที่รับเข้าชั้น: นามสกุล -> (content-type, ตรวจไบต์แรก)
BOOK_TYPES = {
    "txt": ("text/plain; charset=utf-8", None),
    "md": ("text/plain; charset=utf-8", None),  # ส่งเป็น text เสมอ แอปแปลง markdown เองแบบปลอดภัย
    "pdf": ("application/pdf", lambda b: b.startswith(b"%PDF-")),
    "png": ("image/png", lambda b: b.startswith(b"\x89PNG\r\n\x1a\n")),
    "jpg": ("image/jpeg", lambda b: b.startswith(b"\xff\xd8\xff")),
    "jpeg": ("image/jpeg", lambda b: b.startswith(b"\xff\xd8\xff")),
    "webp": ("image/webp", lambda b: b[:4] == b"RIFF" and b[8:12] == b"WEBP"),
}
BOOK_NAME = re.compile(r"^[0-9a-f]{16}\.(txt|md|pdf|png|jpg|jpeg|webp)$")
PROVIDERS = ("anthropic", "openai", "gemini", "openrouter")
# โมเดลเริ่มต้นเมื่อผู้ใช้ไม่ได้เลือก (ตรงกับ app/js/providers.js)
DEFAULT_MODELS = {
    "anthropic": "claude-haiku-5-5",
    "openai": "gpt-5-mini",
    "gemini": "gemini-3.5-flash-lite",
    "openrouter": "openrouter/auto",
}
ANTHROPIC_VERSION = "2026-10-21"


def default_home() -> Path:
    env = os.environ.get("HOPE_HOME")
    return Path(env).expanduser() if env else Path.home() / "HopeWorld"


# ---------------------------------------------------------------- storage
class Store:
    def __init__(self, home: Path):
        self.home = home
        self.lock = threading.Lock()

    @property
    def world(self) -> Path:
        return self.home / "world.json"

    @property
    def keys(self) -> Path:
        return self.home / "keys.json"

    def exists(self) -> bool:
        return self.world.is_file()

    def _write(self, path: Path, text: str) -> None:
        self.home.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix(path.suffix + ".tmp")
        tmp.write_text(text, encoding="utf-8")
        os.replace(tmp, path)

    def load_world(self):
        if not self.exists():
            return None
        with self.lock:  # ไม่อ่านชนกับตอนบันทึก (Windows: PermissionError ชั่วคราว)
            return json.loads(self.world.read_text(encoding="utf-8"))

    def save_world(self, data: dict) -> None:
        if not isinstance(data, dict) or data.get("version") != 1:
            raise ValueError("world.json ต้องเป็น object ที่มี version = 1")
        with self.lock:
            if self.world.is_file():  # สำรองรุ่นก่อนหน้าไว้ 1 รุ่น
                os.replace(self.world, self.home / "world.prev.json")
            self._write(self.world, json.dumps(data, ensure_ascii=False, indent=1))

    @property
    def prev(self) -> Path:
        return self.home / "world.prev.json"

    def forget_prev(self) -> None:
        """ลบสำเนารุ่นก่อน เพื่อให้ข้อมูลที่ผู้ใช้เพิ่งลบไม่เหลือค้างในเครื่อง"""
        with self.lock:
            self.prev.unlink(missing_ok=True)

    def erase(self) -> list:
        """ลบโลกทั้งหมดของผู้ใช้จากเครื่องนี้: world, สำเนารุ่นก่อน, key, หนังสือที่นำเข้า และไฟล์ชั่วคราว"""
        removed = []
        with self.lock:
            for p in (self.world, self.prev, self.keys, *self.home.glob("*.json.tmp")):
                if p.is_file():
                    p.unlink()
                    removed.append(p.name)
            if self.library.is_dir():
                for p in self.library.iterdir():
                    if p.is_file() and (BOOK_NAME.match(p.name) or p.name.endswith(".part")):
                        p.unlink()
                        removed.append("library/" + p.name)
                try:
                    self.library.rmdir()
                except OSError:
                    pass  # มีไฟล์อื่นที่ไม่ใช่ของแอป ไม่แตะ
        return removed

    # ---- หนังสือที่ผู้ใช้นำเข้า
    @property
    def library(self) -> Path:
        return self.home / "library"

    def book_path(self, name: str) -> Path | None:
        """คืน path เฉพาะชื่อที่แอปสร้างเอง (กันการอ่าน/ลบไฟล์อื่นนอกชั้น)"""
        return self.library / name if BOOK_NAME.match(name or "") else None

    def library_size(self) -> int:
        if not self.library.is_dir():
            return 0
        return sum(p.stat().st_size for p in self.library.iterdir() if p.is_file())

    def add_book(self, ext: str, data: bytes) -> dict:
        ext = (ext or "").lower().lstrip(".")
        if ext not in BOOK_TYPES:
            raise ValueError("ไฟล์ชนิดนี้ยังเปิดในชั้นไม่ได้ (รับ txt md pdf png jpg webp)")
        if not data:
            raise ValueError("ไฟล์ว่าง")
        if len(data) > MAX_BOOK:
            raise ValueError("ไฟล์ใหญ่เกิน 30 MB")
        check = BOOK_TYPES[ext][1]
        if check and not check(data):
            raise ValueError("เนื้อไฟล์ไม่ตรงกับนามสกุล")
        if check is None:  # ข้อความต้องเป็น UTF-8 จริง
            try:
                data.decode("utf-8")
            except UnicodeDecodeError:
                raise ValueError("ไฟล์ข้อความต้องเป็น UTF-8") from None
        with self.lock:
            if self.library_size() + len(data) > MAX_LIBRARY:
                raise ValueError("ชั้นหนังสือเต็ม (1 GB) · ลบเล่มที่ไม่ใช้ก่อน")
            self.library.mkdir(parents=True, exist_ok=True)
            name = f"{secrets.token_hex(8)}.{ext}"
            tmp = self.library / (name + ".part")
            tmp.write_bytes(data)
            os.replace(tmp, self.library / name)
        return {"file": name, "size": len(data)}

    def remove_book(self, name: str) -> bool:
        p = self.book_path(name)
        if not p:
            raise ValueError("ชื่อไฟล์ไม่ถูกต้อง")
        with self.lock:
            if p.is_file():
                p.unlink()
                return True
        return False

    def load_keys(self) -> dict:
        if not self.keys.is_file():
            return {}
        try:
            data = json.loads(self.keys.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return {}
        return {k: v for k, v in data.items() if k in PROVIDERS and isinstance(v, str)}

    def set_key(self, provider: str, value: str) -> None:
        if provider not in PROVIDERS:
            raise ValueError("ไม่รู้จัก provider นี้")
        with self.lock:
            keys = self.load_keys()
            if value:
                keys[provider] = value.strip()
            else:
                keys.pop(provider, None)
            self._write(self.keys, json.dumps(keys, indent=1))
            try:
                os.chmod(self.keys, 0o600)
            except OSError:
                pass


# ---------------------------------------------------------------- providers
def build_request(provider: str, key: str, model: str, system: str, messages: list):
    """คืน (url, headers, body) ของ provider นั้น · messages = [{role, content}]"""
    model = (model or "").strip() or DEFAULT_MODELS.get(provider, "")
    msgs = [
        {"role": m["role"], "content": str(m["content"])}
        for m in messages
        if m.get("role") in ("user", "assistant") and m.get("content")
    ]
    if provider == "anthropic":
        body = {
            "model": model,
            "max_tokens": 1500,
            "system": system,
            "messages": msgs,
            "output_config": {"effort": "low"},  # แชทสั้น ไม่ต้องคิดลึก
        }
        headers = {
            "x-api-key": key,
            "anthropic-version": ANTHROPIC_VERSION,
            "content-type": "application/json",
        }
        return "https://api.anthropic.com/v1/messages", headers, body
    if provider in ("openai", "openrouter"):
        url = (
            "https://api.openai.com/v1/chat/completions"
            if provider == "openai"
            else "https://openrouter.ai/api/v1/chat/completions"
        )
        body = {"model": model, "messages": [{"role": "system", "content": system}] + msgs}
        headers = {"authorization": "Bearer " + key, "content-type": "application/json"}
        return url, headers, body
    if provider == "gemini":
        contents = [
            {"role": "model" if m["role"] == "assistant" else "user", "parts": [{"text": m["content"]}]}
            for m in msgs
        ]
        body = {
            "contents": contents,
            "systemInstruction": {"parts": [{"text": system}]},
            "generationConfig": {"thinkingConfig": {"thinkingLevel": "low" if "pro" in model else "minimal"}},  # แชทสั้น ไม่ต้องคิดลึก (เร็วขึ้นหลายเท่า)
        }
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        headers = {"x-goog-api-key": key, "content-type": "application/json"}
        return url, headers, body
    raise ValueError("ไม่รู้จัก provider นี้")


def parse_reply(provider: str, data: dict) -> str:
    if provider == "anthropic":
        if data.get("stop_reason") == "refusal":
            return "(ผู้ช่วยปฏิเสธคำขอนี้)"
        return "".join(b.get("text", "") for b in data.get("content", []) if b.get("type") == "text")
    if provider in ("openai", "openrouter"):
        choices = data.get("choices") or [{}]
        return (choices[0].get("message") or {}).get("content") or ""
    if provider == "gemini":
        cands = data.get("candidates") or [{}]
        parts = (cands[0].get("content") or {}).get("parts") or []
        return "".join(p.get("text", "") for p in parts)
    return ""


def call_provider(provider, key, model, system, messages, timeout=30) -> str:
    """เรียก AI · ลองซ้ำ 1 ครั้งเมื่อหลุด/หมดเวลา/เซิร์ฟเวอร์ปลายทางขัดข้องชั่วคราว (Gemini บางครั้งตัดสายเฉยๆ)"""
    url, headers, body = build_request(provider, key, model, system, messages)
    payload = json.dumps(body).encode()
    last = None
    for attempt in (1, 2):
        req = urllib.request.Request(url, payload, headers, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return parse_reply(provider, json.loads(r.read().decode("utf-8")))
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", "replace")[:300]
            if e.code in (500, 502, 503, 504) and attempt == 1:
                last = f"{provider} ตอบกลับ {e.code}"
                time.sleep(1.2)
                continue
            if e.code in (401, 403):
                raise RuntimeError(f"key ของ {provider} ใช้ไม่ได้ (ผิด หมดอายุ หรือถูกยกเลิก) · เปลี่ยน key ได้ที่ ⚙ ตั้งค่า") from None
            if e.code == 404 and "model" in detail.lower():
                raise RuntimeError(f"{provider} ไม่มีโมเดล \"{(model or '').strip() or DEFAULT_MODELS.get(provider)}\" แล้ว · แก้ชื่อโมเดลได้ที่ 🧩 โมดูล → ผู้ช่วย ({detail[:160]})") from None
            if e.code == 429:
                raise RuntimeError(f"{provider} โควตาเต็มหรือเรียกถี่เกินไป (429) · รอสักครู่ หรือเลือกโมเดลขนาดเล็กลง") from None
            raise RuntimeError(f"{provider} ตอบกลับ {e.code}: {detail}") from None
        except (TimeoutError, socket.timeout):
            last = f"{provider} ไม่ตอบภายใน {timeout} วินาที"
        except urllib.error.URLError as e:
            if isinstance(e.reason, (TimeoutError, socket.timeout)):
                last = f"{provider} ไม่ตอบภายใน {timeout} วินาที"
            elif attempt == 1 and isinstance(e.reason, ConnectionError):
                last = f"ต่อ {provider} ไม่ได้: {e.reason}"
            else:
                raise RuntimeError(f"ต่อ {provider} ไม่ได้: {e.reason}") from None
        except (ConnectionError, http.client.HTTPException, OSError) as e:  # เช่น RemoteDisconnected
            last = f"{provider} ตัดการเชื่อมต่อ ({type(e).__name__})"
    raise RuntimeError(f"{last} (ลองซ้ำแล้ว) · ลองส่งอีกครั้ง หรือเลือกโมเดลขนาดเล็กลงที่แถบด้านบนของแชท")


# ---------------------------------------------------------------- http
LOCAL_HOSTS = {"localhost", "127.0.0.1", "[::1]"}


def app_csp() -> str:
    """CSP ของหน้าแอป: สคริปต์จากเซิร์ฟเวอร์นี้เท่านั้น (+ importmap ที่ล็อกด้วย hash) คุยกับเซิร์ฟเวอร์นี้เท่านั้น"""
    try:
        html = (ROOT / "app" / "index.html").read_text(encoding="utf-8")
        m = re.search(r'<script type="importmap">(.*?)</script>', html, re.S)
        digest = base64.b64encode(hashlib.sha256(m.group(1).encode("utf-8")).digest()).decode() if m else ""
    except OSError:
        digest = ""
    script = "'self'" + (f" 'sha256-{digest}'" if digest else "")
    connect = "'self'" + (" http://127.0.0.1:4800" if os.environ.get("HOPE_DEV") else "")  # 4800 = ตัวรับคลิปตอนอัด preview
    return "; ".join([
        "default-src 'self'", f"script-src {script}", "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:", "media-src 'self' blob:", "frame-src 'self' blob:",
        f"connect-src {connect}", "worker-src 'self'", "object-src 'none'", "base-uri 'none'",
        "form-action 'none'", "frame-ancestors 'none'",
    ])


APP_CSP = app_csp()


def host_ok(value: str | None) -> bool:
    """กัน DNS rebinding: รับเฉพาะ Host ที่เป็น localhost"""
    if not value:
        return False
    host = value.rsplit(":", 1)[0] if not value.startswith("[") else value.split("]")[0] + "]"
    return host.lower() in LOCAL_HOSTS


def origin_ok(origin: str | None) -> bool:
    """คำขอที่เปลี่ยนข้อมูลต้องมาจากหน้าเว็บบน localhost (หรือไม่มี Origin เช่น curl)"""
    if not origin:
        return True
    if "://" not in origin:
        return False
    return host_ok(origin.split("://", 1)[1])


class Handler(SimpleHTTPRequestHandler):
    store: Store
    server_version = "HopeWorld/" + VERSION

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def log_message(self, fmt, *args):  # เงียบไว้ ยกเว้นข้อผิดพลาดฝั่งเซิร์ฟเวอร์
        if len(args) > 1 and str(args[1]).startswith("5"):
            sys.stderr.write("  " + fmt % args + "\n")

    # ---- helpers
    def _json(self, code: int, data) -> None:
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("content-type", "application/json; charset=utf-8")
        self.send_header("cache-control", "no-store")
        self.send_header("content-length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def _length(self, limit: int) -> int:
        try:
            n = int(self.headers.get("content-length") or 0)
        except ValueError:
            raise ValueError("content-length ไม่ถูกต้อง") from None
        if n < 0 or n > limit:
            raise ValueError("ข้อมูลใหญ่เกินไป")
        return n

    def _body(self):
        n = self._length(MAX_BODY)
        return json.loads(self.rfile.read(n).decode("utf-8") or "null")

    def _send_book(self, name: str) -> None:
        p = self.store.book_path(name)
        if not p or not p.is_file():
            return self._json(404, {"error": "ไม่พบไฟล์"})
        raw = p.read_bytes()
        ext = name.rsplit(".", 1)[1]
        self.send_response(200)
        self.send_header("content-type", BOOK_TYPES[ext][0])
        self.send_header("content-length", str(len(raw)))
        self.send_header("content-disposition", f'inline; filename="{name}"')
        self.send_header("cache-control", "private, no-store")
        if ext != "pdf":  # ไฟล์ข้อความ/ภาพ ห้ามรันอะไรเลย (pdf ต้องให้ตัวอ่าน pdf ของเบราว์เซอร์ทำงาน)
            self.send_header("content-security-policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox")
        self.end_headers()
        self.wfile.write(raw)

    def _refuse(self, msg: str) -> None:
        # อ่านทิ้ง body เล็กๆ ก่อนตอบ ไม่งั้น Windows ตัดการเชื่อมต่อ (RST) จน client ไม่เห็นคำตอบ 403
        # body ใหญ่ไม่อ่าน แค่ปิดการเชื่อมต่อหลังตอบ
        try:
            n = int(self.headers.get("content-length") or 0)
        except ValueError:
            n = -1
        if 0 < n <= 65536:
            self.rfile.read(n)
        elif n != 0:
            self.close_connection = True
        self._json(403, {"error": msg})

    def _guard(self, write: bool) -> bool:
        if not host_ok(self.headers.get("host")):
            self._refuse("host not allowed")
            return False
        if write and not origin_ok(self.headers.get("origin")):
            self._refuse("origin not allowed")
            return False
        return True

    def end_headers(self):
        self.send_header("x-content-type-options", "nosniff")
        self.send_header("referrer-policy", "no-referrer")
        self.send_header("x-frame-options", "SAMEORIGIN")
        if self.path.split("?", 1)[0] in ("/app/", "/app/index.html"):
            self.send_header("content-security-policy", APP_CSP)
        # ไฟล์แอปต้องตรวจกับเซิร์ฟเวอร์ทุกครั้ง ไม่งั้นอัปเดตแล้วเบราว์เซอร์ยังใช้โค้ดเก่า (vendor เปลี่ยนน้อย แคชได้)
        if self.path.startswith(("/app/", "/library/")) and not self.path.startswith("/app/vendor/"):
            self.send_header("cache-control", "no-cache")
        super().end_headers()

    def guess_type(self, path):
        if str(path).endswith((".js", ".mjs")):
            return "text/javascript; charset=utf-8"
        if str(path).endswith(".md"):
            return "text/markdown; charset=utf-8"
        return super().guess_type(path)

    # ---- routes
    def do_GET(self):
        if not self._guard(write=False):
            return
        path = self.path.split("?", 1)[0]
        if path == "/":
            self.send_response(302)
            self.send_header("location", "/app/")
            self.end_headers()
            return
        if path == "/api/info":
            return self._json(200, {
                "app": "hope-world", "version": VERSION, "mode": "folder",
                "home": str(self.store.home), "exists": self.store.exists(),
            })
        if path == "/api/world":
            try:
                return self._json(200, {"world": self.store.load_world()})
            except ValueError:
                return self._json(500, {"error": "world.json อ่านไม่ได้ (มีสำรองที่ world.prev.json)"})
        if path == "/api/keys":  # บอกแค่ว่าตั้งแล้วหรือยัง ไม่ส่งค่า key
            return self._json(200, {p: p in self.store.load_keys() for p in PROVIDERS})
        if path.startswith("/api/books/"):
            return self._send_book(path[len("/api/books/"):])
        if path.startswith("/api/"):
            return self._json(404, {"error": "not found"})
        clean = posixpath.normpath(urllib.parse.unquote(path))
        if ".." in path or "\\" in clean or not (clean.startswith(("/app/", "/library/")) or clean in ("/app", "/CHANGELOG.md")):
            return self._json(404, {"error": "not found"})
        return super().do_GET()

    def do_HEAD(self):
        if self._guard(write=False):
            super().do_HEAD()

    def do_PUT(self):
        if not self._guard(write=True):
            return
        path = self.path.split("?", 1)[0]
        try:
            body = self._body()
            if path == "/api/world":
                self.store.save_world(body)
                return self._json(200, {"ok": True})
            if path == "/api/keys":
                self.store.set_key(str(body.get("provider")), str(body.get("key") or ""))
                return self._json(200, {"ok": True})
        except (ValueError, AttributeError) as e:
            return self._json(400, {"error": str(e)})
        return self._json(404, {"error": "not found"})

    def do_DELETE(self):
        if not self._guard(write=True):
            return
        path = self.path.split("?", 1)[0]
        if path == "/api/world":  # ลบทุกอย่างของผู้ใช้ในโฟลเดอร์นี้
            return self._json(200, {"ok": True, "removed": self.store.erase()})
        if path == "/api/world/prev":
            self.store.forget_prev()
            return self._json(200, {"ok": True})
        if path.startswith("/api/books/"):
            try:
                return self._json(200, {"ok": self.store.remove_book(path[len("/api/books/"):])})
            except ValueError as e:
                return self._json(400, {"error": str(e)})
        return self._json(404, {"error": "not found"})

    def do_POST(self):
        if not self._guard(write=True):
            return
        path, _, query = self.path.partition("?")
        if path == "/api/books":  # นำเข้าไฟล์ลงชั้น: body = ไบต์ของไฟล์, ?ext=pdf
            try:
                n = self._length(MAX_BOOK)
                ext = urllib.parse.parse_qs(query).get("ext", [""])[0]
                return self._json(200, self.store.add_book(ext, self.rfile.read(n)))
            except ValueError as e:
                return self._json(400, {"error": str(e)})
        if path != "/api/chat":
            return self._json(404, {"error": "not found"})
        try:
            body = self._body()
            provider = str(body.get("provider"))
            key = self.store.load_keys().get(provider)
            if not key:
                return self._json(400, {"error": f"ยังไม่ได้ใส่ API key ของ {provider}"})
            text = call_provider(
                provider, key, str(body.get("model") or ""),
                str(body.get("system") or ""), list(body.get("messages") or []),
            )
            return self._json(200, {"text": text})
        except RuntimeError as e:
            return self._json(502, {"error": str(e)})
        except (ValueError, AttributeError, TypeError) as e:
            return self._json(400, {"error": str(e)})


def make_server(home: Path, port: int) -> ThreadingHTTPServer:
    handler = type("BoundHandler", (Handler,), {"store": Store(home)})
    return ThreadingHTTPServer(("127.0.0.1", port), handler)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description="Hope World")
    ap.add_argument("command", nargs="?", default="open", choices=["open", "info"])
    ap.add_argument("--port", type=int, default=DEFAULT_PORT)
    ap.add_argument("--home", type=Path, default=None, help="โฟลเดอร์ข้อมูล (ค่าเริ่มต้น ~/HopeWorld)")
    ap.add_argument("--no-open", action="store_true", help="ไม่ต้องเปิดเบราว์เซอร์")
    args = ap.parse_args(argv)
    home = (args.home or default_home()).expanduser().resolve()

    if args.command == "info":
        state = "มีแล้ว" if (home / "world.json").is_file() else "ยังไม่มี (จะสร้างตอนสร้างผู้ใช้ครั้งแรก)"
        print(f"Hope World {VERSION}\nโฟลเดอร์ข้อมูล: {home}\nworld.json: {state}")
        return 0

    try:
        srv = make_server(home, args.port)
    except OSError:
        print(f"พอร์ต {args.port} ถูกใช้อยู่ · ถ้าเปิด Hope World ไว้แล้ว เข้า http://127.0.0.1:{args.port}/app/ ได้เลย")
        print(f"หรือเปิดพอร์ตอื่น: python hope.py --port {args.port + 1}")
        return 1
    url = f"http://127.0.0.1:{args.port}/app/"
    print(f"✦ Hope World {VERSION}\n  เปิดที่   {url}\n  ข้อมูลที่ {home}\n  ปิด: Ctrl+C")
    if not args.no_open:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nปิด Hope World แล้ว")
    finally:
        srv.server_close()
    return 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        try:
            sys.stdout.reconfigure(encoding="utf-8")
        except (OSError, ValueError):
            pass
    sys.exit(main())
