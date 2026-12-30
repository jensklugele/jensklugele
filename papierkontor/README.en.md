<div align="center">

<img src="build/icon.png" width="120" alt="Papierkontor icon: a sheet dissolves into points of light at a glowing edge">

# Papierkontor

**Paper in, order out.**

Stack into the scanner, one button, done. The program does the rest, on your own computer.<br><sub>Version 0.2.1 · fresh from the workbench · open source (Apache-2.0) · for Mac and Windows · German user interface</sub>

</div>

<p align="center"><a href="README.md">Deutsch</a> · <b>English</b></p>

<p align="center"><a href="https://github.com/jensklugele/jensklugele/blob/main/README.en.md">Home</a> · <a href="https://github.com/jensklugele/kontor-frei">Kontor</a> · <a href="https://github.com/jensklugele/postkontor/blob/main/README.en.md">Postkontor</a> · <b>Papierkontor</b> · <a href="https://github.com/jensklugele/uebergabe-app">Übergabekontor</a></p>

---

<p align="center"><picture><source media="(prefers-reduced-motion: reduce)" srcset="../bilder/papierkontor-start-en.jpg"><img src="../bilder/papierkontor-film-en.webp" alt="A tour of Papierkontor: one click on Scan, sheets dissolve into points of light and land in folders, then the list of filed letters, the folder tree split into business and private, receipts by month, and search" width="100%"></picture></p>
<p align="center"><sub>A tour in just under forty seconds (<a href="../bilder/papierkontor-film-en.mp4">as a full-quality video</a>). All letters and names are made up, but the real recognition sorted them. Scanning is re-enacted and shortened for the film, and the folder tree was drawn for it.</sub></p>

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
5. **Remember.** Correct a sender once and Papierkontor recognises it next time. It learns the sender. The neural network itself stays as it is.

There is some real cryptography in it, too: every file gets a fingerprint (SHA-256). It shows whether a file was saved correctly and whether the same file is already there.

Claude wrote the program but does not sit inside it. No page is sent to Claude or any other service for sorting.

## Your papers stay at home

Scanning, reading and sorting run on your own computer. Papierkontor uploads nothing to a cloud, and it warns you if the folder you chose is inside one. The result is plain folders with plain PDFs. Delete Papierkontor and you keep everything. The folders are not encrypted, so please use FileVault or BitLocker.

## To be honest

This is an early version. It works with our own Brother scanner, but the very first stack was filed under "EEE . Se" because the program mistook smudges for a company. That is fixed, and the next smudge will surely come. So do not throw the paper away yet. The Mac version is built but has not been used day to day.

## Try it

There are no ready-made installers here yet. With [Node.js](https://nodejs.org):

```bash
git clone --depth 1 https://github.com/jensklugele/jensklugele.git
cd jensklugele/papierkontor
npm install
npm test
npm start
```

## Thanks

Inspired by [Paperless-ngx](https://github.com/paperless-ngx/paperless-ngx): the idea, not the code. Built on [tesseract.js](https://github.com/naptha/tesseract.js), [pdf.js](https://github.com/mozilla/pdf.js), [pdf-lib](https://github.com/Hopding/pdf-lib) and [Electron](https://www.electronjs.org). Developed with Claude by Anthropic. License: [Apache-2.0](LICENSE).
