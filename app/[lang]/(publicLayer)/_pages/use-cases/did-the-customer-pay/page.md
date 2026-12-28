---
title: Stripe Payment Emails: Ask an AI Email Agent Who Paid
h1: “Did Laura pay for the order?”
description: Stripe writes to your Gmail about payments, payouts and disputes. The AI email agent finds the order each one belongs to and names every deadline.
snippet: Stripe writes, the agent finds the order the payment is for and names the last day of a dispute
status: open
updated: 2026-12-28
next: run-matters/find-its-matter, use-cases/is-this-bill-real, run-matters/inside-a-matter
---

You ask about a payment in your own words and get the sum, the hour and the order. The agent reads the emails that Stripe sends to your Gmail, so you do not open the Stripe Dashboard to find out who has paid.

> "Did Laura pay for the order?"

> "Is there anything urgent from Stripe?"

## The payment asks for its order

{screen:stripe-payment-in-the-list-of-emails}

The email comes from Stripe and not from your customer, so the sender proves nothing. The agent looks at the name, the order number and the goods, finds the matter they fit and asks you once. Press “Yes”, and the payment lies in the matter of that order.

## The answer is in the chat of the order

{screen:stripe-payment-in-the-chat-of-an-order}

A payment is one event in the history of the order, next to your letters and agreements. Ask about it in the chat, and the agent names the email it took the answer from.

## A dispute comes with its last day

{screen:stripe-dispute-with-its-deadline}

A disputed payment waits for you with the customer, the sum, the reason and the day after which the money is lost. You send the evidence yourself in Stripe.

## Which Stripe emails it understands

| The email says | What the agent does |
|---|---|
| A customer has paid | Names the person, the sum and the order, and asks about the matter |
| A payout is on its way | Names the sum and the day it arrives. Nothing to do |
| A payment is disputed | Puts it among the things that wait for you, with the deadline |
| A receipt for something you bought | Finds the matter it fits, such as the repair you paid a deposit for |
| Your own card was refused | Says which subscription it is and when the next attempt is |

## How it works

- The agent needs no key to your Stripe account. It reads the emails and nothing else.
- Each payment gets its own question, because all of them come from the same sender.
- It opens no link in the email, makes no refund and sends no answer to a dispute.

## When it does not work and what to do

If Stripe does not write to you, the agent knows nothing about the payment. Choose what Stripe emails you about in your personal details there, under communication preferences.

If the email names neither the order nor the goods, it stays in the mail of the day. Put the order number into the description of the payment, and Stripe repeats it in the email.

## Questions

### Can somebody pretend to be Stripe?

Yes, and such emails are common. One that hurries you to confirm your bank card on a strange address is called a likely fraud, and the agent does not touch its link.

### Does the agent send receipts to my customers?

No. Stripe does this itself when receipts are turned on in its settings for customer emails.
