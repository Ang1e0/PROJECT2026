/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import fs from 'fs/promises';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Add JSON parsing middleware with a comfortable size limit
  app.use(express.json({ limit: '15mb' }));

  // Filesystem JSON Db paths and handlers
  const dbPath = path.join(process.cwd(), 'server-db.json');

  async function loadServerDB() {
    try {
      const raw = await fs.readFile(dbPath, 'utf8');
      return JSON.parse(raw);
    } catch (e) {
      const freshSeed = { users: [], user_data: {} };
      await fs.writeFile(dbPath, JSON.stringify(freshSeed, null, 2), 'utf8');
      return freshSeed;
    }
  }

  async function saveServerDB(db: any) {
    await fs.writeFile(dbPath, JSON.stringify(db, null, 2), 'utf8');
  }

  // --- API BACKEND AUTHENTICATION AND CLOUD SYNCHRONIZATION ENDPOINTS ---

  // 1. Authentication: Register
  app.post('/api/auth/register', async (req: express.Request, res: express.Response) => {
    try {
      const { username, email, password } = req.body;
      if (!username || !email || !password) {
        return res.status(400).json({ error: 'Username, Email, and Password are all required' });
      }

      const sdb = await loadServerDB();
      const lowerEmail = email.toLowerCase();
      
      const exists = sdb.users.find((u: any) => u.email === lowerEmail);
      if (exists) {
        return res.status(400).json({ error: 'An account with that email already exists' });
      }

      const userId = 'user_srv_' + Math.random().toString(36).substring(2, 11);
      const newUser = {
        user_id: userId,
        username,
        email: lowerEmail,
        password_hash: password,
        created_at: new Date().toISOString()
      };

      sdb.users.push(newUser);
      
      // Seed nice standard routines instantly on the server file
      sdb.user_data[userId] = {
        lastUpdated: Date.now(),
        activity_logs: [],
        routines: [
          { routine_id: 'rout_s1', user_id: userId, title: 'Keep hydrated: 3L water', status: 'pending', category: 'hydration', last_updated: new Date().toISOString() },
          { routine_id: 'rout_s2', user_id: userId, title: 'Morning 20 Minute Stretch & Jog', status: 'pending', category: 'exercise', last_updated: new Date().toISOString() },
          { routine_id: 'rout_s3', user_id: userId, title: 'Read a book for 15 minutes', status: 'pending', category: 'reading', last_updated: new Date().toISOString() }
        ],
        routine_history: [],
        goals: [],
        journal_entries: [],
        ai_feedback: [],
        rewards: []
      };

      await saveServerDB(sdb);
      return res.json({ message: 'User registered successfully!' });
    } catch (err: any) {
      console.error("Register endpoint issue:", err);
      return res.status(500).json({ error: err.message || 'Internal server issue' });
    }
  });

  // 2. Authentication: Login / Auto-Registration fallback
  app.post('/api/auth/login', async (req: express.Request, res: express.Response) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const sdb = await loadServerDB();
      const lowerEmail = email.toLowerCase();
      let user = sdb.users.find((u: any) => u.email === lowerEmail);

      if (!user) {
        // Auto register to make first use completely frictionless
        const parts = email.split('@');
        const name = parts[0] ? parts[0] : 'Companion';
        const userId = 'user_srv_' + Math.random().toString(36).substring(2, 11);
        
        user = {
          user_id: userId,
          username: name,
          email: lowerEmail,
          password_hash: password,
          created_at: new Date().toISOString()
        };
        sdb.users.push(user);
        
        sdb.user_data[userId] = {
          lastUpdated: Date.now(),
          activity_logs: [],
          routines: [
            { routine_id: 'rout_s1', user_id: userId, title: 'Keep hydrated: 3L water', status: 'pending', category: 'hydration', last_updated: new Date().toISOString() },
            { routine_id: 'rout_s2', user_id: userId, title: 'Morning 20 Minute Stretch & Jog', status: 'pending', category: 'exercise', last_updated: new Date().toISOString() },
            { routine_id: 'rout_s3', user_id: userId, title: 'Read a book for 15 minutes', status: 'pending', category: 'reading', last_updated: new Date().toISOString() }
          ],
          routine_history: [],
          goals: [],
          journal_entries: [],
          ai_feedback: [],
          rewards: []
        };
        await saveServerDB(sdb);
      }

      if (user.password_hash !== password) {
        return res.status(401).json({ error: 'Authentication failed: Incorrect password' });
      }

      // Generate a new secure session token
      const token = 'token_srv_' + Math.random().toString(36).substring(2, 15);
      user.token = token;
      
      await saveServerDB(sdb);

      return res.json({
        token,
        user: {
          user_id: user.user_id,
          username: user.username,
          email: user.email
        },
        syncData: sdb.user_data[user.user_id]
      });
    } catch (err: any) {
      console.error("Login endpoint issue:", err);
      return res.status(500).json({ error: err.message || 'Internal server issue' });
    }
  });

  // 3. Cloud Database Splicing: Pull
  app.post('/api/sync/pull', async (req: express.Request, res: express.Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) return res.status(401).json({ error: 'No authorization header supplied' });
      const token = authHeader.replace('Bearer ', '');

      const sdb = await loadServerDB();
      const user = sdb.users.find((u: any) => u.token === token);
      if (!user) return res.status(401).json({ error: 'Invalid or expired session token' });

      // Return the complete DB state block for the user
      const userData = sdb.user_data[user.user_id] || {
        lastUpdated: Date.now(),
        activity_logs: [],
        routines: [],
        routine_history: [],
        goals: [],
        journal_entries: [],
        ai_feedback: [],
        rewards: []
      };

      return res.json(userData);
    } catch (err: any) {
      console.error("Pull sync endpoint issue:", err);
      return res.status(500).json({ error: err.message || 'Internal pull sync crash' });
    }
  });

  // 4. Cloud Database Splicing: Push
  app.post('/api/sync/push', async (req: express.Request, res: express.Response) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader) return res.status(401).json({ error: 'No authorization header supplied' });
      const token = authHeader.replace('Bearer ', '');

      const { clientData } = req.body;
      if (!clientData) return res.status(400).json({ error: 'Missing clientData database block payload' });

      const sdb = await loadServerDB();
      const user = sdb.users.find((u: any) => u.token === token);
      if (!user) return res.status(401).json({ error: 'Invalid or expired session token' });

      // Save user's primary backup block
      sdb.user_data[user.user_id] = {
        ...clientData,
        lastUpdated: clientData.lastUpdated || Date.now()
      };

      await saveServerDB(sdb);
      return res.json({ success: true, serverLastUpdated: sdb.user_data[user.user_id].lastUpdated });
    } catch (err: any) {
      console.error("Push sync endpoint issue:", err);
      return res.status(500).json({ error: err.message || 'Internal push sync crash' });
    }
  });

  // Check if we have a compiled static build available
  const distPath = path.join(process.cwd(), 'dist');
  let hasProductionBuild = false;
  try {
    const stats = await fs.stat(path.join(distPath, 'index.html'));
    hasProductionBuild = stats.isFile();
  } catch (e) {
    hasProductionBuild = false;
  }

  // Serve static assets if we have a compiled build, otherwise mount Vite in dev mode
  if (hasProductionBuild || process.env.NODE_ENV === "production") {
    console.log(`[Server] Serving compiled production app from: ${distPath}`);
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    console.log(`[Server] No local build found or in dev environment. Mounting Vite dev server mid-stream...`);
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Self-Care System with Cloud Sync running on http://localhost:${PORT}`);
  });
}

startServer();
