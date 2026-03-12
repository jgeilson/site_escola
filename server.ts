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
      attendance: !!process.env.GOOGLE_SHEET_ID_ATTENDANCE ? 'OK' : (!!process.env.GOOGLE_SHEET_ID_STUDENTS ? 'OK (FALLBACK)' : 'MISSING'),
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
          meta: user[3], // Column D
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

// Helper to convert column index to letter (1-indexed)
function columnToLetter(column: number): string {
  let temp, letter = '';
  while (column > 0) {
    temp = (column - 1) % 26;
    letter = String.fromCharCode(temp + 65) + letter;
    column = (column - temp - 1) / 26;
  }
  return letter;
}

// Attendance Endpoints
app.get('/api/management/attendance/classes', async (req, res) => {
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_ATTENDANCE || process.env.GOOGLE_SHEET_ID_STUDENTS;
    if (!sheetId) throw new Error('Attendance Sheet ID not configured');
    const sheets = await googleSheetsService.getSheets(sheetId);
    // Filter out internal sheets if any
    const classes = sheets.filter(s => s !== 'Students' && s !== 'Grades' && s !== 'Occurrences' && s !== 'dados');
    res.json(classes);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/management/attendance/students/:className', async (req, res) => {
  const { className } = req.params;
  try {
    // Para a frequência, lemos os nomes diretamente da planilha de frequência
    // para garantir que a linha do "P/F" corresponda exatamente ao aluno.
    const sheetId = process.env.GOOGLE_SHEET_ID_ATTENDANCE || process.env.GOOGLE_SHEET_ID_STUDENTS;
    if (!sheetId) throw new Error('Attendance Sheet ID not configured');
    
    // Conforme informado, na planilha de frequência os estudantes estão a partir da linha 4
    // Lemos B e C (Nome e Status)
    const rows = await googleSheetsService.getAllValues(sheetId, `${className}!B4:C`);
    const students = rows
      .filter(r => {
        const name = (r[0] || '').toString().trim();
        if (!name || name.toUpperCase() === 'NOME DOS ESTUDANTES') return false;
        
        // Verifica o status na Coluna C da planilha de frequência (índice 1 aqui pois começamos na B)
        const status = (r[1] || '').toString().toLowerCase().trim();
        const isInactive = status.includes('inativo') || 
                           status.includes('desativado') || 
                           status.includes('inactive');
        
        return !isInactive;
      })
      .map(r => r[0]);
    
    res.json(students);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/management/attendance/save', async (req, res) => {
  const { className, statusArray, date, responsible } = req.body;
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_ATTENDANCE || process.env.GOOGLE_SHEET_ID_STUDENTS;
    if (!sheetId) throw new Error('Attendance Sheet ID not configured');

    await googleSheetsService.runExclusive(async (service) => {
      // 1. Identify next column using row 2
      const row2 = await service.getRowValues(sheetId, `${className}!2:2`);
      let nextCol = row2.length + 1;
      if (nextCol < 3) nextCol = 3;

      const colLetter = columnToLetter(nextCol);

      // 1.5 Ensure sheet has enough rows and columns
      // Row 4 is where students start, so we need 4 + statusArray.length - 1
      const requiredRows = 4 + statusArray.length - 1;
      await service.ensureDimensions(sheetId, className, requiredRows, nextCol);

      // 2. Format date
      const dt = new Date(date + 'T12:00:00'); // Use noon to avoid timezone issues
      const formattedDate = `${dt.getDate().toString().padStart(2, '0')}/${(dt.getMonth() + 1).toString().padStart(2, '0')}`;
      const daysPt = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
      const daySem = daysPt[dt.getDay()];

      // 3. Update headers
      await service.updateCellInternal(sheetId, `${className}!${colLetter}2`, formattedDate);
      await service.updateCellInternal(sheetId, `${className}!${colLetter}3`, daySem);

      // 4. Update attendance list
      const statusList = statusArray.map((item: any) => [item.status]);
      await service.updateColumnInternal(sheetId, `${className}!${colLetter}4`, statusList);

      // 5. Record metadata in 'dados' sheet
      // Columns: Date, Class, Responsible, Timestamp
      const now = new Date();
      const formatter = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Fortaleza',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      const parts = formatter.formatToParts(now);
      const d = parts.find(p => p.type === 'day')?.value;
      const m = parts.find(p => p.type === 'month')?.value;
      const y = parts.find(p => p.type === 'year')?.value;
      const h = parts.find(p => p.type === 'hour')?.value;
      const min = parts.find(p => p.type === 'minute')?.value;
      const timestamp = `${d}/${m}/${y} - ${h}:${min}`;
      const metadataRow = [formattedDate, className, responsible || 'Desconhecido', timestamp];
      
      // Ensure 'dados' sheet exists and has columns
      try {
        await service.ensureDimensions(sheetId, 'dados', 1, 4);
        
        // Check if headers are needed
        const existingData = await service.getRowValues(sheetId, 'dados!A1:D1');
        if (existingData.length === 0) {
          await service.updateRowInternal(sheetId, 'dados!A1:D1', ['Data', 'Turma', 'Responsável', 'Data/Hora Registro']);
        }
        
        await service.appendRowInternal(sheetId, 'dados!A:D', metadataRow);
      } catch (err) {
        console.error('Error recording metadata in dados sheet:', err);
        // Don't fail the whole request if metadata recording fails
      }
    });

    res.json({ success: true });
  } catch (error: any) {
    console.error('Save attendance error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/management/attendance/stats/:className', async (req, res) => {
  const { className } = req.params;
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_ATTENDANCE || process.env.GOOGLE_SHEET_ID_STUDENTS;
    if (!sheetId) throw new Error('Attendance Sheet ID not configured');

    const data = await googleSheetsService.getAllValues(sheetId, `${className}!A1:ZZ`);
    if (data.length < 4) return res.json(null);

    const headerDates = data[1].slice(2); // Row 2, from Col C
    const studentsData = data.slice(3); // From Row 4

    let totalClassFreq = 0;
    const individuals = [];
    const validStudents = studentsData.filter(r => r[1] && r[1].trim().toUpperCase() !== 'NOME DOS ESTUDANTES');

    for (const row of validStudents) {
      const name = row[1];
      const history = row.slice(2);
      
      let p = 0, f = 0, j = 0, started = false;
      const realHistory: string[] = [];
      const dayAbsences: Record<string, number> = {};

      history.forEach((status, idx) => {
        if (!started && ["P", "F", "J"].includes(status)) started = true;
        if (started) {
          realHistory.push(status);
          if (status === "P") p++;
          else if (status === "F") {
            f++;
            const day = headerDates[idx] || "-";
            dayAbsences[day] = (dayAbsences[day] || 0) + 1;
          }
          else if (status === "J") j++;
        }
      });

      // Consecutive absences from end
      let consecutive = 0;
      for (let i = realHistory.length - 1; i >= 0; i--) {
        if (realHistory[i] === "F") consecutive++;
        else if (["P", "J"].includes(realHistory[i])) break;
      }

      const total = realHistory.length;
      const pPerc = total > 0 ? (p / total) * 100 : 0;
      const fPerc = total > 0 ? (f / total) * 100 : 0;
      
      const criticalDay = Object.keys(dayAbsences).reduce((a, b) => dayAbsences[a] > dayAbsences[b] ? a : b, "-");

      totalClassFreq += pPerc;
      individuals.push({
        name,
        p: `${Math.round(pPerc)}%`,
        f: `${Math.round(fPerc)}%`,
        criticalDay,
        consecutive,
        alert: fPerc >= 25 || consecutive >= 3
      });
    }

    res.json({
      totalClasses: headerDates.length,
      classFrequency: `${Math.round(totalClassFreq / validStudents.length)}%`,
      individuals
    });
  } catch (error: any) {
    console.error('Stats error:', error);
    res.status(500).json({ error: error.message });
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

    await googleSheetsService.runExclusive(async (service) => {
      const rows = await service.getRows(sheetId, 'Occurrences!A2:K');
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

      await service.updateRowInternal(sheetId, `Occurrences!A${actualRowIndex}:K${actualRowIndex}`, currentRow);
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
    const tabName = (className as string)?.trim() || 'Students';
    
    if (!sheets.includes(tabName)) {
      console.warn(`Tab ${tabName} not found in spreadsheet ${sheetId}`);
      return res.json([]);
    }

    // Lemos apenas as colunas A, B e C (A2:C)
    const range = `${tabName}!A2:C`;
    
    const rows = await googleSheetsService.getRows(sheetId, range);
    const students = (rows || [])
      .filter(row => {
        // row[1] é a Coluna B (Nome)
        const name = (row[1] || '').toString().trim();
        
        // Filtra cabeçalhos e linhas vazias
        if (!name || name.toUpperCase() === 'NOME DOS ESTUDANTES') return false;
        
        // row[2] é a Coluna C (Status)
        // Verificação direta e robusta na Coluna C
        const status = (row[2] || '').toString().toLowerCase().trim();
        
        // Se a Coluna C contiver "inativo", "desativado" ou "inactive", remove o aluno
        const isInactive = status.includes('inativo') || 
                           status.includes('desativado') || 
                           status.includes('inactive');
        
        return !isInactive;
      })
      .map(row => ({
        id: row[0] || '',
        name: row[1],
        class: tabName,
        status: row[2] || ''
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
    const classes = sheets.filter(sheet => sheet !== 'Students' && sheet !== 'dados');
    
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
