import dotenv from 'dotenv';
dotenv.config();

console.log('Server starting...');

import express from 'express';
import cors from 'cors';
import { googleSheetsService } from './src/services/googleSheetsService.js';

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

// API Routes
app.get(['/api/health', '/api/heath'], async (req, res) => {
  const envStatus = {
    auth: {
      email: !!process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ? 'OK' : 'MISSING',
      key: !!process.env.GOOGLE_PRIVATE_KEY ? 'OK' : 'MISSING',
    },
    sheets: {
      users: !!process.env.GOOGLE_SHEET_ID_USERS ? 'OK' : 'MISSING',
      occurrences: !!process.env.GOOGLE_SHEET_ID_OCCURRENCES ? 'OK' : 'MISSING',
      students: !!process.env.GOOGLE_SHEET_ID_STUDENTS ? 'OK' : 'MISSING',
      grades: !!process.env.GOOGLE_SHEET_ID_GRADES ? 'OK' : 'MISSING',
    }
  };

  let googleAuthTest = 'NOT_TESTED';
  let keyDetails = 'N/A';
  
  try {
    if (envStatus.auth.email === 'OK' && envStatus.auth.key === 'OK') {
      const key = process.env.GOOGLE_PRIVATE_KEY || '';
      keyDetails = `Length: ${key.length}, HasHeaders: ${key.includes('BEGIN PRIVATE KEY')}, HasEscapedNewlines: ${key.includes('\\n')}`;
      
      // Test connection with a very small request
      await googleSheetsService.getRows(process.env.GOOGLE_SHEET_ID_USERS || '', 'Users!A1:A1');
      googleAuthTest = 'SUCCESS';
    }
  } catch (err: any) {
    googleAuthTest = `FAILED: ${err.message}`;
    console.error('Health check Google Auth failed:', err);
  }

  res.json({ 
    status: 'ok', 
    message: 'Server is running', 
    envStatus,
    googleAuthTest,
    keyDetails,
    vercel: !!process.env.VERCEL,
    node_env: process.env.NODE_ENV,
    timestamp: new Date().toISOString()
  });
});

// Auth Login
app.post('/api/auth/login', async (req, res) => {
  console.log('Login attempt:', req.body.username, req.body.role);
  const { username, password, role } = req.body;
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_USERS;
    if (!sheetId) {
      console.error('GOOGLE_SHEET_ID_USERS is not defined');
      return res.status(500).json({ error: 'Configuração do servidor incompleta (Sheet ID)' });
    }

    const rows = await googleSheetsService.getRows(sheetId, 'Users!A2:E');
    if (!rows) {
      console.warn('No rows returned from Users sheet');
      return res.status(401).json({ error: 'Nenhum usuário cadastrado na planilha' });
    }

    const user = rows.find(row => row[0] === username && row[1] === password && row[2] === role);

    if (user) {
      console.log('Login successful for:', username);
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
      console.warn('Invalid credentials for:', username);
      res.status(401).json({ error: 'Usuário ou senha incorretos' });
    }
  } catch (error: any) {
    console.error('Detailed login error:', error);
    res.status(500).json({ error: `Erro ao acessar planilha: ${error.message || 'Erro desconhecido'}` });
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

// Students List
app.get('/api/management/students', async (req, res) => {
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_STUDENTS;
    if (!sheetId) throw new Error('Students Sheet ID not configured');

    const rows = await googleSheetsService.getRows(sheetId, 'Students!A2:D');
    const students = (rows || []).map(row => ({
      id: row[0],
      name: row[1],
      class: row[2],
      status: row[3]
    }));

    res.json(students);
  } catch (error) {
    console.error('Fetch students error:', error);
    res.status(500).json({ error: 'Erro ao buscar alunos' });
  }
});

// Grades
app.get('/api/student/grades/:username', async (req, res) => {
  const { username } = req.params;
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_GRADES;
    if (!sheetId) throw new Error('Grades Sheet ID not configured');

    const rows = await googleSheetsService.getRows(sheetId, 'Grades!A2:G');
    const userGrades = (rows || [])
      .filter(row => row[0] === username)
      .map(row => ({
        subject: row[1],
        b1: row[2],
        b2: row[3],
        b3: row[4],
        b4: row[5],
        final: row[6]
      }));

    res.json(userGrades);
  } catch (error) {
    console.error('Fetch grades error:', error);
    res.status(500).json({ error: 'Erro ao buscar notas' });
  }
});

// Vite middleware for development
async function setupVite() {
  if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
    try {
      console.log('Integrating Vite middleware...');
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: 'spa',
      });
      app.use(vite.middlewares);
      console.log('Vite middleware integrated successfully');
    } catch (e) {
      console.warn('Vite not found or failed to load, skipping middleware');
    }
  }
}

// Add 404 and Error handlers
const addFinalHandlers = () => {
  // 404 Handler
  app.use((req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ 
        error: 'Rota não encontrada', 
        path: req.path,
        suggestion: req.path.includes('heath') ? 'Você quis dizer /api/health?' : undefined
      });
    }
    // For non-API routes, if we are here and Vite didn't handle it, it's a real 404
    res.status(404).send('Not Found');
  });

  // Error handling middleware
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Unhandled Error:', err);
    res.status(500).json({
      error: 'Erro interno do servidor',
      message: err.message,
      stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });
  });
};

// Startup logic
if (!process.env.VERCEL) {
  setupVite().then(() => {
    addFinalHandlers();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  });
} else {
  // On Vercel, handlers are added immediately
  addFinalHandlers();
}

export default app;
