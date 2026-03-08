import express from 'express';
import { createServer as createViteServer } from 'vite';
import cors from 'cors';
import dotenv from 'dotenv';
import { googleSheetsService } from './src/services/googleSheetsService';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // API Routes
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Server is running' });
  });

  // Auth Login
  app.post('/api/auth/login', async (req, res) => {
    const { username, password, role } = req.body;
    try {
      const sheetId = process.env.GOOGLE_SHEET_ID_USERS;
      if (!sheetId) throw new Error('Users Sheet ID not configured');

      const rows = await googleSheetsService.getRows(sheetId, 'Users!A2:E');
      if (!rows) return res.status(401).json({ error: 'No users found' });

      const user = rows.find(row => row[0] === username && row[1] === password && row[2] === role);

      if (user) {
        res.json({
          success: true,
          user: {
            username: user[0],
            role: user[2],
            name: user[3],
            meta: user[4]
          }
        });
      } else {
        res.status(401).json({ error: 'Credenciais inválidas' });
      }
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Erro no servidor durante o login' });
    }
  });

  // Management Occurrences
  app.get('/api/management/occurrences', async (req, res) => {
    try {
      const sheetId = process.env.GOOGLE_SHEET_ID_OCCURRENCES;
      if (!sheetId) throw new Error('Occurrences Sheet ID not configured');

      const rows = await googleSheetsService.getRows(sheetId, 'Occurrences!A2:G');
      const occurrences = (rows || []).map(row => ({
        id: row[0],
        student: row[1],
        class: row[2],
        type: row[3],
        date: row[4],
        description: row[5],
        severity: row[6]
      }));

      res.json(occurrences);
    } catch (error) {
      console.error('Fetch occurrences error:', error);
      res.status(500).json({ error: 'Erro ao buscar ocorrências' });
    }
  });

  app.post('/api/management/occurrences', async (req, res) => {
    const occurrence = req.body;
    try {
      const sheetId = process.env.GOOGLE_SHEET_ID_OCCURRENCES;
      if (!sheetId) throw new Error('Occurrences Sheet ID not configured');

      const id = Date.now().toString();
      const newRow = [
        id,
        occurrence.student,
        occurrence.class,
        occurrence.type,
        occurrence.date,
        occurrence.description,
        occurrence.severity
      ];

      await googleSheetsService.appendRow(sheetId, 'Occurrences!A:G', newRow);
      res.json({ success: true, id });
    } catch (error) {
      console.error('Save occurrence error:', error);
      res.status(500).json({ error: 'Erro ao salvar ocorrência' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve static files from dist
    app.use(express.static('dist'));
    app.get('*', (req, res) => {
      res.sendFile('index.html', { root: 'dist' });
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
