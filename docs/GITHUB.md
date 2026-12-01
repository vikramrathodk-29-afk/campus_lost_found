# Publishing to GitHub

1. Create an empty repository on github.com (no README, no .gitignore, no licence - they already exist here).
2. In this folder run:
```bash
git init -b main
git add .
git status          # check that .env and node_modules are NOT listed
git commit -m "Initial commit: CampusFind lost and found portal"
git remote add origin https://github.com/<your-username>/campus-lost-found.git
git push -u origin main
```
3. Edit `LICENSE` (replace YOUR NAME) and the repository URL in `README.md`.
4. Add real screenshots to `docs/screenshots/` and link them in the README.

If you ever commit a real `.env` by mistake, change the database password and `JWT_SECRET` straight away; deleting the file later does not remove it from history.
