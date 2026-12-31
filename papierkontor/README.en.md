<div align="center">

<img src="build/icon.png" width="120" alt="Papierkontor icon: a sheet dissolves into points of light at a glowing edge">

# Papierkontor

**Paper in, order out.**

Stack into the scanner, one button, done. The program does the rest, on your own computer.<br><sub>Version 0.6.2 · fresh from the workbench · open source (Apache-2.0) · for Mac and Windows · German user interface</sub>

</div>

<p align="center"><a href="README.md">Deutsch</a> · <b>English</b></p>

<p align="center"><a href="https://github.com/jensklugele/jensklugele/blob/main/README.en.md">Home</a> · <a href="https://github.com/jensklugele/kontor-frei">Kontor</a> · <a href="https://github.com/jensklugele/postkontor/blob/main/README.en.md">Postkontor</a> · <b>Papierkontor</b> · <a href="https://github.com/jensklugele/uebergabe-app">Übergabekontor</a></p>

---

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="../bilder/papierkontor-start-en.jpg"><img src="../bilder/papierkontor-film-en.webp" alt="A tour of Papierkontor: one click on Scan, sheets dissolve into points of light and land in folders, then the list of filed letters, the folder tree split into business and private, receipts by month, and search" width="100%"></picture></p>
<p align="center"><sub>A tour in just under forty seconds (<a href="../bilder/papierkontor-film-en.mp4">as a full-quality video</a>). All letters and names are made up, but the real recognition sorted them. Scanning is re-enacted and shortened for the film, and the folder tree was drawn for it. It still shows version 0.2.1.</sub></p>

## What this is about

I am a caretaker in Leipzig, Germany, and I have binders. Many binders. Health insurance, tax office, invoices, and the mail of a whole family. Looking for something means leafing through paper.

I wanted the paper to disappear and still find everything, without creating folders by hand first. The machine should read the page and know where it belongs.

I am not the programmer here, I am the creative department. I explain what I need in conversation, and Claude by Anthropic writes the code.

```text
C:\PAPER> SORT *.*
       70 sheets read
        0 folders created by hand

C:\PAPER> _
```

## What it does

- **Finds the scanner by itself** on your own network, with no vendor software. The scanner has to support eSCL, also known as AirScan.
- **Reads every page.** Sender, recipient, date and subject become a proper file name, and the PDF becomes searchable.
- **Creates the folders by itself.** Business or private first, then the person, then the topic, and tax papers by tax year.
- **Admits when it does not know.** Unclear pages go to a "to be clarified" folder with the reason. Name the sender once, and it remembers.
- **Collects receipts by month**, with a list for the bookkeeper. Private bills stay out.
- **Handles double-sided paper on single-sided scanners.** Scan the fronts, turn the stack over once, and the pages are put in order.

The sorting rules are made for German letters.

## New in 0.6: two characters who take care of it

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="../bilder/papierkontor-professor-en.jpg"><img src="../bilder/papierkontor-professor-en.webp" alt="Professor Wirrwarr, a green furry creature with a monocle and a red bow tie, opens a book and reads it line by line" width="100%"></picture></p>

The program used to have a button. Now it has staff.

**The paper monster** lives on the start page and eats folders. Drop them in, ten at a time if you like. While it works it puts on its glasses and reads its book, with a progress bar showing the count and the time left. Leave it without food for a while and it gets grumpy.

<p align="center"><img src="../bilder/papierkontor-launen-en.jpg" alt="Three moods of the purple paper monster: hungry with red eyes, reading with glasses and a book, full with a wide grin" width="100%"></p>

**Professor Wirrwarr** (German for muddle) handles the hard cases. My folders tend to be called "New" or "Important 2" and contain something else entirely. So he reads everything first, touches nothing and presents a plan. If you agree, you hand the plan to the monster.

```text
C:\PAPER> WAKE PROFESSOR
 Professor Wirrwarr ........ awake
 Monocle ................... polished
 Folder "Important 2" ...... 41 sheets, important: 2

C:\PAPER> _
```

- **Mistral reads in two steps.** A small language model runs on my computer, and long instructions overwhelm it. So it first reads what a page is about, then picks from a short list and has to point to the words that prove it. If the program cannot find those words in the text, the answer stays a suggestion.
- **It learns.** Every correction becomes an example for similar papers. There is also a notebook in the settings where you write rules the way you would explain them to a new colleague.
- **A new filing order.** A termination is not a contract, an invoice is an invoice, and every authority gets its own folder. Photos are sorted by theme, such as holidays, landscapes or animals. Spanish mail can be translated into German, also on your own computer.

<p align="center"><img src="../bilder/papierkontor-ablage.jpg" alt="The filing view with five coloured folders: house service, company, own flats, private and to be clarified" width="100%"></p>
<p align="center"><sub>The filing view with made-up papers (German user interface).</sub></p>

**And after work?** When nothing happens for a while, the two climb out as a screensaver and get up to mischief. Move the mouse and everyone pretends nothing happened.

<p align="center"><img src="../bilder/papierkontor-feierabend.jpg" alt="Four screensaver scenes: tug of war with a strip of paper, spitting paper against fire, the professor turned into a folder, water against fire" width="100%"></p>

## Since 0.3: it tidies up the whole computer

After the basement came the hard drive, and it looked no better. Papierkontor now searches the drives by itself, finds PDF, Word and Excel files, recognises them and puts copies into a new, tidy structure. Programs, Windows folders and backups are left alone. Photos are sorted too if you like.

- **Look first, decide later.** Originals are only read. One button takes a whole run back.
- **Whole folders at once.** Pick several folders or drop them into the window. They are worked through one after the other.
- **Drawers for all of life:** taxes by type, bank papers, insurance by kind, court and city fees, memberships, shopping, travel, inheritance, even mail from Spain. Each drawer has its own symbol.
- **Deleted means gone.** Files in the bin are skipped when they turn up again. Duplicates are recognised and reported.

<p align="center"><img src="../bilder/papierkontor-ordner.png" alt="Purple folders with their own symbols, such as a briefcase for business, a house for private, a shield for insurance, a car, a stethoscope and a sun over the sea for Spain" width="100%"></p>

## Second test: a proper mess

<p align="center"><img src="../bilder/dos-keller-en.svg" alt="Animated DOS screen as a joke: a basement full of chaos, Papierkontor reads it all, a floor appears underneath, and the last command sets up a ping-pong table" width="100%"></p>

The second test was not a neat stack but an honest one. Different years all mixed up, blank sheets in between. Some pages were barely legible, others looked as if the basement had already half digested them.

The Brother had trouble swallowing now and then. Papierkontor did not. It read its way through like a secret service through coded radio messages, then recognised, filed and arranged everything. I stood next to it with nothing to do. As a caretaker, I am not used to that.

That is how I experienced it. We have not yet counted it sheet by sheet.

**Possible side effects:** space may suddenly appear in cupboards and basements. If you find a floor under the binders, you may keep it. Please do not throw anything away just yet, even if the ping-pong table is already on order.

## How the deciphering works

It looks like code breaking, but it is pattern recognition in five steps:

1. **Look.** The scanner delivers every page as an image. Upside-down pages are turned.
2. **Decipher.** Tesseract, a small neural network, turns light and dark dots into letters and words. This is the AI that sees every page, and it runs on your own computer.
3. **Recognise patterns.** Fixed rules look for what makes a letter: letterhead, address block, date, tax year, reference numbers.
4. **Ask.** When something is unclear, Mistral may help, a language model that also runs only on your own computer. It is optional.
5. **Remember.** Correct a sender once and Papierkontor recognises it next time. Similar papers follow the correction as well. The neural networks themselves stay as they are.

There is some real cryptography in it, too: every file gets a fingerprint (SHA-256). It shows whether a file was saved correctly and whether the same file is already there.

Claude wrote the program but does not sit inside it. No page is sent to Claude or any other service for sorting.

## Your papers stay at home

Scanning, reading and sorting run on your own computer. Papierkontor uploads nothing to a cloud, and it warns you if the folder you chose is inside one. The result is plain folders with plain PDFs. Delete Papierkontor and you keep everything. The folders are not encrypted, so please use FileVault or BitLocker.

## To be honest

This is an early version. It has now sorted almost 1,900 of my own papers. A lot was in the wrong place at first, and I pointed it out piece by piece. With the new order, tried on a copy, around 200 papers are still open. We have not yet measured how well Mistral does with its new instructions on my computer. Searching a whole computer has only been tested on made-up folders so far. It works with our own Brother scanner, but the very first stack was filed under "EEE . Se" because the program mistook smudges for a company. That is fixed, and the next smudge will surely come. So do not throw the paper away yet. The Mac version is built but has not been used day to day.

## Try it

There are no ready-made installers here yet. With [Node.js](https://nodejs.org):

```bash
git clone --depth 1 https://github.com/jensklugele/jensklugele.git
cd jensklugele/papierkontor
npm install
npm test
npm start
```

To sort photos by theme, fetch the image model once (about 95 MB): `node tools/modell-holen.cjs`. Mistral needs [Ollama](https://ollama.com) on the same computer. Both are optional.

## Thanks

Inspired by [Paperless-ngx](https://github.com/paperless-ngx/paperless-ngx): the idea, not the code. Built on [tesseract.js](https://github.com/naptha/tesseract.js), [pdf.js](https://github.com/mozilla/pdf.js), [pdf-lib](https://github.com/Hopding/pdf-lib) and [Electron](https://www.electronjs.org). The image model is SigLIP, see [FREMDES.md](docs/FREMDES.md) for licenses. Developed with Claude by Anthropic. License: [Apache-2.0](LICENSE).
