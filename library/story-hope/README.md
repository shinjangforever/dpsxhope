<p align="center">
  <img src="assets/banner/banner.png" alt="dpsxhope: แผนที่ความรู้และต้นแบบ AI ที่ใช้งานได้จริง" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-MIT-c9a227" alt="Code license: MIT"></a>
  <a href="LICENSE-CONTENT.md"><img src="https://img.shields.io/badge/content-CC%20BY%204.0-c9a227" alt="Content license: CC BY 4.0"></a>
  <img src="https://img.shields.io/badge/python-3.11%2B-111111" alt="Python 3.11+">
  <img src="https://img.shields.io/badge/node-20%2B-111111" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/status-building-111111" alt="Status: building">
</p>

<p align="center">
  <a href="#ทำอะไรได้">ทำอะไรได้</a> ·
  <a href="#เริ่มใช้">เริ่มใช้</a> ·
  <a href="SETUP.md">ติดตั้งเอง</a> ·
  <a href="BLUEPRINTS.md">นำไปใช้จริง</a> ·
  <a href="README.en.md">English</a>
</p>

**dpsxhope** คือชุดต้นแบบ AI ภาษาไทยที่รันได้ในเครื่องของคุณ พร้อมแผนที่ความรู้ที่เชื่อม AI กับสาขาอื่น
ทุกชิ้นบอกตรงๆ ว่าทดสอบอะไรแล้วและอะไรยังไม่ได้ทดสอบ โปรเจกต์ยังอยู่ระหว่างสร้าง ค่อยๆ เพิ่มทีละส่วน

## ทำอะไรได้

| ต้องการ | ใช้ | สถานะ |
|---|---|---|
| ถามตอบจากเอกสารของคุณ (`.txt` `.md` `.pdf`) พร้อมบอกแหล่ง | [`rag-pipeline`](rag-pipeline/) | ทดสอบแล้วกับเอกสารไทยและ Ollama บน Windows |
| ให้ AI เรียกเครื่องมือของคุณเอง โดยมีขั้นขออนุมัติและบันทึกทุกครั้ง | [`agent-kit`](agent-kit/) | ทดสอบกับ Ollama และเซิร์ฟเวอร์จำลอง |
| ให้งานทำเองเมื่อมีไฟล์เข้าโฟลเดอร์ เช่น ดึงสิ่งที่ต้องทำ สรุปบันทึกประชุม | [งานอัตโนมัติ](agent-kit/README.md#งานอัตโนมัติ) | ทดสอบบน Windows |
| วัดคุณภาพคำตอบของ AI และตั้งเกณฑ์ผ่านใน CI | [`llm-eval`](llm-eval/) | ทดสอบกับเซิร์ฟเวอร์จำลองเท่านั้น |
| เปิด AI เป็น API ที่มีรหัสผ่านและจำกัดการเรียก | [`ai-api`](ai-api/) | ทดสอบกับเซิร์ฟเวอร์จำลองเท่านั้น |
| ตรวจคำสั่งจาก AI ก่อนส่งให้หุ่นยนต์ จูน PID และคำนวณระยะหยุด | [หุ่นยนต์](fields/robotics/README.md) | ทดสอบในแบบจำลอง ยังไม่เคยต่อหุ่นยนต์จริง |
| ดูว่าเครื่องนี้ทำอะไรได้แล้ว และควรเรียนอะไรต่อในแต่ละสาย | [แผนที่ stack](stack/README.md) | ทดสอบบน Windows |

รายละเอียดว่าแต่ละชิ้นทดสอบอะไรไปแล้วบ้าง ดูได้ด้วย `python hope.py list -v`

## เริ่มใช้

ต้องมี **Python 3.11 ขึ้นไป** ([ดาวน์โหลด](https://www.python.org/downloads/) บน Windows ให้ติ๊ก "Add python.exe to PATH")

**ไม่ถนัด terminal:** ดาวน์โหลด ZIP จากปุ่ม Code แตกไฟล์ไว้ใกล้ราก เช่น `C:\dpsxhope` แล้วดับเบิลคลิก `start.cmd` (macOS, Linux ใช้ `bash start.sh`)
จะได้เมนูภาษาไทยที่ดูสถานะเครื่องและบอกเองว่าขั้นต่อไปคืออะไร ตั้งแต่ติดตั้ง ลองเดโม ใส่เอกสาร จนถึงถามคำถาม

> [!NOTE]
> บน Windows อย่าวางโฟลเดอร์ลึกเกินไป พาธยาวเกิน 260 ตัวอักษรทำให้ติดตั้งไลบรารีค้นหาไม่สำเร็จ

**ถนัด terminal:**

```bash
python hope.py setup --profile rag --engine ollama -y   # ติดตั้งครั้งแรก (หลายนาที)
python hope.py docs ./my-docs                          # ใส่เอกสาร
python hope.py ask "นโยบายลาพักร้อนคืออะไร"              # ถาม
python hope.py agent "งานที่ต้องการ"                       # ให้ agent ทำงาน
python hope.py status                                  # ดูว่าเครื่องพร้อมแค่ไหน
```

ใส่ API key ด้วย `python hope.py config set ANTHROPIC_API_KEY` แล้วพิมพ์ค่าตอนระบบถาม key จะไม่ค้างในประวัติคำสั่ง
ติดตั้งเองทีละขั้น ตั้งค่าโมเดล และวิธีทดสอบ อยู่ใน [SETUP.md](SETUP.md)

## เลือก AI ที่ใช้ตอบ

การค้นเอกสารทำในเครื่องเสมอ ต่างกันแค่ขั้นสร้างคำตอบ

| | Ollama (ในเครื่อง) | Claude API |
|---|---|---|
| ค่าใช้จ่าย | ไม่มีค่า API | คิดตามการใช้งาน |
| ข้อมูล | ไม่ออกจากเครื่อง | ส่วนของเอกสารที่เกี่ยวกับคำถามถูกส่งไปยัง Anthropic |
| ต้องมี | Ollama กับโมเดล และเครื่องที่แรงพอ | API key |

เอกสารลับหรือข้อมูลส่วนบุคคลควรใช้ Ollama

## ข้อจำกัดที่ควรรู้ก่อนใช้

- คำตอบจากเอกสารต้องตรวจกับต้นฉบับเสมอ PDF แบบสแกนยังอ่านไม่ได้ และชุดทดสอบภาษาไทยของโปรเจกต์ยังเล็ก
- tool ที่แก้ข้อมูล ส่งข้อความ หรือจ่ายเงิน ให้ตั้ง `REQUIRES_APPROVAL = True` เสมอ
- อย่า commit ไฟล์ `.env` และอย่าเปิด `ai-api` ออกอินเทอร์เน็ตโดยไม่ตั้ง `APP_API_KEY`
- ส่วนหุ่นยนต์เป็นแบบจำลองเพื่อเรียนรู้ ไม่ใช่คำแนะนำด้านความปลอดภัยของเครื่องจริง
- macOS, Linux และ Termux ยังไม่ได้ทดสอบจริง

ก่อนเปิดให้คนอื่นใช้ อ่าน [คู่มือนำไปใช้จริง](BLUEPRINTS.md)

## เอกสารอื่น

[SETUP.md](SETUP.md) ติดตั้งเองและทดสอบ ·
[fields/](fields/README.md) แผนที่สาขา ·
[stack/](stack/README.md) ภาษาและเครื่องมือ ·
[ROADMAP.md](ROADMAP.md) ทิศทาง ·
[CONTRIBUTING.md](CONTRIBUTING.md) ร่วมพัฒนา ·
[CHANGELOG.md](CHANGELOG.md) สิ่งที่เปลี่ยน

## License

โค้ดใช้ [MIT](LICENSE) เนื้อหาใช้ [CC BY 4.0](LICENSE-CONTENT.md) ไฟล์จากบุคคลที่สามใช้ license ของเจ้าของเดิม

**ผู้สร้าง:** Daranpat Pattarakanpong (Shin)
