/*
  Website settings. Nothing in here is secret:
  - the GitHub owner/repo are public anyway (the repository is public),
  - the sign-in helper keeps the real secret on Cloudflare,
  - the Web3Forms access key only lets visitors send messages through the contact form.
  Fill in the REPLACE_ values while deploying (see AGENTS.md).
*/
window.SITE_CONFIG = {
  owner: '7jcmhp7tr6-cpu',   // GitHub account that owns the site repository
  repo: 'davidgambal.com',                 // repository name
  branch: 'main',                          // publishing to main puts changes online
  siteDir: 'site',                         // folder in the repository that holds the website
  authUrl: 'https://gambal-auth.davidggambal-a27.workers.dev', // sign-in helper on Cloudflare, e.g. https://gambal-auth.<name>.workers.dev
  web3formsKey: 'cf7b5b01-adba-44ba-9ad4-2148602aa3fe'                         // contact form: access key from web3forms.com (empty = form shows an error)
};
