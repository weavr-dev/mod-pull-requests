# Pull requests

Your open pull requests on GitHub with their checks, by repository, beside your terminals. A mod for the [Weavr](https://weavr.dev) app.

![The Weavr window with the panel on the right: a ring with the state of all open pull requests, a small chart of the merged ones, and the cards by repository](pictures/overview.png)

## What you get

- **All of them at a glance.** A ring says how many have failing, running or passing checks, small bars say how many of yours were merged on each of the last 14 days, and a line says how many need you.
- **Only the repositories you want.** Look at one, or tick the ones that count. The rest neither shows nor tells you anything.
- **Three views:** yours, the ones that wait for your review, and everything in the chosen repositories.
- **A card for each:** draft, conflicts, reviews with the number of approvals, and one small sign for each check. What needs you comes first.
- **The stages of the checks** when you open a card: by workflow and job, failed first, how long each took, and a click leads to its log.
- **Merge from the panel**, now or when the checks pass. If it cannot be merged, the panel says why.
- **Run failed checks again** and **update the branch** with one press.
- **News:** when one is merged, closed, approved, commented on or fails, you hear of it, and if you like the agent that works there does too.

![The cards from close: conflicts, changes wanted, checks running and failed, approved, and a draft](pictures/panel.png)

It speaks English and Turkish, and takes the colours of the app.

![The same panel in the light colours of the app](pictures/overview-light.png)

## What you need

- The Weavr app, version 1.0.14 or later.
- GitHub's program [`gh`](https://cli.github.com). Log in once with `gh auth login` in a terminal. The mod uses this login and never sees your key.

## How to use it

### Choose what counts

![The page on which repositories are ticked](pictures/repositories.png)

1. Press the funnel beside **All repositories**.
2. Take the tick away from what you do not want to see. Each line has the number of open pull requests there.
3. A new repository gets its tick by itself. Switch that off at the top if you do not want it.

To look at one repository only for a moment, choose it in the list. Click the name of a repository to fold its cards. All of this is kept for each GitHub account.

### Merge

![An open card: whether it can be merged, the stages of its checks, and the reviews](pictures/open-card.png)

1. Click a card.
2. If GitHub says that it can be merged, there is a button **Merge…**. Above it you choose how, if the repository allows more than one way, and whether the branch goes afterwards.
3. The panel names the repository, the number, the target branch, the way and the commit. **Yes, merge** does it.

![The question before something is merged](pictures/merge.png)

Right before that, the mod asks GitHub once more. If another account is logged in by now, if there are new commits, or if the target branch or the checks are different from what you saw, nothing is merged and the panel says why.

**Merge when the checks pass…** is there where the repository allows it and something is still missing. GitHub then does it by itself, also with commits that are pushed until then. To take it back, open the pull request on GitHub.

### Look at a failed check

![An open card with a failed check: it cannot be merged because a review is missing, and the failed job is on top](pictures/failed.png)

Open the card. The workflow that failed is on top. Click a job for its log, or press **Run the failed ones again** once the whole run has ended.

## What it may do

| Permission | Why |
| --- | --- |
| `run`: `gh` | To ask GitHub. A program can do everything you can. This mod starts only `gh api graphql` to read, `gh config get user` to notice another login, and, after you pressed something, `gh pr merge`, `gh run rerun` or `gh api` to update a branch |
| `notify` | To tell you what is new |
| `terminals` | To find the agent that works in the workspace named like the repository |
| `send` | To tell that agent what happened, if you may write in the repository. Off until you switch it on. Weavr shows you every line first, unless you turn on “Lines for agents without asking” for this mod |

Nothing at GitHub is changed unless you press for it. It never merges past the rules of a branch.

**Words of strangers.** Anybody can write a title or a comment, and an agent may take it for a task. So an agent only hears what happened, in the words of this mod: “Pull request deniz/shop #12 has a new comment.” And it hears only of repositories in which you may write. Of all others only you are told.

## Settings

| Setting | At first |
| --- | --- |
| Tell me | on |
| Also tell the agent in the workspace named like your repository | off |
| Also every pull request of (owner or owner/repository) | empty |
| Only this GitHub account | empty: the one `gh` uses |

With several accounts, the name on top says whose pull requests these are. If you change the account with `gh auth switch`, the panel follows within half a minute. With **Only this GitHub account** it shows nothing while `gh` uses another one.

## Limits

- It looks every 30 seconds while something is open, else every five minutes. The repositories and the chart are asked for every 15 minutes, or when you press **Look now**.
- Up to 60 pull requests for each view, up to 100 repositories, those with the newest commits first.
- What is new since the last look comes as one notice: the first in its title, up to five more below.
- The number of approvals counts only people who may write to the repository.
- The chart shows your own merged pull requests, at most 100 for a day.
- A repository with a merge queue: merge it on GitHub.
- Checks that were skipped have no sign on the card. They are in the list when you open it.

## Install

In the Weavr app, open the page for mods and themes. Find **Pull requests** in the list, or enter its address:

```text
weavr-dev/mod-pull-requests
```

It is copied to your computer and stays off until you turn it on. Before that, a window names the permissions above. If you have version 1 of this mod, what it knows stays.

## Change it

Fork this repository and enter the address of your fork in the app. Or change the copy on your computer: **Open the folder** on the page for mods leads there, and the panel follows what you save. Installing this mod again replaces your changes. What a mod can do is in the [guide for authors](https://github.com/weavr-dev/weavr-app/blob/main/docs/mods.md).

| File | |
| --- | --- |
| [`github.js`](github.js) | What GitHub is asked and how the answers are read |
| [`choose.js`](choose.js) | Which repositories count, and the order |
| [`change.js`](change.js) | What may be changed at GitHub, and the lines for `gh` |
| [`events.js`](events.js) | What is news, and how it is said |
| [`panel.js`](panel.js), [`words.js`](words.js) | What the panel shows, in both languages |
| [`main.js`](main.js) | Puts it together |

The tests need no app and no GitHub: `node --test`, with Node 22.24 or later and no packages. [`test/stand-in.mjs`](test/stand-in.mjs) stands in for the app and shows the panel as text.

## Licence

[Apache-2.0](LICENSE). Copyright 2026 The Weavr authors.
