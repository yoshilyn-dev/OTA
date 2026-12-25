# Office of The Agents

A desktop window for running Claude agents on your own projects.

This is a beta. [CHANGELOG.md](CHANGELOG.md) says what works and what is still
missing.

![Tickets move over the board while the agents talk to each other](docs/demo.gif)

## What it looks like

The pictures show a made-up project.

**Board.** Every ticket goes from step to step, and the agents ask when they
need you. It follows the dark mode of Windows, or what you choose.

![The board in dark mode, with a question from an agent](docs/board.png)

**Changes.** Read what a ticket changed before you merge it, and commit and push
your own work.

![The changes of a project next to the changes of a ticket](docs/changes.png)

**Setup.** Choose your agents, and draw who goes on with a ticket.

![A route from the first agent to the merge](docs/setup.png)

**Usage.** See how much of your Claude plan is used, and by which project.

![Both limits and the tokens of the last 30 days](docs/usage.png)

## Install the beta

You need:

- 64-bit Windows with about 1 GB of free space.
- A Claude plan to sign in with. API keys are not used.
- [Git](https://git-scm.com/downloads/win), so that each ticket can get its own
  separate copy of your project. Without it, agents change the folder itself.
- For voice input, the
  [Microsoft Visual C++ Redistributable (x64)](https://aka.ms/vs/17/release/vc_redist.x64.exe).
  Many computers already have it.

Then:

1. Download the installer from the
   [latest release](https://github.com/yoshilyn-dev/OTA/releases/latest) and
   open it.
2. Windows warns about an unknown app, because the beta is not signed yet.
   Choose **More info**, then **Run anyway**.
3. The app installs for your own Windows user and opens by itself. Choose
   **Sign in** and use your Claude account.

An installed copy does not update itself. To update, run a newer installer. Your
boards and settings are in `%APPDATA%\office` and stay there, also after you
remove the app.

## Run from source

You need 64-bit Windows, Node.js, Git and a Claude plan. In a clone of this
repository:

```sh
npm install
npm run build
npx electron .
```

While you work on the app itself, use `npm run dev` instead.

- **After a change:** run `npm run build`, quit the app from its tray icon
  (closing the window is not enough), then start it again.
- **Next to an installed copy:** both use the same data, and only one of them
  can be open at a time.

### Voice input

The whisper.cpp files are too big for git. Without them, everything except voice
input works.

1. Download
   [whisper-bin-x64.zip](https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip)
   (whisper.cpp build b5907). From its `Release` folder, copy `whisper-cli.exe`,
   `whisper.dll` and every `ggml*.dll` to `resources/whisper/bin`.
2. Download
   [ggml-base.en.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin)
   (148 MB) to `resources/whisper`.

### Make the installer

`npm run dist` builds the app and puts the installer in `dist`. It needs the
voice input files above, and stops if they are missing.

## License

[MIT](LICENSE). The installer also contains:

- Claude Code, which is not under the MIT license. It is under
  [Anthropic's own terms](https://code.claude.com/docs/en/legal-and-compliance).
- [whisper.cpp](https://github.com/ggml-org/whisper.cpp) and OpenAI's Whisper
  model, both under the MIT license.
