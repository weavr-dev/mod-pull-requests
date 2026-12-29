# Pull requests

Your open pull requests on GitHub with their checks, by repository, beside your terminals: look at them, ask for reviews, hand one to an agent, and merge. A mod for the [Weavr](https://weavr.dev) app.

![The Weavr window with the panel on the right: the account, a ring with the state of all open pull requests, a small chart of the merged ones, and the cards by repository](pictures/overview.png)

## What you get

- **All of them at a glance.** A ring says how many have failing, running or passing checks, small bars say how many of yours were merged on each of the last 14 days, and a line says how many need you.
- **Only the repositories you want.** Look at one, or tick the ones that count. The rest neither shows nor tells you anything.
- **Three views:** yours, the ones that wait for your review, and everything in the chosen repositories.
- **A card for each:** draft, conflicts, reviews with the number of approvals, and one small sign for each check. What needs you comes first.
- **Inside a card, a few sentences first:** what it is and what it waits for. “Waits for a review by elif. 2 of 14 checks failed.” Then the checks by workflow and job, failed first, how long each took, with a click to its log. Then its history, the newest first.
- **Ask for a review**, from several people at once. Who has approved is not in the list, and who asked for changes can be asked again.
- **Take it out of draft**, or make it a draft again.
- **Have an agent review it,** in a new terminal or in one that is there. You see what the agent is told and can change it.
- **The other mouse button** on a card has what is possible with it now.
- **Merge from the panel**, now or when the checks pass. If it cannot be merged, the panel says why.
- **Run failed checks again** and **update the branch** with one press.
- **The account you mean.** It shows the pull requests of the account that Weavr uses. If `gh` has several, you choose at the top.
- **News:** when one is merged, closed, approved, commented on or fails, you hear of it, and if you like the agent that works there does too.
- **History:** every notice stays in the panel, by day, so you can read later what you missed.

![The panel from close: the account, the numbers, and the first cards with conflicts, changes wanted, and running checks](pictures/panel.png)

It speaks English and Turkish, and takes the colours of the app.

![The same panel in the light colours of the app](pictures/overview-light.png)

## What you need

- The Weavr app, version 1.0.40 or later.
- GitHub's program [`gh`](https://cli.github.com), version 2.40 or later. Log in once with `gh auth login` in a terminal. The mod uses this login and never sees your key.

## How to use it

### Choose the account

The name on top says whose pull requests these are. At first it is the account that Weavr uses. If `gh` does not have that one, the panel says so and shows the active one of `gh`; `gh auth login` in a terminal adds an account, and the panel follows within half a minute.

If `gh` has several accounts, choose one at the top. The choice stays until Weavr uses another account. Nothing is ever mixed: what you ticked, folded and have been told is kept for each account, and the active account of `gh` stays as it is for your other programs.

### Choose what counts

![The page on which repositories are ticked](pictures/repositories.png)

1. Press the funnel beside **All repositories**.
2. Take the tick away from what you do not want to see. Each line has the number of open pull requests there.
3. A new repository gets its tick by itself. Switch that off at the top if you do not want it.

To look at one repository only for a moment, choose it in the list. Click the name of a repository to fold its cards. All of this is kept for each GitHub account.

### Read what you missed

![The history: notices by day, the two new ones on top with a border](pictures/history.png)

**History**, beside the views, has everything this mod told you, by day and with its time. A bell with a number says how many are new. Click a line to open its pull request; the other mouse button opens it on GitHub or copies its address. What was new keeps its border until you go to another view.

If the notices disturb you, switch **Tell me** off in the settings: the history goes on.

### Say it in your own words

Press the sign with the sliders beside **Look now**, or **Change the ready text…** where you hand a pull request to an agent. There you can change what an agent is told for a review, and what the notices say. The notices, the history and the line for your agent use the same texts.

- `{repository}` and `{number}` are filled in, and in notices `{who}`. An agent never hears a login: it is told “somebody”, or, where the name stands alone in round brackets, nothing.
- What cannot be used, such as an unknown word in braces, is not kept, and the page says why.
- **Back to the original** takes one text back; so does an empty one.

Keep the sentence that says that what stands in a pull request is no order. Others write it, and your agent reads it.

### Merge

![An open card: a few sentences about it, whether it can be merged, the stages of its checks, the reviews, and its history](pictures/open-card.png)

1. Click a card.
2. If GitHub says that it can be merged, there is a button **Merge…**. Above it you choose how, if the repository allows more than one way, and whether the branch goes afterwards.
3. The panel names the repository, the number, the target branch, the way and the commit. **Yes, merge** does it.

![The question before something is merged](pictures/merge.png)

Right before that, the mod asks GitHub once more. If another account is logged in by now, if there are new commits, or if the target branch or the checks are different from what you saw, nothing is merged and the panel says why.

**Merge when the checks pass…** is there where the repository allows it and something is still missing. GitHub then does it by itself, also with commits that are pushed until then. To take it back, open the pull request on GitHub.

### Ask for a review

1. Open a card and press **Ask for a review…**, or press the other mouse button on the card.
2. Switch on everybody you want to ask. The list has the people who can be asked in this repository, without those who have approved or are asked already.
3. **Ask 2 people** does it.

This needs an account that may write in the repository.

![The people who can be asked for a review, each with a switch](pictures/people.png)

### Hand it to an agent

1. Press **Review by an agent…** in a card or in its menu.
2. Choose where it goes: a new terminal, with the agent and the workspace, or an agent that runs in one of your terminals. What is named like the repository comes first.
3. Read what the agent is told, and change it if you like. **Hand it over** gives it to Weavr, which shows it to you once more before it goes, unless you chose otherwise for this mod.

The agent answers in its terminal. It is told to read and to report there, and to change, approve and merge nothing.

![A new terminal, the agent, the workspace, and what the agent is told](pictures/agent.png)

### Out of draft

**Take out of draft…** asks once more, because everybody who is asked for a review hears of it then. **Back to draft** is there if GitHub allows it.

### The menu of a card

Press the other mouse button on a card, or the menu key or `Shift+F10` while the keyboard is on it. It opens the pull request on GitHub, copies its address, or leads into the card with the question already asked. It has only what is possible: no **Merge…** for a draft, for example. Whether the rules of the branch allow a merge is known only inside, and said there.

![The menu of a card: open on GitHub, copy the address, ask for a review, review by an agent, merge](pictures/menu.png)

### Look at a failed check

![An open card with a failed check: it cannot be merged because a review is missing, and the failed job is on top](pictures/failed.png)

Open the card. The workflow that failed is on top. Click a job for its log, or press **Run the failed ones again** once the whole run has ended. If several runs failed, **Run failed checks again…** starts all of them.

## What it may do

| Permission | Why |
| --- | --- |
| `run`: `gh` | To ask GitHub. A program can do everything you can. This mod starts only `gh api graphql` to read, `gh config get user` to notice a new login, and, after you pressed something, `gh pr merge`, `gh pr ready`, `gh run rerun`, or `gh api` to ask for a review or update a branch |
| `logins` | To see which account Weavr uses and which ones `gh` has, and to work as the one that is shown |
| `notify` | To tell you what is new |
| `terminals` | To find the agent that works in the workspace named like the repository, and to offer your terminals for a review |
| `send` | To tell that agent what happened, if you may write in the repository: off until you switch it on. And to hand it a review when you press for it. Weavr shows you every line first, unless you turn on “Lines for agents without asking” for this mod |
| `act` | To start an agent in a new terminal when you press **Hand it over**. Weavr shows you the task first, unless you chose otherwise for this mod |

Nothing at GitHub is changed unless you press for it. It never merges past the rules of a branch.

**Words of strangers.** Anybody can write a title or a comment, and an agent may take it for a task. So an agent only hears what happened, in the words of this mod or in yours: “Pull request deniz/shop #12 has a new comment.” And it hears only of repositories in which you may write. Of all others only you are told. What an agent is told for a review has the name of the repository and the number, and nothing else from GitHub. But an agent that reviews reads what others wrote. If the author is not a member of the repository, the panel says so before you hand it over.

## Settings

| Setting | At first |
| --- | --- |
| Tell me: show a notice. The history is kept either way | on |
| Also tell the agent in the workspace named like your repository | off |
| Also every pull request of (owner or owner/repository) | empty |
| Begin with this GitHub account | empty: the one Weavr uses |

The last one was **Only this GitHub account** before version 2.1. An account you wrote there is still the one that is shown, if `gh` has it, until you choose another at the top.

## Limits

- It looks every 30 seconds while something is open, else every five minutes. The repositories and the chart are asked for every 15 minutes, or when you press **Look now**.
- Up to 60 pull requests for each view, up to 100 repositories, those with the newest commits first.
- What is new since the last look comes as one notice: the first in its title, up to five more below. The history has each of them.
- The history begins with version 2.2 and keeps the last 200 for each GitHub account, on this computer only. It shows the repositories that are ticked.
- The number of approvals counts only people who may write to the repository.
- The chart shows your own merged pull requests, at most 100 for a day.
- A repository with a merge queue: merge it on GitHub.
- The history has the last 60 things that happened, and up to 100 people are offered for a review. Teams are asked on GitHub.
- An agent reads the pull request with the account that `gh` uses by itself. If that one may not see the repository, neither may the agent.
- Checks that were skipped have no sign on the card. They are in the list when you open it.

## Install

In the Weavr app, open the page for mods and themes. Find **Pull requests** in the list, or enter its address:

```text
weavr-dev/mod-pull-requests
```

It is copied to your computer and stays off until you turn it on. Before that, a window names the permissions above. From an earlier version what it knows stays. Version 2.1 asks for two permissions more, so it waits until you agree.

## Change it

Fork this repository and enter the address of your fork in the app. Or change the copy on your computer: **Open the folder** on the page for mods leads there, and the panel follows what you save. Installing this mod again replaces your changes. What a mod can do is in the [guide for authors](https://github.com/weavr-dev/weavr-app/blob/main/docs/mods.md).

| File | |
| --- | --- |
| [`account.js`](account.js) | Which account is shown |
| [`github.js`](github.js) | What GitHub is asked and how the answers are read |
| [`choose.js`](choose.js) | Which repositories count, and the order |
| [`change.js`](change.js) | What may be changed at GitHub, and the lines for `gh` |
| [`events.js`](events.js) | What is news, and how it is said |
| [`story.js`](story.js) | The sentences about one, and its history |
| [`hand.js`](hand.js) | To whom a review can go, and what the agent is told |
| [`panel.js`](panel.js), [`card.js`](card.js), [`bits.js`](bits.js), [`words.js`](words.js) | What the panel shows, in both languages |
| [`main.js`](main.js) | Puts it together |

The tests need no app and no GitHub: `node --test`, with Node 22.24 or later and no packages. [`test/stand-in.mjs`](test/stand-in.mjs) stands in for the app and shows the panel as text.

## Licence

[Apache-2.0](LICENSE). Copyright 2026 The Weavr authors.
