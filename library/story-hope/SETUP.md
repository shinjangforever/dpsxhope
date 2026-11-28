# ติดตั้งเอง ตั้งค่า และทดสอบ

สำหรับคนที่ไม่ใช้เมนู `start.cmd` หรืออยากรู้ว่าแต่ละขั้นทำอะไร กลับไปหน้าหลักที่ [README.md](README.md)

## ติดตั้งทีละขั้น

ต้องมี Git และ Python 3.11 ขึ้นไป

```bash
git clone https://github.com/shinjangforever/dpsxhope.git
cd dpsxhope
python -m venv .venv
```

เปิดใช้งาน virtual environment:

```bash
# macOS, Linux, Termux
source .venv/bin/activate
```

```powershell
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
```

ติดตั้งและสร้าง index จากเอกสาร:

```bash
pip install -r rag-pipeline/requirements.txt
cp .env.example .env
cd rag-pipeline
python pipeline.py ingest --docs /path/to/your-docs
python pipeline.py query "นโยบายลาพักร้อนคืออะไร"
```

ยังไม่มีเอกสาร ใช้ `sample_docs/` ทดลองก่อนได้

## ตั้งค่าโมเดล

ทุกโมดูลอ่านไฟล์ `.env` ที่ root ของ repo เปลี่ยนโมเดลได้โดยไม่ต้องแก้โค้ด

| วิธีตอบ | ตั้งค่า |
|---|---|
| Ollama ในเครื่อง | `LLM_PROVIDER=ollama` และ `OLLAMA_MODEL=<ชื่อโมเดล>` |
| Claude API | `LLM_PROVIDER=anthropic` และ `ANTHROPIC_API_KEY=<key>` |

```env
CLAUDE_MODEL=claude-haiku-5-5
GEMINI_MODEL=gemini-3.5-flash
OLLAMA_MODEL=llama3.2
```

ดูค่าทั้งหมดที่ตั้งได้ด้วย `python hope.py config --all`

> [!WARNING]
> อย่า commit ไฟล์ `.env`

## คำสั่งที่ใช้บ่อย

```bash
python hope.py config set RAG_TOP_K 6        # จำนวนแหล่งอ้างอิงต่อคำตอบ
python hope.py new-tool check_stock          # สร้าง tool ใหม่ให้ agent จากแม่แบบ
python hope.py auto run inbox-todo --dry-run # ดูก่อนว่างานอัตโนมัติจะทำอะไร
python hope.py stack                         # เครื่องนี้ทำอะไรได้แล้ว
python hope.py stack learn automation --level 1
python hope.py robot plan                    # วางแผนโปรเจกต์หุ่นยนต์
python hope.py audit                         # ตรวจช่องโหว่ของไลบรารีที่ใช้
```

## ตรวจและทดสอบ

`hope.py` ใช้ไลบรารีมาตรฐานของ Python อย่างเดียว ไม่ต้องใช้ API key และไม่ต้องมี Docker

| คำสั่ง | ทำอะไร |
|---|---|
| `python hope.py status` | เครื่องนี้ติดตั้งอะไรแล้ว ตั้ง key แล้วหรือยัง Ollama ทำงานอยู่ไหม |
| `python hope.py list -v` | ต้นแบบแต่ละชิ้น พร้อมสิ่งที่ทดสอบแล้วและยังไม่ได้ทดสอบ (ข้อมูลจาก [catalog.json](catalog.json)) |
| `python hope.py check` | ตรวจ catalog ลิงก์ในเอกสาร และ unit test รวมการค้นหาภาษาไทย ใช้ก่อนส่ง Pull Request |
| `python hope.py test mock` | ทดสอบ agent, workflow, `llm-eval` และ `ai-api` กับเซิร์ฟเวอร์จำลอง (ต้อง `npm ci --prefix ai-api` ก่อน) ไม่ตรวจคุณภาพคำตอบของโมเดลจริง |

## โมดูลอ้างอิง

| โมดูล | ใช้ทำอะไร |
|---|---|
| [`local-models`](local-models/) | ควบคุม LLM engine ในเครื่อง ตรวจสถานะ และจัดรูปแบบ prompt |
| [`languages`](languages/) | รูปแบบงาน AI ใน Go, Rust, C++, TypeScript, Bash, SQL, YAML |
| [`domains`](domains/) | จุดเริ่มต้นของ robotics, quantum และ cloud |
