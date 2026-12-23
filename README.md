# Two Strangers

Anonymous chat with strangers — one click to connect, no sign-up.

> 📖 النسخة العربية: [README-AR.md](README-AR.md)

🌐 **Live sites:** [twostrangers.link](https://twostrangers.link) · [twostranger.cv](https://twostranger.cv)

![Two Strangers — واجهة الموقع](https://twostrangers.link/landing.webp)

## What's inside

- **Start chat** button → finds a stranger → instant connection
- Text messages + a “stranger is typing…” indicator
- **Next** stranger, **End** chat, and **Report** buttons
- Live counter of people online right now
- Full Arabic interface, works on mobile and desktop

Built with Node.js and WebSocket (`ws`).

## Run locally

```bash
npm install
cp .env.example .env
npm start
```

## Test

```bash
npm test
```

## Deploy free on Render

1. Fork this repo to your GitHub account.
2. Go to [render.com](https://render.com) → **New +** → **Web Service**.
3. Connect the fork, set the root directory to `.`, build command `npm install`, start command `node server.js`.
4. Add env var `PORT=10000` (Render sets it automatically).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). For security issues, see [SECURITY.md](SECURITY.md).

## Contact

Open an issue on [GitHub](https://github.com/Twostrangers/two-strangers/issues) — based in Egypt 🇪🇬.

## License

MIT — see [LICENSE](LICENSE).
