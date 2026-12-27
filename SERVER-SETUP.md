<div align="center">

# Our server setup

**Today, and how it should be one day: the customer data lives where the caretaker lives.**

</div>

<p align="center"><a href="SERVERAUFBAU.md">Deutsch</a> · <b>English</b></p>

<p align="center"><a href="README.en.md">← Back to the home page</a></p>

---

<picture><source media="(prefers-reduced-motion: reduce)" srcset="bilder/ruhig/serveraufbau-en.svg"><img src="bilder/serveraufbau-en.svg" alt="The vision as a diagram: a Mac Studio works as a home server in a house in Leipzig, with database, documents and backup. Phone and laptop connect from the road through an encrypted tunnel. An encrypted copy is kept in a second place. The customer only receives the invoice. Two jellyfish and a flying carpet with a laptop cross the sky." width="100%"></picture>

## Why a server of our own?

People give me their address so that their heating works again. They were not thinking of a data centre. That is why I want this data to be with me one day, on a machine I can touch. As a caretaker I look after other people's houses. I want to look after the data of the people who live there in the same way.

## What runs today and what should come

| | Today | Vision |
|---|---|---|
| **Database** | at Supabase, server location Frankfurt | on our own home server in Leipzig |
| **Mail, backup, updates** | server at IONOS in Germany | backup and updates at home, mail still through a German provider |
| **Without internet** | every computer has a local copy | stays exactly like that |
| **On the road** | encrypted over the internet | through our own encrypted tunnel, with no door left open to the outside |
| **AI** | Claude, from America | a small AI on our own machine for dictation and search |
| **Second copy** | on the server and on the hard disk | encrypted, in a second place |

The right-hand column is a plan. **None of it exists yet.** A Mac Studio is being considered because it is quiet, needs little power and could run a small AI as well.

## How it should work

1. **The data stays in the house.** Database, documents and invoices are kept on the home server. Kontor is ready for it, because it already talks to an ordinary PostgreSQL database.
2. **Only those with a key get in.** Every device has its own. If a phone is lost, that one key is blocked.
3. **A backup every night, in two places.** One at home, one encrypted somewhere else. This includes an exercise many people forget: actually restoring the backup from time to time.
4. **The customer only gets what belongs to the customer.** The invoice.

## What speaks against it

A server at home is not automatically safer. In a data centre, people look after power, fire protection and updates around the clock. At home, that is me. So a few questions have to be answered before anything moves:

- What happens in a power cut, or when the internet is down?
- What about fire, water or a break-in?
- Who installs the updates while I am in Spain?
- Are the disk and the backup encrypted, and is it written down how everything fits together?

Until that is settled, everything stays where it is. We will only move once both have run side by side for a while and every invoice matches on both sides.

```
C:\HOUSE>SERVER.EXE /STATUS
Home server ............ BEING PLANNED
Mac Studio ............. ON THE WISH LIST
Data protection ........ TOP PRIORITY
Flying carpet .......... READY FOR TAKE-OFF
Jellyfish .............. FLOATING, NOBODY KNOWS WHY
```

Do you already run something like this and have some advice? Then [write to me](https://github.com/jensklugele/jensklugele/issues). I am most interested in what went wrong.

<p align="center"><a href="README.en.md">Home</a> · <a href="THOUGHTS.md">My thoughts</a> · <a href="https://github.com/jensklugele/kontor-frei/blob/main/README.en.md">Kontor</a></p>
