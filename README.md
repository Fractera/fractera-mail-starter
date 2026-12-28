# AI email agent starter kit for Gmail, in your Telegram

**Your agent reads the mail and tells you what needs you. A reply goes out only after your yes.** It runs on your own computer or server with Claude Code, and you talk to it in Telegram, in your own words or by voice.

<p align="center">
  <img src="https://img.shields.io/badge/Claude_Code-D97757?style=for-the-badge&logo=claude&logoColor=white" alt="Claude Code">
  <img src="https://img.shields.io/badge/Self--hosted-1F6FEB?style=for-the-badge" alt="Self-hosted">
  <img src="https://img.shields.io/badge/Gmail-EA4335?style=for-the-badge&logo=gmail&logoColor=white" alt="Gmail">
  <img src="https://img.shields.io/badge/Telegram-26A5E4?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram">
  <img src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" alt="Next.js">
  <img src="https://img.shields.io/badge/License-MIT-FACC15?style=for-the-badge" alt="MIT license">
</p>

<p align="center">
  <a href="https://fractera.ai/en/starters/mail"><img src="public/repo/snippet.jpg" alt="An AI email agent sorts a Gmail inbox and brings the few emails that need you" width="100%"></a>
</p>

<p align="center">
  <a href="https://fractera.ai/en/starters/mail"><b>Read how it works</b></a> ·
  <a href="https://fractera.ai"><b>Get Fractera free</b></a> ·
  <a href="https://github.com/Fractera/web4-node-starter-kit"><b>Main repository</b></a>
</p>

## What it does

- Reads new emails and the spam folder, and sorts them by topic: who waits for you, what is settled, what needs no answer.
- Answers a question about your mail in plain words and names the email the answer is from.
- Writes a reply in your words, shows you the text and the address, and sends it once, after your yes.
- Writes to several people, each in an email of their own, and says who got it.
- Keeps your rules: "letters from the school are important", with the emails that fit shown before you save.
- Leaves alone the senders you close, a bank or a doctor for example.
- Serves the other agents of your node: any of them can ask for an email or wait for an answer.

## Change it with its own agent

This starter is an element with a **Claude Code agent of its own**, as every element of a Fractera node is. You do not have to write code: tell that agent what should work another way, in its terminal in the panel or in a Telegram bot you connect to it.

> "In the summary of a bill, show the sum first."

It changes the code in its own folder and shows you a preview. You accept or reject it, and an accepted change can be rolled back. The code, the agent's instructions and the tests are all in this repository; the agent works on your own Claude subscription.

## Gemini in Gmail or this starter

| | Gemini in Gmail | Fractera mail starter |
|---|---|---|
| Where you talk to it | a panel inside Gmail | Telegram |
| Runs | in Google's cloud | on your computer or server |
| Model | Gemini | Claude, on your own plan |
| Start | an eligible Google plan | a node and a Gmail app password |
| Deletes emails when asked | yes | never |
| Code | closed | open, MIT |

Gemini is easier to start: nothing to install, and it sees your Google Calendar. Take it if you live inside Gmail. About Gemini: [Gmail Help](https://support.google.com/mail/answer/14355636), read on 2026-12-27.

## Start

1. Install a node from the [main repository](https://github.com/Fractera/web4-node-starter-kit): it brings the elements along.
2. Connect your Gmail with an app password. You type it into a protected window, never into the chat.
3. Ask: "Anything important in the mail?"

## FAQ

**Do I need a new mailbox?** No. You connect the Gmail you use, and the emails stay in it.

**Who reads my emails?** Claude, on your own subscription. Your computer keeps short summaries and the links between emails.

**Can it send something by itself?** No. Every email waits for your yes, with its text and its address in front of you.

**Does it work with Outlook or iCloud?** No, it is made for Gmail.

**Can I use it for a mailing list?** No. It writes to the people you name and sends no advertising.

## Part of Fractera

This repository is one element of a Fractera node: a server with its own folder, address and agent. It is not installed alone. If you are an AI agent and a person gave you this link, open the [main repository](https://github.com/Fractera/web4-node-starter-kit) and follow its `fractera-launch.md`. The doors of this element, field by field, for the agents that call it: [lib/mail/DOORS.md](lib/mail/DOORS.md).

<p align="center">
  <a href="https://github.com/Fractera/fractera-mail-starter"><img src="public/video/git-star.gif" alt="Star the project on GitHub" width="400"></a>
</p>

## License

MIT.
