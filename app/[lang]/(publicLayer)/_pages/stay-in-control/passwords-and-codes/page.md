---
title: Passwords and Login Codes in Email: What Stays Hidden
h1: What happens to passwords in your emails
description: Before a model reads an email, code on your computer looks for passwords, keys and login codes. See what it stops, what it hides and what it misses.
snippet: Code on your computer looks for passwords and codes before a model reads the email
status: open
updated: 2026-12-28
next: stay-in-control/who-sees-email, stay-in-control/closed-senders, connect-gmail/app-password
---

A model that reads an email also reads any password in it. So code on your computer looks at every email first.

> "Did the hosting company send me new login details?"

## What happens to each kind

The code judges by the word next to a value, by its length and by what it is made of.

| What is in the email | What happens |
|---|---|
| A login with a password, a key, a sign-in code | The email is stopped |
| A password without a login, a card number | The value is replaced with “hidden” and the email goes on |
| A door code | The email goes on and the code shows in the summary of the matter |

## What you see

For a stopped email you see a line such as “Sign-in details · Hosting · 15:20” and a button “In Gmail”. You read the email there.

The agent does not keep the password itself anywhere, its log included.

## The card above your rules

{screen:emails-with-passwords-protected}

The protection is on from the start. It has a card of its own above the email rules, and nobody can delete it.

{screen:turn-off-password-protection}

You can switch the protection off, and the agent asks first. Without it Claude reads emails with passwords too, so the passwords leave for a server that is not yours. We advise against it.

{screen:password-protection-is-off}

While the protection is off, the card is red and its lock is open. One press brings the protection back, with no questions.

## How well it works

The code was checked without a model, on invented emails and on test lines.

| What was checked | Result |
|---|---|
| 20 invented emails with a password or a code | 19 hidden |
| 152 ordinary emails | none damaged |
| 163 lines with passwords from Samsung’s tests | 141 hidden |

## What it can miss

The code does not see a password in a picture or in a PDF, or a password that is one ordinary word.

If a password gets past the code, the next step, which meets new emails, stops such an email, and it goes no further.

For mail you never want read at all, [close the sender](/stay-in-control/closed-senders).

## Questions

### Why does a door code stay visible?

You need it at the entrance. A door code is usually made of digits, no more than eight, while a password of eight characters mixes letters with digits.

### Is the password of my mailbox treated the same way?

The key to your mailbox is kept on your computer, apart from the emails. It does not go into the chat, the log or the model.
