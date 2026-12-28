# What Are AI Agents or Agentic AI?

> An AI agent doesn't just answer questions. It plans, uses tools and checks its own work. How agentic AI works, where it helps, and where it breaks.

- Author: Baha Erdoğan
- Published: 2025-07-27
- Updated: 2026-12-28
- Web page: https://bahaerdogan.com/AgenticAiExplained.html

Ask a chatbot to book a meeting room and it will tell you how to book a meeting room. Ask an agent and it will check the calendar, find a free slot, make the booking and send the invite. That gap, between producing text about a task and actually carrying it out, is what people mean when they talk about agentic AI.

The language model underneath can be exactly the same in both cases. What changes is the software built around it: a loop that lets the model decide on a step, take it, look at the result and decide again.

## What an AI agent actually is

An AI agent is a program that is given a goal rather than a single question. To reach that goal it breaks the work into steps, calls whatever tools it has been given (a search API, a database, a code interpreter, an email client) and keeps going until the goal is met or it runs out of options.

An ordinary call to a language model ends when the text comes back. An agent carries on. A request like "summarise last quarter's support tickets and flag anything urgent" becomes several smaller tasks: fetch the tickets, group them, read the urgent ones, write the summary. The agent calls a tool for each of them, and the result of one call changes what it does next. If a query fails or returns nothing useful, it tries another way instead of handing the error back to you.

## One round of the loop

Whatever framework they are built with, most agents today follow the same basic cycle. The model reads the goal and decides what to do first. Some systems write out a full plan up front; others decide one step at a time. Then the model picks a tool and fills in its arguments. The surrounding code, not the model, executes the call, and that detail matters a great deal for security.

The tool's output goes back into the model's context, and the model checks it: was that what it expected, and is the task done? On longer tasks the agent also keeps notes on what it has tried, what worked and what the user prefers. That memory can be a simple running log or a vector database.

The loop repeats until the model decides it is finished. Because every step depends on the one before, an agent's behaviour is settled at runtime. You can't read the code and know exactly what it will do, and most of the engineering effort goes into living with that fact.

## Where agents are already useful

The best uses so far have one thing in common: the task is made of many small steps, and each step is easy to check. Software development is the clearest case. A coding agent reads a repository, makes a change, runs the tests and fixes whatever breaks, and the test suite tells it whether it succeeded.

In operations, an agent can watch metrics, notice an anomaly, pull the relevant logs and draft a diagnosis for the engineer on call. Analysis work suits agents too. Querying a data warehouse, comparing numbers and writing up what changed is tedious for a person, though somebody still has to check the conclusions.

## Autonomy needs limits

An agent that can send email can send the wrong email. Once a model is allowed to act, a mistake is more than a bad answer, because by the time you see it, it has already happened. So the agent should get the smallest set of tools it needs, read-only wherever possible, and risky code should run in a sandbox. Every tool call is logged with its arguments, so that a person can see afterwards why the agent did what it did. And anything that deletes data, spends money or contacts a customer waits until someone has approved it.

For many agentic tasks the models are already good enough. The hard part now is the engineering around them: keeping long tasks on track, testing systems that behave differently from one run to the next, and deciding how much freedom to give them. It helps to stop thinking of the agent as a clever assistant and to treat it as a distributed system with one unreliable component in it.

**Next in the series:** [Part 2](https://bahaerdogan.com/AgenticAivsGenAi.html) compares agentic AI with generative AI and looks at what the difference means for chatbots.
