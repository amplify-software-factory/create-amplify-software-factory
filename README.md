# create-amplify-software-factory

Creates a workspace from the Amplify Software Factory template repos: `backend`, `web`, `platform-config` and
`.kiro`, each its own git repo, with your product's identity in place.

```sh
npx create-amplify-software-factory my-project
```

Node 24 or later, `git` on your `PATH` and `git config user.email` set. No other dependency.

## Questions

Each has its default in brackets; press Enter to keep it.

```
Product name [My Project]
Identifier [my-project]
Domain [example.com]
GitHub organization [my-project]
Mobile app scheme [com.myproject.app]
```

- The folder argument is the identifier's default, and its words, capitalised, are the name's. Without an argument,
  the name is asked first, the identifier derives from it, and the folder is the identifier.
- Derived, not asked: the metric namespace (the name without spaces or symbols), the web storage prefix (the
  identifier) and the backend `package.json` name (`<identifier>-backend`).
- An answer that would break a file stops the CLI with one sentence before anything is written. So does a folder
  that already exists.

## What it writes

In the new folder, for each layer:

1. `git clone --branch <tag>` from `https://github.com/amplify-software-factory/<repo>.git` (`kiro` into `.kiro`).
   The full history comes along, so template updates merge later.
2. `git switch -c main` and `git remote rename origin template`. There is no `origin` until you add one.
3. The identity lines each layer README names in "Start a new project from this repo", step 2, plus the name in
   `web/DESIGN.md`. The table is `listFileEdits` in `src/template.mjs`; each value must be found exactly once, or the
   CLI stops naming the file.
4. One commit, `The project identity is <name>`, with your git identity.

Then `<identifier>.code-workspace` next to the layers. It does not run `pnpm install` and does not push.

When a step fails, the CLI stops, says what failed, and leaves the folder as it is. Delete it before you try again.

## Next steps it prints

1. Create the four repos in your GitHub organization (`platform-config` private), `git remote add origin` and push
   `main` in each.
2. The backend quick start and secrets, in `backend/README.md`.
3. The web quick start, in `web/README.md`.
4. Write `.kiro/steering/product.md`, `web/DESIGN.md`, `web/PRODUCT.md` and the web brand files.
5. Template updates, in any repo: `git fetch template && git merge template/main`.

## Release a new version

1. Tag the template repos that changed.
2. Bump their tags in `LAYERS` in `src/template.mjs`. If a template changed an identity line, update
   `listFileEdits` to match.
3. Bump `version` in `package.json`, run `pnpm check`, commit, then `npm publish`.

## Develop

`pnpm install`, then `pnpm check` (Biome, `tsc` over the JSDoc types, `node --test`). Plain JavaScript ES modules:
npx runs the package from `node_modules`, where Node does not strip TypeScript types.

## License

[MIT](LICENSE).
