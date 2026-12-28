---
title: Search Gmail by Asking a Question in Your Words
h1: Ask about your mail in your words
description: Ask an AI email agent who wrote and what they want, in Telegram or in the app. It answers in a few lines and names the email the answer comes from.
snippet: Ask who wrote and what they want, and the agent answers and names the email it read
status: open
updated: 2026-12-28
next: read/today, read/one-email, use-cases/who-wrote-about
---

You ask a question as you would ask a person, and you get a short answer with its source. There is no need to search your mailbox.

> "Did anybody write about investments today?"
> "What does the fund want?"

## In Telegram

{screen:ask-in-telegram-who-wrote}

You do not have to say the word “mail”. The agent says who wrote, what each one wants and how many emails it looked at.

## In the mail of the day

{screen:ask-about-one-email}

Here the agent already knows you mean today’s emails, so a few words are enough. Under the answer you can reply or make a matter of the email.

## When nobody wrote today

{screen:nobody-wrote-today}

The agent says so first, then shows the last email from that person.

## Before Gmail is connected

{screen:ask-before-gmail-is-connected}

The agent says that it does not know and offers to [connect your Gmail](/connect-gmail). The chat works as before without the mail.

## How it works

1. The agent sees that your question is about mail.
2. It takes the notes on the emails of those days, which are sorted beforehand.
3. It answers briefly and names the email.
4. Code checks numbers, dates and names against the email itself. What is not in the email does not get into the answer.

## Questions

### Can I ask about an old email?

Yes. The agent looks for older emails in Gmail itself, and that takes longer.

### Do I have to repeat in the mail what I said in the general chat?

No. The chats share one memory: if you answered the school in the general chat, the mail of the day already shows it as handled.

### Does Telegram see my emails?

An answer in the general chat passes through Telegram’s servers, so it holds only the gist. The text of an email opens in the app.
