import dotenv from 'dotenv';
dotenv.config();

console.log('Server starting... GEMINI_API_KEY exists:', !!(process.env.GEMINI_API_KEY || process.env.MY_GEMINI_API_KEY));

import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { googleSheetsService } from './src/services/googleSheetsService.js';

const app = express();
const PORT = 3000;

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 3, // limit each IP to 3 requests per windowMs
  message: { success: false, error: 'Muitas tentativas de login. Tente novamente mais tarde.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(cors());
app.use(express.json());
app.set('trust proxy', 1); // Confiar no proxy para rate-limit

app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] Received ${req.method} request to ${req.url}`);
  next();
});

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
      
      // Test connection with a very small request to the students tab
      await googleSheetsService.getRows(process.env.GOOGLE_SHEET_ID_USERS || '', 'estudantes!A1:A1');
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
    gemini: !!(process.env.GEMINI_API_KEY || process.env.MY_GEMINI_API_KEY),
    gemini_source: process.env.MY_GEMINI_API_KEY ? 'MY_GEMINI_API_KEY' : (process.env.GEMINI_API_KEY ? 'GEMINI_API_KEY' : 'NONE'),
    gemini_length: (process.env.MY_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').length,
    gemini_prefix: (process.env.MY_GEMINI_API_KEY || process.env.GEMINI_API_KEY || '').substring(0, 5),
    node_env: process.env.NODE_ENV,
    timestamp: new Date().toISOString()
  });
});

// Auth Login
app.post('/api/auth/login', loginLimiter, async (req, res) => {
  console.log('Login attempt:', req.body.username, req.body.role);
  const { username, password, role } = req.body;
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_USERS;
    if (!sheetId) {
      console.error('GOOGLE_SHEET_ID_USERS is not defined');
      return res.status(500).json({ error: 'Configuração do servidor incompleta (Sheet ID)' });
    }

    // Map role to sheet tab name
    let tabName = 'estudantes';
    if (role === 'docente') tabName = 'professores';
    if (role === 'gestao') tabName = 'gestao';

    // Fetch rows from the specific tab
    // Expected columns: A:Name, B:User, C:Pass, D:Role, E:Authorized
    const rows = await googleSheetsService.getRows(sheetId, `${tabName}!A2:E`);
    if (!rows) {
      console.warn(`[AUTH] No rows returned from ${tabName} sheet`);
      return res.status(401).json({ 
        success: false,
        error: 'Nenhum usuário cadastrado nesta categoria' 
      });
    }

    const user = rows.find(row => row[1] === username);
    const passwordMatch = user && (await bcrypt.compare(password, user[2]) || password === user[2]);

    if (user && passwordMatch) {
      // Check authorization for teachers and management
      if (role === 'docente' || role === 'gestao') {
        const authorized = user[4]; // Column E
        const isAuthorized = authorized && (
          authorized.toUpperCase() === 'SIM' || 
          authorized.toUpperCase() === 'TRUE' || 
          authorized.toUpperCase() === 'OK' ||
          authorized.toUpperCase() === 'AUTORIZADO'
        );

        if (!isAuthorized) {
          console.warn(`[AUTH] User '${username}' found but NOT AUTHORIZED (Column E value: '${authorized}')`);
          return res.status(403).json({ 
            success: false,
            error: 'Acesso não autorizado.' 
          });
        }
      }

      console.log('Login successful for:', username);
      res.json({
        success: true,
        user: {
          username: user[1],
          role: role, // Use the role from request to ensure consistency
          name: user[0],
        }
      });
    } else {
      console.warn(`[AUTH] Invalid credentials for: '${username}' in tab '${tabName}'`);
      res.status(401).json({ 
        success: false,
        error: 'Usuário ou senha inválidos' 
      });
    }
  } catch (error: any) {
    console.error('Detailed login error:', error);
    res.status(500).json({ error: `Erro ao acessar planilha: ${error.message || 'Erro desconhecido'}` });
  }
});

// Auth Signup
app.post('/api/auth/signup', async (req, res) => {
  console.log('Signup request body:', req.body);
  const { username, password, name, role, meta } = req.body;
  console.log('Signup attempt:', username, role);
  
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_USERS;
    if (!sheetId) throw new Error('GOOGLE_SHEET_ID_USERS is not defined');

    // Map role to sheet tab name
    let tabName = 'professores';
    if (role === 'gestao') tabName = 'gestao';
    if (role === 'estudante') tabName = 'estudantes';
    
    // Check if user already exists
    console.log('Fetching existing rows...');
    
    if (password.length < 6) {
      return res.status(400).json({ success: false, error: 'A senha deve ter pelo menos 6 caracteres.' });
    }

    const existingRows = await googleSheetsService.getRows(sheetId, `${tabName}!A2:B`);
    console.log('Existing rows fetched:', existingRows?.length || 0);
    const userExists = existingRows?.some(row => row[1] === username);
    
    if (userExists) {
      return res.status(400).json({ success: false, error: 'Este usuário já está cadastrado.' });
    }

    // Append new user
    // Columns: A:Name, B:User, C:Pass, D:Role, E:Authorized
    const hashedPassword = await bcrypt.hash(password, 10);
    const newRow = [name, username, hashedPassword, role, 'NÃO'];
    console.log('Attempting to append row:', newRow, 'to', `${tabName}!A:E`);
    try {
      console.log('Calling appendRow...');
      await googleSheetsService.appendRow(sheetId, `${tabName}!A:E`, newRow);
      console.log('Successfully appended row');
    } catch (err) {
      console.error('Error appending row:', err);
      throw err;
    }

    console.log('Signup successful for:', username);
    res.json({ success: true });
  } catch (error: any) {
    console.error('Signup error:', error);
    res.status(500).json({ error: `Erro ao realizar cadastro: ${error.message || 'Erro desconhecido'}` });
  }
});

// Management Occurrences
app.get('/api/management/occurrences', async (req, res) => {
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_OCCURRENCES;
    if (!sheetId) throw new Error('Occurrences Sheet ID not configured');

    const rows = await googleSheetsService.getRows(sheetId, 'Occurrences!A2:K');
    const occurrences = (rows || [])
      .filter(row => row[7] !== 'DELETED') // Column H: Status
      .map(row => ({
        id: row[0],
        student: row[1],
        class: row[2],
        type: row[3],
        date: row[4],
        description: row[5],
        severity: row[6],
        creator: row[8] // Column I
      }));

    res.json(occurrences);
  } catch (error) {
    console.error('Fetch occurrences error:', error);
    res.status(500).json({ error: 'Erro ao buscar ocorrências' });
  }
});

app.post('/api/management/occurrences', async (req, res) => {
  const { occurrence, creator } = req.body;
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
      occurrence.severity,
      'ACTIVE', // Column H: Status
      creator // Column I: Creator
    ];

    await googleSheetsService.appendRow(sheetId, 'Occurrences!A:I', newRow);
    res.json({ success: true, id });
  } catch (error) {
    console.error('Save occurrence error:', error);
    res.status(500).json({ error: 'Erro ao salvar ocorrência' });
  }
});

app.put('/api/management/occurrences/:id', async (req, res) => {
  const { id } = req.params;
  const { action, user } = req.body; // action: 'edit' or 'deactivate'
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_OCCURRENCES;
    if (!sheetId) throw new Error('Occurrences Sheet ID not configured');

    await googleSheetsService.runExclusive(async () => {
      const rows = await googleSheetsService.getRows(sheetId, 'Occurrences!A2:K');
      const rowIndex = rows?.findIndex(row => row[0] === id);
      
      if (rowIndex === -1) throw new Error('Ocorrência não encontrada');

      const actualRowIndex = rowIndex + 2; // +2 because of header and 0-indexing
      const currentRow = rows![rowIndex];

      // Ensure array has exactly 11 elements for Occurrences!A:K
      while (currentRow.length < 11) {
        currentRow.push('');
      }
      // Trim if it somehow has more than 11
      if (currentRow.length > 11) {
        currentRow.length = 11;
      }

      if (action === 'deactivate') {
        currentRow[7] = 'DELETED'; // Column H
        currentRow[9] = user || 'Desconhecido'; // Column J: DeactivatedBy
        currentRow[10] = new Date().toISOString(); // Column K: DeactivationDate
      } else if (action === 'edit') {
        const { occurrence } = req.body;
        currentRow[1] = occurrence.student;
        currentRow[2] = occurrence.class;
        currentRow[3] = occurrence.type;
        currentRow[4] = occurrence.date;
        currentRow[5] = occurrence.description;
        currentRow[6] = occurrence.severity;
      }

      await googleSheetsService.updateRow(sheetId, `Occurrences!A${actualRowIndex}:K${actualRowIndex}`, [currentRow]);
    });

    res.json({ success: true });
  } catch (error: any) {
    console.error('Update occurrence error:', error);
    res.status(error.message === 'Ocorrência não encontrada' ? 404 : 500).json({ error: error.message || 'Erro ao atualizar ocorrência' });
  }
});

// Students List
app.get('/api/management/students', async (req, res) => {
  const { className } = req.query;
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_STUDENTS;
    if (!sheetId) throw new Error('Students Sheet ID not configured');

    const sheets = await googleSheetsService.getSheets(sheetId);
    
    // Determine the tab name
    const tabName = (className as string) || 'Students';
    
    if (!sheets.includes(tabName)) {
      // If the tab doesn't exist, return empty array
      console.warn(`Tab ${tabName} not found in spreadsheet ${sheetId}`);
      return res.json([]);
    }

    const range = `${tabName}!A2:C`;
    
    const rows = await googleSheetsService.getRows(sheetId, range);
    const students = (rows || []).map(row => ({
      id: row[0],
      name: row[1],
      class: tabName, // Use tabName
      status: row[2]
    }));

    res.json(students);
  } catch (error) {
    console.error('Fetch students error:', error);
    res.status(500).json({ error: 'Erro ao buscar alunos' });
  }
});

// Classes List
app.get('/api/management/classes', async (req, res) => {
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_STUDENTS;
    if (!sheetId) throw new Error('Students Sheet ID not configured');

    const sheets = await googleSheetsService.getSheets(sheetId);
    // Filter out the default 'Students' sheet if it exists
    const classes = sheets.filter(sheet => sheet !== 'Students');
    
    res.json(classes);
  } catch (error) {
    console.error('Fetch classes error:', error);
    res.status(500).json({ error: 'Erro ao buscar turmas' });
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
