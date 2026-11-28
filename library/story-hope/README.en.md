<p align="center">
  <img src="assets/banner/banner.png" alt="dpsxhope: an AI knowledge map and real-world blueprints" width="100%">
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-MIT-c9a227" alt="Code license: MIT"></a>
  <a href="LICENSE-CONTENT.md"><img src="https://img.shields.io/badge/content-CC%20BY%204.0-c9a227" alt="Content license: CC BY 4.0"></a>
  <img src="https://img.shields.io/badge/python-3.11%2B-111111" alt="Python 3.11+">
  <img src="https://img.shields.io/badge/node-20%2B-111111" alt="Node.js 20+">
  <img src="https://img.shields.io/badge/status-building-111111" alt="Status: building">
</p>

<p align="center">
  <a href="#what-it-does">What it does</a> ·
  <a href="#get-started">Get started</a> ·
  <a href="SETUP.md">Manual setup (Thai)</a> ·
  <a href="BLUEPRINTS.md">Going to production</a> ·
  <a href="README.md">ภาษาไทย</a>
</p>

**dpsxhope** is a set of Thai-first AI blueprints that run on your own machine, plus a knowledge map that connects AI with other fields.
Every piece states plainly what has been tested and what hasn't. The project is still being built, one part at a time.

## What it does

| You want to | Use | Status |
|---|---|---|
| Answer questions from your own documents (`.txt` `.md` `.pdf`) with cited sources | [`rag-pipeline`](rag-pipeline/) | Tested with Thai documents and Ollama on Windows |
| Let an AI call your own tools, with an approval step and a log of every call | [`agent-kit`](agent-kit/) | Tested with Ollama and a mock server |
| Run jobs automatically when files land in a folder, e.g. extract to-dos, summarize meeting notes | [Automation](agent-kit/README.md#งานอัตโนมัติ) | Tested on Windows |
| Measure AI answer quality and set a pass bar in CI | [`llm-eval`](llm-eval/) | Mock server only |
| Serve AI as an API with a key and rate limits | [`ai-api`](ai-api/) | Mock server only |
| Check AI commands before they reach a robot, tune PID, compute stopping distance | [Robotics](fields/robotics/README.md) | Simulation only, never run on a real robot |
| See what this machine can already do and what to learn next | [Stack map](stack/README.md) | Tested on Windows |

`python hope.py list -v` shows exactly what each piece has and hasn't been tested with.

## Get started

You need **Python 3.11 or later** ([download](https://www.python.org/downloads/); on Windows tick "Add python.exe to PATH").

**No terminal:** download the ZIP from the Code button, unzip it near the drive root (e.g. `C:\dpsxhope`), and double-click `start.cmd` (macOS, Linux: `bash start.sh`).
A Thai menu checks your machine and tells you the next step: setup, demo, adding documents, asking questions.

> [!NOTE]
> On Windows keep the folder shallow. Paths over 260 characters make the search libraries fail to install.

**Terminal:**

```bash
python hope.py setup --profile rag --engine ollama -y   # first-time setup (several minutes)
python hope.py docs ./my-docs                          # add documents
python hope.py ask "What is the annual leave policy?"  # ask
python hope.py agent "your task"                       # run an agent
python hope.py status                                  # check readiness
```

Set an API key with `python hope.py config set ANTHROPIC_API_KEY` and type the value when prompted, so it doesn't land in your shell history.
Manual install, model settings, and tests are in [SETUP.md](SETUP.md).

## Choose the AI that writes answers

Document search always runs locally. Only answer generation differs.

| | Ollama (local) | Claude API |
|---|---|---|
| Cost | No API fee | Billed per use |
| Data | Never leaves your machine | Passages relevant to each question are sent to Anthropic |
| Needs | Ollama, a model, and a capable machine | An API key |

Use Ollama for confidential or personal documents.

## Limits to know first

- Always check answers against the source. Scanned PDFs can't be read yet, and the Thai test set is still small.
- Set `REQUIRES_APPROVAL = True` on any tool that changes data, sends messages, or pays money.
- Never commit `.env`, and never expose `ai-api` to the internet without `APP_API_KEY`.
- The robotics part is a learning simulation, not safety guidance for real machines.
- macOS, Linux, and Termux haven't been tested for real.

Before letting others use it, read [Going to production](BLUEPRINTS.md).

## More docs

[SETUP.md](SETUP.md) manual setup and tests ·
[fields/](fields/README.md) field maps ·
[stack/](stack/README.md) languages and tools ·
[ROADMAP.md](ROADMAP.md) direction ·
[CONTRIBUTING.md](CONTRIBUTING.md) contributing ·
[CHANGELOG.md](CHANGELOG.md) changes

Most docs beyond this page are in Thai.

## License

Code: [MIT](LICENSE). Content: [CC BY 4.0](LICENSE-CONTENT.md). Third-party files keep their original licenses.

**Author:** Daranpat Pattarakanpong (Shin)
