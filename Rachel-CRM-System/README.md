# CRM SYSTEM

## Run Locally

**Prerequisites:** Node.js 22 or newer

1. Install dependencies with `npm install`.
2. Start the development server with `npm run dev`.
3. Create a production build with `npm run build`.

Customer, order, and consultant data is stored in this browser's local storage.

## Deploy to GitHub Pages

The workflow in `.github/workflows/deploy.yml` builds and deploys the site whenever changes are pushed to `main`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**. The site will then be available at `https://<owner>.github.io/<repository>/`.
