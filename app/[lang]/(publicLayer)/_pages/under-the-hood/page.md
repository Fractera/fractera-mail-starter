---
title: Open Source Email Agent: the Code, the Routes, the Skill
h1: Look inside: the code and the skill
description: Read how a self-hosted email agent is built before you trust it: its routes and files, the path of one letter, and the skill its agent works by. MIT licence.
status: open
updated: 2026-12-28
next: under-the-hood/app-structure, under-the-hood/the-skill, stay-in-control/who-sees-email
---

This part is for people who read the code before they trust a program with their mail. The mail is open source under the MIT licence, and both pages here are written by a script from [its repository](https://github.com/Fractera/fractera-mail-starter), so they change when the code does.

> "Show me which file decides that a letter is urgent"

{pages}

## Read it on your own computer

1. Take the code: `git clone https://github.com/Fractera/fractera-mail-starter`.
2. Open `lib/mail`. Every file there begins with a comment that says what it does.
3. Run `npm install`, then `npm run test:mail`. The tests use made-up mailboxes, so you connect nothing of yours.

## Ask an agent to read it with you

Open the folder in Claude Code. It finds `CLAUDE.md` by itself and knows the laws of the mail from the first minute. Ask it where a thing is decided, and it answers with the file and the line.

> "Can any door give the text of a letter to another element? Show me the code"

## Change it in your words

On a Fractera node the mail has a Claude Code agent of its own. You say what should work differently, it shows you a plan, and after your yes it writes the code and runs the checks.
