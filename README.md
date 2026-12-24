# Office of The Agents

A desktop window for running Claude agents on your own projects.

## Start the project

You need Windows, Node.js and a Claude login. From this folder:

```sh
npm install
npm run build
npx electron .
```

While you work on the app itself, use `npm run dev` instead.

- **After a change:** run `npm run build`, quit the app from its tray icon
  (closing the window is not enough), then start it again.
- **Voice input:** needs whisper.cpp in `resources/whisper`, which is not in
  git: `ggml-base.en.bin`, and `whisper-cli.exe` with its DLLs in `bin`.
