# 🤖 MERN Chatbot — OpenAI + Stripe + Tailwind (QuickGpt)

A full-stack **MERN** (MongoDB, Express, React, Node) chatbot starter that integrates **OpenAI** for conversation, **Stripe** for payments, and **Tailwind CSS** for styling. Includes emoji reactions, paywall-ready endpoints, and instructions to run locally.

---

## ✨ Features

* Chat UI built with React + Tailwind.
* Backend with Express + Node that proxies requests to OpenAI and handles Stripe payments.
* MongoDB stores users, sessions, message history, and emoji reactions.
* Emoji reactions on messages (optimistic UI, stored server-side).
* Example for paid sessions using Stripe Checkout or PaymentIntents.

---

## 📁 Project structure

```
mern-chatbot/
├─ server/
│  ├─ index.js               # Express server
│  ├─ routes/chat.js         # Chat + OpenAI endpoints
│  ├─ routes/payments.js     # Stripe endpoints
│  ├─ models/User.js
│  ├─ models/Message.js
│  └─ .env
├─ client/
│  ├─ package.json
│  ├─ tailwind.config.js
│  ├─ postcss.config.js
│  └─ src/
│     ├─ App.jsx
│     ├─ main.jsx
│     ├─ components/Chat.jsx
│     └─ styles/index.css
├─ README.md
└─ package.json (workspace / root)
```

---

## ⚙️ Environment variables (server/.env)

```
PORT=4000
MONGO_URI=mongodb+srv://user:pass@cluster0.mongodb.net/mern-chat
OPENAI_API_KEY=sk-...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
CLIENT_URL=http://localhost:3000
```

---

## 🧩 Server — key parts (server/index.js)

```js
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';

import chatRoutes from './routes/chat.js';
import paymentRoutes from './routes/payments.js';

dotenv.config();
const app = express();
app.use(cors({ origin: process.env.CLIENT_URL }));
app.use(express.json());

mongoose.connect(process.env.MONGO_URI).then(() => console.log('MongoDB connected'));

app.use('/api/chat', chatRoutes);
app.use('/api/payments', paymentRoutes);

app.listen(process.env.PORT || 4000, () => console.log('Server running'));
```

### routes/chat.js (important bits)

```js
import express from 'express';
import fetch from 'node-fetch';
import Message from '../models/Message.js';

const router = express.Router();
const OPENAI_KEY = process.env.OPENAI_API_KEY;

router.post('/', async (req, res) => {
  try {
    const { messages, userId } = req.body; // messages: [{role, content}]
    // forward to OpenAI
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${OPENAI_KEY}` },
      body: JSON.stringify({ model: 'gpt-4o-mini', messages, max_tokens: 800 }),
    });
    const data = await resp.json();
    const reply = data.choices?.[0]?.message ?? { role: 'assistant', content: 'No response' };

    // save message to DB
    await Message.create({ user: userId, role: reply.role, content: reply.content });

    res.json({ reply });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'chat failed' });
  }
});

// add emoji reaction
router.post('/react', async (req, res) => {
  const { messageId, emoji, userId } = req.body;
  // update Message schema to store reactions
  const msg = await Message.findById(messageId);
  msg.reactions = msg.reactions || [];
  msg.reactions.push({ user: userId, emoji });
  await msg.save();
  res.json({ ok: true, reactions: msg.reactions });
});

export default router;
```

---

## 💳 Payments — server/routes/payments.js

```js
import express from 'express';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const router = express.Router();

// Create Checkout Session
router.post('/create-checkout', async (req, res) => {
  const { priceId, successUrl, cancelUrl } = req.body;
  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'payment',
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: successUrl,
    cancel_url: cancelUrl,
  });
  res.json({ url: session.url });
});

// PaymentIntent (alternative)
router.post('/create-payment-intent', async (req, res) => {
  const { amount, currency = 'usd' } = req.body;
  const pi = await stripe.paymentIntents.create({ amount, currency });
  res.json({ clientSecret: pi.client_secret });
});

export default router;
```

Add webhook route similar to earlier README; verify signature and unlock paid features on `payment_intent.succeeded`.

---

## 🧠 Frontend — React + Tailwind (client/src/components/Chat.jsx)

```jsx
import { useState, useEffect, useRef } from 'react';

export default function Chat({ userId }){
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const listRef = useRef();

  useEffect(()=>{ /* load recent messages from /api/messages */ },[]);

  async function send(){
    if(!input) return;
    const userMsg = { role: 'user', content: input };
    setMessages(m => [...m, { ...userMsg, _id: Date.now().toString() }]);

    const resp = await fetch('/api/chat', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ messages:[userMsg], userId }) });
    const data = await resp.json();
    setMessages(m => [...m, data.reply]);
    setInput('');
  }

  async function react(messageId, emoji){
    // optimistic
    setMessages(msgs => msgs.map(m => m._id===messageId?{...m, reactions:[...(m.reactions||[]),emoji]}:m));
    await fetch('/api/chat/react', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ messageId, emoji, userId }) });
  }

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <div className="space-y-3" ref={listRef}>
        {messages.map(m => (
          <div key={m._id} className={`p-3 rounded-lg ${m.role==='user'?'bg-blue-50':'bg-gray-50'}`}>
            <div className="text-sm">{m.content}</div>
            <div className="mt-2">{(m.reactions||[]).map((r, i)=>(<span key={i} className="mr-2">{r}</span>))}</div>
            <div className="mt-2">
              {['👍','😂','❤️','😮'].map(e=> (
                <button key={e} onClick={()=>react(m._id,e)} className="px-2 py-1 rounded">{e}</button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex mt-4">
        <input value={input} onChange={e=>setInput(e.target.value)} className="flex-1 p-2 border rounded" />
        <button onClick={send} className="ml-2 px-4 py-2 bg-indigo-600 text-white rounded">Send</button>
      </div>
    </div>
  );
}
```

Add Tailwind via `npm install -D tailwindcss postcss autoprefixer` and config per Tailwind docs. Include `@tailwind base; @tailwind components; @tailwind utilities;` in `src/styles/index.css`.

---

## 🔐 Security & best practices

* Never expose `OPENAI_API_KEY` or `STRIPE_SECRET_KEY` to the browser.
* Rate-limit the chat endpoint and restrict long `max_tokens`.
* Validate webhooks using `STRIPE_WEBHOOK_SECRET` and use `express.raw` for the webhook route.
* Add authentication (JWT/session) and check payments before allowing paid features.

---

## 🛠️ Scripts (root or per-package)

```json
"scripts": {
  "start:server": "node server/index.js",
  "start:client": "cd client && npm run dev",
  "start": "concurrently \"npm run start:server\" \"npm run start:client\""
}
```

---

## 🧾 Want a ready-to-run zip or specific files (e.g., full server code, React app, Dockerfile)?

Tell me which files you want generated and I'll add them to the repo.

---

MIT
