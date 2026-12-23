# Two Strangers

Anonymous chat with strangers — one click to connect, no sign-up.

> 📖 النسخة العربية: [README-AR.md](README-AR.md)

🌐 **Live sites:** [twostrangers.link](https://twostrangers.link) · [twostranger.cv](https://twostranger.cv)

## What's inside

- **Start chat** button → finds a stranger → instant connection
- Text messages + a “stranger is typing…” indicator
- **Next** stranger, **End** chat, and **Report** buttons
- Live counter of people online right now
- Full Arabic interface, works on mobile and desktop

Built with Node.js, Socket.IO and WebRTC.

## Deploy free on Render

1. Fork this repo to your GitHub account.
2. Go to [render.com](https://render.com) → **New +** → **Web Service**.
3. Connect GitHub and pick your forked repo (`two-strangers`).
4. Render reads `render.yaml` automatically — just press **Create Web Service**.
5. Plan: **Free**.

Your site will be live at a `*.onrender.com` address. You can also attach your own domain later from Render **Settings → Custom Domains**.

> Note: on Render's free plan the site sleeps after 15 minutes of inactivity and takes ~a minute to wake up on the next visit. That's normal for the free tier (750 hours/month).

## Run it on your machine

```bash
npm install
npm start
```

Then open http://localhost:3000 in the browser. Open it in two tabs to test chatting with yourself.
