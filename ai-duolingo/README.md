# AI Duolingo

A learning app that teaches people to use AI. Short lessons on a path, reviews that come back before you forget, a game for spotting false answers, and a lab where Claude runs and marks your prompts. Plain HTML, CSS and JavaScript, with no build step.

"Duolingo" is somebody else's trademark. Rename the app before you launch it publicly.

## Run it

```bash
npm start            # http://localhost:4173
npm test             # course content and scoring rules
npm run test:e2e     # plays the whole app in a browser with a stand-in for Claude (needs Playwright and npm start)
npm run data         # rebuild data/ from its sources
```

Opened locally, lessons, reviews, the Bluff game, the prompt library and the cost calculator all work. Claude grading and the Studio tools need the app to be opened as a Claude artifact.

## Where things are

| File | What it holds |
|---|---|
| `js/course.js` | 6 units, 24 lessons, 144 questions, 8 lab challenges |
| `js/core.js` | Scoring, streaks, review timing, plan limits, prompt checklist |
| `js/store.js` | Saving, syncing, deleting, opt-in question statistics |
| `js/ai.js` | The only file that talks to Claude |
| `js/studio.js` | The nine Ultra tools |
| `js/app.js` | Screens and actions |
| `js/glass.js` | The ribbed-glass background |

## Data and licences

| Source | Used for | Licence |
|---|---|---|
| [TruthfulQA](https://github.com/sylinrl/TruthfulQA) | Bluff questions | Apache 2.0 |
| [awesome-chatgpt-prompts](https://github.com/f/awesome-chatgpt-prompts) | Prompt library | CC0 |
| [LiteLLM price map](https://github.com/BerriAI/litellm) | Model prices | MIT |
| This repository | Marketing playbooks | MIT |

Learners can also choose to share which built-in questions they got right, so everyone sees how hard each one is. It is off by default, stores no name and nothing they typed, and switching it off deletes the entry. In a team workspace, the artifact's owner could still match an entry to a person by when it was saved.

## Before charging money

Prices are placeholders and choosing a plan is a free preview. The limits run in the learner's browser, so anyone could get round them. To sell plans you need sign-in, a payment provider such as Stripe, and a server that checks the plan before it calls a model. Replace `js/ai.js` with calls to that server, and set the plan from it instead of from the `plan` action in `js/app.js`.
