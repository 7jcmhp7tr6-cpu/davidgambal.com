# davidgambal.com

The website of David Gambal: percussionist, arranger, instructor and judge.

- **Website:** https://davidgambal.com (the `site/` folder, published by GitHub Pages)
- **Site editor:** https://davidgambal.com/admin/ (sign in with GitHub, edit, press Publish)

## Deploying

Open this folder in an AI coding agent (Codex, Claude Code and others) and say:

> Follow AGENTS.md to deploy this website.

AGENTS.md has every step, including the few that need you to sign in to GitHub, Cloudflare and Web3Forms.
It takes about an hour, most of it waiting for the domain's security certificate.

## Trying it first

Windows: run `powershell -ExecutionPolicy Bypass -File tools/serve.ps1` and open http://localhost:8410.
Mac: run `python3 -m http.server 8410 --directory site` and open http://localhost:8410.
