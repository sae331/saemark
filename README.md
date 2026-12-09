# saemark

A-level answers marked like the exam board would: History, Politics, Psychology, Business, Economics, Spanish and Maths.

**Use it:** https://sae331.github.io/saemark/ (works on iPhone, iPad, Android and computers; add it to your Home Screen to install it)

## Ways to mark

| Where | Signs in with | Paid from |
|---|---|---|
| saemark inside Claude (web, desktop, iPhone app) | Your Claude account | Your Claude plan |
| saemark website | OpenRouter sign-in, or an Anthropic / OpenAI / OpenRouter key | Your own API credits |
| saemark app (Mac .dmg, Windows .exe) | **Sign in with ChatGPT**, plus everything above | Your ChatGPT Plus/Pro plan, or your credits |

Download the saemark app from [Releases](https://github.com/sae331/saemark/releases/latest): `saemark-windows-setup.exe` (Windows) or `saemark-mac.dmg` (Mac). It opens in its own window.

## How marking works

- Subject engines with AQA / Edexcel level descriptors, assessment objectives and command words.
- Two independent examiners mark from quoted evidence; a principal examiner resolves level disagreements.
- Automatic checks: marks kept inside level bands, AO marks reconciled, invented quotes removed, maths M/A dependencies.
- Every bank question has a question-specific mark scheme; custom questions get one written automatically.
- Accuracy page: benchmark against teacher- or board-marked answers (exact, within-one, mean error, bias, regression).
- Official mark schemes can be uploaded (PDF, Word, text, photo) or pasted. saemark reads the mark total, AO split, level bands and M1/A1 points, applies them when they fit the question, and warns when a scheme doesn't match the question.
- Answers and questions can be uploaded as PDF (typed or scanned), Word, text or photos. Extracted text is always shown for checking first, and unreadable words ([?]) must be fixed or confirmed before marking.
- Re-marking an identical answer reuses the earlier result, so it costs no AI requests.

Practice questions are written in the boards' style and are not real past-paper questions. Marks are estimates, not official results.

## Privacy

Keys and ChatGPT sign-in tokens stay on your device. Local saemark stores ChatGPT credentials in `~/.config/saemark` (Windows: `%APPDATA%\saemark`) with owner-only permissions and only talks to OpenAI. ChatGPT plan usage uses OpenAI's open-source "Sign in with ChatGPT" flow.

## Development

- `src/` source; `python3 src/build.py` rebuilds the website (repo root) and `local/app/`.
- `tests/test.js`: 77 unit and regression tests (`node tests/test.js`, needs `mathjs`).
- `tests/*.py`, `tests/local/`: browser tests (Playwright) against simulated AI services: inside Claude, own keys, iPhone, local ChatGPT sign-in, uploads.
- Marking accuracy against real marked answers has **not** been measured yet: add reference answers on the Accuracy page and run the benchmark.
