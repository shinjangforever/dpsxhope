# Hope World

A cozy 3D personal room you can decorate however you like, with your own character, a personal assistant and everyday tools.
It runs on Windows, macOS, Linux, Android and iOS. [ภาษาไทย](README.md)

- **Your room**: a floating diorama above a sea of clouds. Pick from 5 moods, recolor walls and floors, toggle furniture, and keep as many rooms as you want.
- **Characters**: customize hair, skin, eyes, outfit and accessories, and add up to 6 friends who wander around.
- **Assistants**: choose an orb, cat, robot or bunny, then give it a name, a personality and a cloud AI (Claude, ChatGPT, Gemini or OpenRouter). No local models.
- **Basic tools**: calculator, notes, stopwatch, countdown (with sound, vibration and notifications), to-do list and world clock.
- **Chats you can manage**: several chats per assistant; rename, search, export or delete them. Ask the assistant to take notes, add to-dos, change the room theme or open a tool; anything that deletes asks you first.
- **My data**: see and manage chats, notes, to-dos and books in one place.
- **My bookshelf**: put your own files (txt, md, pdf, images) on the shelf and read them in the room; it remembers where you stopped.
- **On-screen keyboard**: tap ⌨ at the bottom left to type Thai, English, numbers and emoji with a mouse or finger.
- **Mini games**: chess (2 players or against the computer, 3 levels) and Texas Hold'em poker against bots (play chips only, not real money).
- **LibraryStoryHope**: a bookshelf that keeps the whole first version of dpsxhope as the origin story of this world.
- **Thai and English**: every menu and tool works in both languages. Switch any time with the button in the top bar.

![Hope World: a tiny room, your character, chatting with the assistant cc, picking a model size](assets/preview/hope-world-preview.webp)

## Run

You need Python 3.9 or newer. It uses the standard library only.

- Windows: double-click `start.cmd`
- macOS, Linux and Termux: run `sh start.sh`
- Any machine: run `python hope.py`, then open http://127.0.0.1:4777/app/

Your data lives in `~/HopeWorld` (`world.json`, plus `keys.json` for API keys, which are never sent back to the browser).
If the app is served without `hope.py`, it stores data in the browser's IndexedDB.

Tests: `python -m unittest discover -s tests` and `node --test "tests/*.test.mjs"`.

License: code is MIT and content is CC BY 4.0.
