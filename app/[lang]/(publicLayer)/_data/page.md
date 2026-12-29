---
title: AI Email Agent for Gmail in Telegram | Step-by-Step Guide
h1: AI email agent for Gmail, right in your Telegram | Step-by-step guide
description: Step-by-step guide to an AI email agent for Gmail: a working starter with a Claude Code agent inside that changes it when you ask, by text or by voice.
snippet: Reads your Gmail on your own computer, tells you what needs you and replies only after your yes
status: open
updated: 2026-12-29
next: connect-gmail, read, use-cases/hotel-check-in
---

A dozen important emails drown in a hundred newsletters. The agent goes through everything that came and leaves you the ones that need you: to answer, to pay, to be in time, to decide.

> "Anything important in the mail?"
> "What time is check-in, and is the hotel paid?"
> "Tell the school that two of us will come"

You say it in Telegram, in your own words or by voice. The agent finds the email, answers and shows where the answer came from. A reply waits for your yes.

## It has its own agent, so you can change it

The mail comes with a Claude Code agent of its own and with its whole source code, as every element of a node does. If you want it to work another way, tell that agent in plain words, in its terminal in the panel or in a Telegram bot you connect to it.

> "In the summary of a bill, show the sum first"
> "Put emails from my son's school at the top of the day"

The agent changes the code in its own folder and shows you a preview. You accept it or reject it, and an accepted change can be rolled back. What it needs is already there: the code, its instructions and tests, and your own Claude subscription.

Every Fractera starter comes with an agent like this. The version you started with stays there, so you can always go back to it.

## What it does

{pages}

## Two jobs, one mailbox

| Job | What the agent does |
|---|---|
| Watches your mail | Reads new emails and spam, finds what matters, turns an email into a matter, an event or a reply |
| Writes in your name | Sends emails after your yes, waits for the answers and recognises whose answer it is |

It works with the Gmail you already have. The emails stay in your mailbox; your computer keeps short summaries and the links between emails and matters.

## What it will not do without you

- Send an email. You see the text and the recipient first.
- Delete anything.
- Open a link or a file from an email.
- Send advertising to a list of people.

## Where it runs

The agent is a part of a Fractera node: a set of services on your own computer, with Claude Code behind them on your own subscription. You need a Gmail address, a computer that stays on, and Telegram.

## Questions

### Is this a finished product?

It is a finished first version. It works as it is, and its own Claude Code agent goes on building it when you ask, by text or by voice. Any change can be rolled back.

### Can I change how it works?

Yes. You tell its own agent what should be different, look at the preview and accept it. You do not write code.

### Do I need a new mailbox?

No. You connect the Gmail you already use, and the emails stay in it.

### Does it work with Outlook or iCloud?

No, it is made for Gmail.

### Can the agent send something by itself?

No. Every email waits for your yes, with its text and its recipient in front of you.

### Who reads my emails?

Claude, on your own subscription: the sender, the subject and the first lines of a newsletter, the whole text of other emails. You can close a sender from the agent, for example a bank or a doctor.
