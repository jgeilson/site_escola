import dotenv from 'dotenv';
dotenv.config();
import { GoogleGenAI } from '@google/genai';
import { google } from 'googleapis';

console.log('Server starting... GEMINI_API_KEY exists:', !!(process.env.GEMINI_API_KEY || process.env.MY_GEMINI_API_KEY));

import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { googleSheetsService } from './src/services/googleSheetsService.js';
import multer from 'multer';
import { googleDriveService } from './src/services/googleDriveService.js';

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
app.use(express.json({ limit: '2mb' }));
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

// Instagram Feed Proxy
app.get('/api/instagram-feed', async (req, res) => {
  try {
    const sheetId = process.env.VITE_GOOGLE_SHEET_ID;
    if (!sheetId) {
      return res.status(400).json({ error: 'VITE_GOOGLE_SHEET_ID não configurado no servidor' });
    }

    if (sheetId.startsWith('2PACX-')) {
      return res.status(400).json({ 
        error: 'ID de planilha inválido para o servidor. Use o ID padrão da URL da planilha (ex: 1abc...), não o ID de publicação (2PACX-).' 
      });
    }

    // Fetch all values from the first sheet (assuming it's the one with embeds)
    let rows;
    try {
      const sheets = await googleSheetsService.getSheets(sheetId);
      const firstSheet = sheets[0] || 'Sheet1';
      rows = await googleSheetsService.getAllValues(sheetId, `${firstSheet}!A:A`);
    } catch (sheetError: any) {
      console.error('Error accessing Google Sheet:', sheetError.message);
      return res.status(500).json({ 
        error: `Erro ao acessar a planilha: ${sheetError.message}. Verifique se o ID está correto e se a planilha foi compartilhada com o e-mail da conta de serviço.` 
      });
    }
    
    if (!rows || rows.length === 0) {
      return res.json([]);
    }

    // Extract embed codes (skip header if it looks like one)
    let startIndex = 0;
    const firstRow = rows[0][0] || '';
    if (firstRow.toLowerCase().includes('embed') || firstRow.toLowerCase().includes('codigo') || firstRow.includes('<blockquote')) {
      // If it's a header, skip it, UNLESS it's already an embed code
      if (!firstRow.includes('<blockquote')) {
        startIndex = 1;
      }
    }

    const embeds = rows.slice(startIndex)
      .filter(row => row[0] && row[0].trim().length > 0)
      .map((row, index) => ({
        id: index + 1,
        html: row[0]
      }))
      .reverse() // Newest first
      .slice(0, 3); // Limit to 3

    res.json(embeds);
  } catch (error: any) {
    console.error('Error fetching Instagram feed from server:', error);
    res.status(500).json({ error: `Erro inesperado ao buscar feed: ${error.message}` });
  }
});

app.post('/api/student/upload-photo', async (req, res) => {
  try {
    const { username, photoBase64 } = req.body;
    
    if (!username || !photoBase64) {
      return res.status(400).json({ error: 'Username e photoBase64 são obrigatórios' });
    }

    if (photoBase64.length > 50000) {
      return res.status(400).json({ error: 'A imagem é muito grande mesmo após compressão.' });
    }

    const sheetId = process.env.GOOGLE_SHEET_ID_USERS;
    if (!sheetId) throw new Error('Users Sheet ID not configured');

    const photoUrl = photoBase64;
    
    // We expect "estudantes" sheet. Need to find the user row.
    // Let's assume columns: A:Name, B:User, C:Pass, D:Role, E:Authorized, F:PhotoURL
    const rows = await googleSheetsService.getRows(sheetId, 'estudantes!A:F');
    const rowIndex = rows?.findIndex(row => row[1] === username);
    
    if (rowIndex !== undefined && rowIndex !== -1) {
      const actualRowIndex = rowIndex + 1; // getRows starts at 1
      const currentRow = rows![rowIndex];
      while (currentRow.length < 6) currentRow.push('');
      currentRow[5] = photoUrl;
      
      await googleSheetsService.updateRowInternal(sheetId, `estudantes!A${actualRowIndex}:F${actualRowIndex}`, currentRow);
      console.log(`Updated photo URL for ${username} in sheet`);
    } else {
      console.warn(`User ${username} not found in estudantes sheet`);
    }

    res.json({ success: true, photoUrl });

  } catch (error: any) {
    console.error('Photo upload error:', error);
    res.status(500).json({ error: 'Erro ao fazer upload da imagem' });
  }
});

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
    if (role === 'secretaria') tabName = 'secretaria';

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
      // Check authorization for teachers, management and secretaria
      if (role === 'docente' || role === 'gestao' || role === 'secretaria') {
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
          photoUrl: user[5], // Column F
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
    if (role === 'secretaria') tabName = 'secretaria';
    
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

// Secretariat Endpoints
app.get('/api/secretaria/users/:role', async (req, res) => {
  const { role } = req.params;
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_USERS;
    if (!sheetId) throw new Error('GOOGLE_SHEET_ID_USERS is not defined');

    let tabName = 'estudantes';
    if (role === 'docente') tabName = 'professores';
    if (role === 'gestao') tabName = 'gestao';
    if (role === 'secretaria') tabName = 'secretaria';

    const rows = await googleSheetsService.getRows(sheetId, `${tabName}!A2:F`);
    if (!rows) {
      return res.json([]);
    }

    const users = rows.map((row, index) => ({
      name: row[0] || '',
      username: row[1] || '',
      role: row[3] || role,
      authorized: row[4] || 'NÃO',
      photoUrl: row[5] || '',
      rowIndex: index + 2, // starting at row 2
    }));

    res.json(users);
  } catch (error: any) {
    console.error('Error fetching secretariat users:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/secretaria/authorize', async (req, res) => {
  const { role, username, authorized } = req.body;
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_USERS;
    if (!sheetId) throw new Error('GOOGLE_SHEET_ID_USERS is not defined');

    let tabName = 'estudantes';
    if (role === 'docente') tabName = 'professores';
    if (role === 'gestao') tabName = 'gestao';
    if (role === 'secretaria') tabName = 'secretaria';

    const rows = await googleSheetsService.getRows(sheetId, `${tabName}!A:F`);
    if (!rows) throw new Error('Nenhum usuário encontrado');

    const rowIndex = rows.findIndex(row => row[1] === username);
    if (rowIndex === -1) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }

    const actualRowIndex = rowIndex + 1; // 1-indexed for sheets
    const currentRow = rows[rowIndex];
    
    while (currentRow.length < 6) {
      currentRow.push('');
    }
    currentRow[4] = authorized ? 'SIM' : 'NÃO';

    console.log(`Updating authorization for ${username} on ${tabName}!A${actualRowIndex}:F${actualRowIndex}`);
    await googleSheetsService.updateRowInternal(sheetId, `${tabName}!A${actualRowIndex}:F${actualRowIndex}`, currentRow);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error authorizing user:', error);
    res.status(500).json({ error: error.message });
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
    // Lemos apenas a Coluna B (Nome)
    const rows = await googleSheetsService.getAllValues(sheetId, `${className}!B4:B`);
    const students = rows
      .filter(r => {
        const name = (r[0] || '').toString().trim();
        return name && name.toUpperCase() !== 'NOME DOS ESTUDANTES';
      })
      .map(r => r[0]);
    
    res.json(students);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/management/attendance/load/:className/:date', async (req, res) => {
  const { className, date } = req.params;
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_ATTENDANCE || process.env.GOOGLE_SHEET_ID_STUDENTS;
    if (!sheetId) throw new Error('Attendance Sheet ID not configured');

    const dt = new Date(date + 'T12:00:00');
    const formattedDate = `${dt.getDate()}/${dt.getMonth() + 1}`;

    const row2 = await googleSheetsService.getRowValues(sheetId, `${className}!2:2`);
    
    // Robust search: normalize both values for comparison (remove leading zeros)
    const normalizeDate = (d: any) => {
      if (!d) return '';
      return d.toString().trim().split('/').map((p: string) => parseInt(p, 10).toString()).join('/');
    };

    const searchDate = normalizeDate(formattedDate);
    const colIndex = row2.findIndex(val => normalizeDate(val) === searchDate);

    if (colIndex === -1) {
      return res.json({ found: false });
    }

    const colLetter = columnToLetter(colIndex + 1);
    const rows = await googleSheetsService.getAllValues(sheetId, `${className}!${colLetter}4:${colLetter}`);
    const attendance = rows.map(r => r[0] || '');

    res.json({ found: true, attendance });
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
      // 1. Identify column using row 2 (check for existing date)
      const row2 = await service.getRowValues(sheetId, `${className}!2:2`);
      
      // 2. Format date (D/M format to match user's sheet)
      const dt = new Date(date + 'T12:00:00'); // Use noon to avoid timezone issues
      const formattedDate = `${dt.getDate()}/${dt.getMonth() + 1}`;
      const daysPt = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];
      const daySem = daysPt[dt.getDay()];

      // Robust search: normalize both values for comparison (remove leading zeros)
      const normalizeDate = (d: any) => {
        if (!d) return '';
        return d.toString().trim().split('/').map((p: string) => parseInt(p, 10).toString()).join('/');
      };

      const searchDate = normalizeDate(formattedDate);
      const existingColIndex = row2.findIndex(val => normalizeDate(val) === searchDate);
      
      let targetCol: number;
      
      if (existingColIndex !== -1) {
        // If date exists, only allow update if explicitly requested
        if (!req.body.allowUpdate) {
          throw new Error(`Já existe uma frequência registrada para a data ${formattedDate} nesta turma. Verifique a data ou confirme a edição.`);
        }
        targetCol = existingColIndex + 1;
      } else {
        targetCol = row2.length + 1;
        if (targetCol < 3) targetCol = 3;
      }

      const colLetter = columnToLetter(targetCol);

      // 1.5 Ensure sheet has enough rows and columns
      // Row 4 is where students start, so we need 4 + statusArray.length - 1
      const requiredRows = 4 + statusArray.length - 1;
      await service.ensureDimensions(sheetId, className, requiredRows, targetCol);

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

    // Row 2 has dates, Row 3 has day names (SEG, TER, etc.)
    const headerDates = data[1].slice(2); 
    const headerDays = data[2] ? data[2].slice(2) : [];
    const studentsData = data.slice(3); // From Row 4

    let totalClassFreq = 0;
    const individuals = [];
    
    // Filter out header rows
    const validStudents = studentsData.filter(r => {
      const name = (r[1] || '').toString().trim();
      return name && name.toUpperCase() !== 'NOME DOS ESTUDANTES';
    });

    if (validStudents.length === 0) {
      return res.json({
        totalClasses: headerDates.length,
        classFrequency: "0%",
        individuals: []
      });
    }

    const dayMap: Record<string, string> = {
      'SEG': 'Segunda',
      'TER': 'Terça',
      'QUA': 'Quarta',
      'QUI': 'Quinta',
      'SEX': 'Sexta',
      'SÁB': 'Sábado',
      'DOM': 'Domingo'
    };

    const classDayStats: Record<string, { p: number, total: number }> = {};

    for (const row of validStudents) {
      const name = row[1];
      // Attendance starts from Column C (index 2)
      const history = row.slice(2); 
      
      let p = 0, f = 0, j = 0, started = false;
      const realHistory: string[] = [];
      const dayOfWeekAbsences: Record<string, number> = {};

      history.forEach((status, idx) => {
        if (!started && ["P", "F", "J"].includes(status)) started = true;
        if (started) {
          realHistory.push(status);
          
          const dayShort = headerDays[idx] || "-";
          const dayFull = dayMap[dayShort] || dayShort;

          // Class heatmap stats
          if (!classDayStats[dayFull]) classDayStats[dayFull] = { p: 0, total: 0 };
          classDayStats[dayFull].total++;
          if (status === "P") classDayStats[dayFull].p++;

          if (status === "P") p++;
          else if (status === "F") {
            f++;
            dayOfWeekAbsences[dayFull] = (dayOfWeekAbsences[dayFull] || 0) + 1;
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
      
      const criticalDay = Object.keys(dayOfWeekAbsences).length > 0 
        ? Object.keys(dayOfWeekAbsences).reduce((a, b) => dayOfWeekAbsences[a] >= dayOfWeekAbsences[b] ? a : b)
        : "-";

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

    // Calculate Heatmap (Always Monday to Friday)
    const order = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'];
    const heatmap = order.map(day => {
      const stats = classDayStats[day];
      return {
        day,
        freq: stats ? Math.round((stats.p / stats.total) * 100) : 0
      };
    });

    // Calculate Trend (Last 3 sessions vs Previous 3 sessions)
    let trend = 0;
    if (headerDates.length >= 6) {
      const last3 = validStudents.reduce((acc, row) => {
        const hist = row.slice(-3);
        const p = hist.filter(s => s === 'P').length;
        return acc + (p / 3);
      }, 0) / validStudents.length;

      const prev3 = validStudents.reduce((acc, row) => {
        const hist = row.slice(-6, -3);
        const p = hist.filter(s => s === 'P').length;
        return acc + (p / 3);
      }, 0) / validStudents.length;

      trend = Math.round((last3 - prev3) * 100);
    }

    res.json({
      totalClasses: headerDates.length,
      classFrequency: `${Math.round(totalClassFreq / validStudents.length)}%`,
      trend,
      heatmap,
      individuals
    });
  } catch (error: any) {
    console.error('Stats error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/student/attendance/:studentName', async (req, res) => {
  const { studentName } = req.params;
  const className = req.query.class as string;
  
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_ATTENDANCE || process.env.GOOGLE_SHEET_ID_STUDENTS;
    if (!sheetId) throw new Error('Attendance Sheet ID not configured');

    if (!className) throw new Error('Class name is required');

    const data = await googleSheetsService.getAllValues(sheetId, `${className}!A1:ZZ`);
    if (data.length < 4) return res.json(null);

    const headerDates = data[1].slice(2); // Row 2, from Col C
    const studentsData = data.slice(3); // From Row 4

    const studentRow = studentsData.find(r => (r[1] || '').toString().trim() === studentName);
    if (!studentRow) return res.json(null);

    const history = studentRow.slice(2);
    let p = 0, f = 0, j = 0, started = false;
    const realHistory: { date: string, status: string }[] = [];

    history.forEach((status, idx) => {
      if (!started && ["P", "F", "J"].includes(status)) started = true;
      if (started) {
        const date = headerDates[idx] || "-";
        realHistory.push({ date, status });
        if (status === "P") p++;
        else if (status === "F") f++;
        else if (status === "J") j++;
      }
    });

    const total = realHistory.length;
    const rate = total > 0 ? ((p / total) * 100).toFixed(1) : "0";

    res.json({
      summary: {
        present: p,
        absent: f,
        justified: j,
        total,
        rate: `${rate}%`
      },
      history: realHistory.reverse() // Show most recent first
    });
  } catch (error: any) {
    console.error('Student stats error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Management Occurrences
let occurrencesCache: { data: any, timestamp: number } | null = null;
const OCCURRENCES_CACHE_DURATION = 30 * 1000; // 30 seconds

app.get('/api/management/occurrences', async (req, res) => {
  try {
    if (occurrencesCache && (Date.now() - occurrencesCache.timestamp < OCCURRENCES_CACHE_DURATION)) {
      return res.json(occurrencesCache.data);
    }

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

    occurrencesCache = { data: occurrences, timestamp: Date.now() };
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
    occurrencesCache = null; // Clear cache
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
        const creator = currentRow[8];
        if (creator && user && creator !== user) {
          throw new Error('Apenas o criador original pode alterar os dados principais.');
        }
        const { occurrence } = req.body;
        currentRow[1] = occurrence.student;
        currentRow[2] = occurrence.class;
        currentRow[3] = occurrence.type;
        currentRow[4] = occurrence.date;
        currentRow[5] = occurrence.description;
        currentRow[6] = occurrence.severity;
      } else if (action === 'addendum') {
        const { addendum } = req.body;
        const dateStr = new Date().toLocaleDateString('pt-BR');
        const addendumText = `\n\n[Adendo por ${user || 'Desconhecido'} em ${dateStr}]: ${addendum}`;
        currentRow[5] = (currentRow[5] || '') + addendumText;
      }

      await service.updateRowInternal(sheetId, `Occurrences!A${actualRowIndex}:K${actualRowIndex}`, currentRow);
    });

    occurrencesCache = null; // Clear cache
    res.json({ success: true });
  } catch (error: any) {
    console.error('Update occurrence error:', error);
    res.status(error.message === 'Ocorrência não encontrada' ? 404 : 500).json({ error: error.message || 'Erro ao atualizar ocorrência' });
  }
});

// Students List
let studentsCache: { data: any, timestamp: number } | null = null;
const STUDENTS_CACHE_DURATION = 60 * 1000; // 1 minute

app.get('/api/management/students', async (req, res) => {
  const { className } = req.query;
  try {
    // Return cache if no class filter and cache is valid
    if (!className && studentsCache && (Date.now() - studentsCache.timestamp < STUDENTS_CACHE_DURATION)) {
      return res.json(studentsCache.data);
    }

    const sheetId = process.env.GOOGLE_SHEET_ID_STUDENTS;
    if (!sheetId) throw new Error('Students Sheet ID not configured');

    const sheets = await googleSheetsService.getSheets(sheetId);
    
    // Determine which tabs to read
    let tabsToRead: string[] = [];
    if (className) {
      const tabName = (className as string).trim();
      if (sheets.includes(tabName)) {
        tabsToRead = [tabName];
      }
    } else {
      // If no class specified, read all tabs except 'dados' and 'Students' (if they are internal/template)
      tabsToRead = sheets.filter(s => s !== 'dados' && s !== 'Students' && s !== 'Grades' && s !== 'Occurrences');
      
      // If after filtering we have nothing, and 'Students' exists, maybe 'Students' IS the main list
      if (tabsToRead.length === 0 && sheets.includes('Students')) {
        tabsToRead = ['Students'];
      }
    }
    
    if (tabsToRead.length === 0) {
      return res.json([]);
    }

    const allStudents: any[] = [];

    // Use batchGet to fetch all student data in one call
    const ranges = tabsToRead.map(tab => `${tab}!A2:C`);
    const valueRanges = await googleSheetsService.batchGet(sheetId, ranges);

    for (let i = 0; i < tabsToRead.length; i++) {
      const tabName = tabsToRead[i];
      const rows = valueRanges[i]?.values;
      if (!rows || rows.length === 0) continue;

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
      
      allStudents.push(...students);
    }

    // Cache if no filter
    if (!className) {
      studentsCache = { data: allStudents, timestamp: Date.now() };
    }

    res.json(allStudents);
  } catch (error) {
    console.error('Fetch students error:', error);
    res.status(500).json({ error: 'Erro ao buscar alunos' });
  }
});

// Classes List
let classesCache: { data: string[], timestamp: number } | null = null;
let gradeClassesCache: { data: string[], timestamp: number } | null = null;
const CLASSES_CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

async function getStudentClasses(): Promise<string[]> {
  if (classesCache && (Date.now() - classesCache.timestamp < CLASSES_CACHE_DURATION)) {
    return classesCache.data;
  }

  const sheetId = process.env.GOOGLE_SHEET_ID_STUDENTS;
  if (!sheetId) throw new Error('Students Sheet ID not configured');

  const sheets = await googleSheetsService.getSheets(sheetId);
  const classes = sheets.filter((sheet): sheet is string => !!sheet && sheet !== 'Students' && sheet !== 'dados');

  classesCache = { data: classes, timestamp: Date.now() };
  return classes;
}

async function getGradeClasses(): Promise<string[]> {
  if (gradeClassesCache && (Date.now() - gradeClassesCache.timestamp < CLASSES_CACHE_DURATION)) {
    return gradeClassesCache.data;
  }

  const sheetId = process.env.GOOGLE_SHEET_ID_GRADES;
  if (!sheetId) throw new Error('Grades Sheet ID not configured');

  const sheets = await googleSheetsService.getSheets(sheetId);
  const classTabs = sheets.filter(
    (s): s is string => !!s && s !== 'dados' && s !== 'Grades' && s !== 'Students' && s !== 'Occurrences'
  );

  gradeClassesCache = { data: classTabs, timestamp: Date.now() };
  return classTabs;
}

app.get('/api/management/classes', async (req, res) => {
  try {
    const rawSource = req.query.source;
    if (rawSource !== undefined && rawSource !== 'students' && rawSource !== 'grades') {
      return res.status(400).json({ error: 'Parâmetro source inválido. Utilize "students" ou "grades".' });
    }

    const data = rawSource === 'grades'
      ? await getGradeClasses()
      : await getStudentClasses();

    res.json(data);
  } catch (error) {
    console.error('Fetch classes error:', error);
    res.status(500).json({ error: 'Erro ao buscar turmas' });
  }
});

app.get('/api/management/grades/classes', async (req, res) => {
  try {
    const classTabs = await getGradeClasses();
    res.json(classTabs);
  } catch (error) {
    console.error('Fetch grade classes error:', error);
    res.status(500).json({ error: 'Erro ao buscar turmas da planilha de notas' });
  }
});

// Grades
// Simple in-memory cache for performance data
let performanceCache: { data: any, timestamp: number } | null = null;
const CACHE_DURATION = 60 * 1000; // 1 minute

app.get('/api/management/performance', async (req, res) => {
  try {
    const { grade: filterGrade, class: filterClass } = req.query;
    
    // Check cache if no filters are applied
    if (!filterGrade && !filterClass && performanceCache && (Date.now() - performanceCache.timestamp < CACHE_DURATION)) {
      return res.json(performanceCache.data);
    }

    const sheetId = process.env.GOOGLE_SHEET_ID_GRADES;
    if (!sheetId) throw new Error('Grades Sheet ID not configured');

    let classTabs = await getGradeClasses();

    // Filter by class (exact match) or grade (starts with)
    if (filterClass) {
      classTabs = classTabs.filter(tab => tab === filterClass.toString());
    } else if (filterGrade) {
      classTabs = classTabs.filter(tab => tab.startsWith(filterGrade.toString()));
    }

    const bimesterSums = [0, 0, 0, 0];
    const bimesterCounts = [0, 0, 0, 0];

    // Use batchGet to fetch all class data in one call
    const ranges = classTabs.map(tab => `'${tab.replace(/'/g, "''")}'!A2:F`);
    const valueRanges = await googleSheetsService.batchGet(sheetId, ranges);

    for (const valueRange of valueRanges) {
      const rows = valueRange.values;
      if (!rows || rows.length === 0) continue;

      let currentStudent = '';
      for (const row of rows) {
        // If Column A has a value, it's a new student
        if (row[0] && row[0].trim()) {
          currentStudent = row[0].trim();
        }

        // Columns C, D, E, F are B1, B2, B3, B4 (indices 2, 3, 4, 5)
        for (let i = 0; i < 4; i++) {
          const gradeStr = row[i + 2];
          if (gradeStr && !isNaN(parseFloat(gradeStr.replace(',', '.')))) {
            const grade = parseFloat(gradeStr.replace(',', '.'));
            bimesterSums[i] += grade;
            bimesterCounts[i]++;
          }
        }
      }
    }

    const performanceData = [
      { name: '1º BIM', desempenho: bimesterCounts[0] > 0 ? parseFloat((bimesterSums[0] / bimesterCounts[0]).toFixed(1)) : 0 },
      { name: '2º BIM', desempenho: bimesterCounts[1] > 0 ? parseFloat((bimesterSums[1] / bimesterCounts[1]).toFixed(1)) : 0 },
      { name: '3º BIM', desempenho: bimesterCounts[2] > 0 ? parseFloat((bimesterSums[2] / bimesterCounts[2]).toFixed(1)) : 0 },
      { name: '4º BIM', desempenho: bimesterCounts[3] > 0 ? parseFloat((bimesterSums[3] / bimesterCounts[3]).toFixed(1)) : 0 },
    ];

    // Cache the result if no filters were applied
    if (!filterGrade && !filterClass) {
      performanceCache = { data: performanceData, timestamp: Date.now() };
    }

    res.json(performanceData);
  } catch (error) {
    console.error('Fetch performance error:', error);
    res.status(500).json({ error: 'Erro ao buscar dados de desempenho' });
  }
});

app.get('/api/student/grades/:username', async (req, res) => {
  const { username } = req.params;
  const rawClassName = typeof req.query.className === 'string' ? req.query.className.trim() : '';
  console.log(`[GRADES] Fetching grades for: "${username}"${rawClassName ? ` (class: "${rawClassName}")` : ''}`);
  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_GRADES;
    if (!sheetId) throw new Error('Grades Sheet ID not configured');

    const sheets = await googleSheetsService.getSheets(sheetId);
    const allClassTabs = sheets.filter(s => s !== 'dados' && s !== 'Grades' && s !== 'Students' && s !== 'Occurrences');

    const normalize = (s: string) => (s || '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const targetUser = normalize(username);

    // If className is provided and matches a tab, prioritize searching that tab first
    let orderedTabs = allClassTabs;
    if (rawClassName) {
      const normClass = normalize(rawClassName);
      const exactOrNormMatch = allClassTabs.find(t => t === rawClassName || normalize(t) === normClass);
      if (exactOrNormMatch) {
        orderedTabs = [exactOrNormMatch, ...allClassTabs.filter(t => t !== exactOrNormMatch)];
      }
    }

    let userGrades: any[] = [];

    // Fetch prioritized tab first if specified, otherwise batchGet all tabs
    const searchTabs = async (tabsToFetch: string[]) => {
      if (tabsToFetch.length === 0) return null;
      // Columns: A=Student, B=Subject, C=B1, D=B2, E=B3, F=B4, G=Final Exam
      const ranges = tabsToFetch.map(tab => `'${tab.replace(/'/g, "''")}'!A2:H`);
      const valueRanges = await googleSheetsService.batchGet(sheetId, ranges);

      for (const valueRange of valueRanges) {
        const rows = valueRange.values;
        if (!rows || rows.length === 0) continue;

        let foundStudentInTab = false;
        const studentGrades: any[] = [];

        for (const row of rows) {
          const colA = (row[0] || '').toString().trim();
          const colB = (row[1] || '').toString().trim();

          const normalizedColA = normalize(colA);
          // Fuzzy match: names in sheet might be truncated (e.g., "ALEXIA PATRICIA CAMILO DOS SA")
          const isMatch = colA && (
            normalizedColA === targetUser ||
            (normalizedColA.length > 5 && (targetUser.includes(normalizedColA) || normalizedColA.includes(targetUser)))
          );

          if (colA) {
            if (foundStudentInTab && !isMatch) {
              // Found a DIFFERENT student name in Column A, stop here
              break;
            }
            if (isMatch) {
              console.log(`[GRADES] Match found for "${username}" in row: "${colA}"`);
              foundStudentInTab = true;
            }
          }

          if (foundStudentInTab) {
            const subject = colB;
            const b1Raw = row[2];
            const b2Raw = row[3];
            const b3Raw = row[4];
            const b4Raw = row[5];
            const finalRaw = row[6];

            if (subject && subject.toUpperCase() !== 'DISCIPLINAS' && subject.toUpperCase() !== 'DISCIPLINA') {
              const parseStudentGrade = (raw: any) => {
                if (raw === undefined || raw === null) return NaN;
                const str = raw.toString().trim();
                if (str === '' || str === '-' || str.toUpperCase() === 'S/N' || str.toUpperCase() === 'SN') {
                  return NaN;
                }
                const parsed = parseFloat(str.replace(',', '.'));
                return !isNaN(parsed) && parsed >= 0 ? parsed : NaN;
              };

              const b1 = parseStudentGrade(b1Raw);
              const b2 = parseStudentGrade(b2Raw);
              const b3 = parseStudentGrade(b3Raw);
              const b4 = parseStudentGrade(b4Raw);
              const finalExamNum = parseStudentGrade(finalRaw);

              const gradeValues = [b1, b2, b3, b4].filter(g => !isNaN(g));
              const allGraded = [b1, b2, b3, b4].every(g => !isNaN(g));
              const gradesSum = gradeValues.reduce((a, b) => a + b, 0);
              const annualAvgNum = allGraded
                ? parseFloat((gradesSum / 4).toFixed(1))
                : NaN;
              const average = allGraded
                ? annualAvgNum.toFixed(1)
                : (gradeValues.length > 0 ? (gradesSum / gradeValues.length).toFixed(1) : '');

              let finalAverage = '';
              let status = 'CURSANDO';

              if (allGraded) {
                if (annualAvgNum >= 6.0) {
                  finalAverage = average;
                  status = 'APROVADO';
                } else if (!isNaN(finalExamNum)) {
                  const weightedFinal = parseFloat((annualAvgNum * 0.6 + finalExamNum * 0.4).toFixed(1));
                  finalAverage = weightedFinal.toFixed(1);
                  status = weightedFinal >= 5.0 ? 'APROVADO' : 'REPROVADO';
                } else {
                  finalAverage = '';
                  status = 'AVAL. FINAL';
                }
              }

              const formatRawCell = (raw: any) => {
                if (raw === undefined || raw === null) return '-';
                const s = raw.toString().trim();
                if (s === '' || s === '-' || s.toUpperCase() === 'S/N' || s.toUpperCase() === 'SN') return '-';
                return s;
              };

              const finalExamStr = (() => {
                if (finalRaw === undefined || finalRaw === null) return '';
                const s = finalRaw.toString().trim();
                if (s === '' || s === '-' || s.toUpperCase() === 'S/N' || s.toUpperCase() === 'SN') return '';
                return s;
              })();

              studentGrades.push({
                subject,
                b1: formatRawCell(b1Raw),
                b2: formatRawCell(b2Raw),
                b3: formatRawCell(b3Raw),
                b4: formatRawCell(b4Raw),
                sum: gradeValues.length > 0 ? gradesSum.toFixed(1) : '',
                validBimesters: gradeValues.length,
                average,
                finalExam: finalExamStr,
                finalAverage,
                status
              });
            }
          }
        }

        if (foundStudentInTab && studentGrades.length > 0) {
          return studentGrades;
        }
      }
      return null;
    };

    if (rawClassName && orderedTabs.length > 0 && (orderedTabs[0] === rawClassName || normalize(orderedTabs[0]) === normalize(rawClassName))) {
      const firstResult = await searchTabs([orderedTabs[0]]);
      if (firstResult) {
        userGrades = firstResult;
      } else {
        const fallbackResult = await searchTabs(orderedTabs.slice(1));
        if (fallbackResult) userGrades = fallbackResult;
      }
    } else {
      const result = await searchTabs(orderedTabs);
      if (result) userGrades = result;
    }

    res.json(userGrades);
  } catch (error) {
    console.error('Fetch grades error:', error);
    res.status(500).json({ error: 'Erro ao buscar notas' });
  }
});

app.get('/api/management/class/grades/:className', async (req, res) => {
  const rawClassName = typeof req.params.className === 'string' ? req.params.className.trim() : '';
  if (!rawClassName || rawClassName.length > 60) {
    return res.status(400).json({ error: 'Nome da turma inválido' });
  }

  try {
    const sheetId = process.env.GOOGLE_SHEET_ID_GRADES;
    if (!sheetId) throw new Error('Grades Sheet ID not configured');

    const validTabs = await getGradeClasses();
    const matchedTab = validTabs.find(tab => tab === rawClassName);
    if (!matchedTab) {
      return res.status(404).json({ error: 'Turma não encontrada na planilha de notas' });
    }

    const escapedTab = matchedTab.replace(/'/g, "''");
    const rows = await googleSheetsService.getAllValues(sheetId, `'${escapedTab}'!A2:G`);
    if (!rows || rows.length === 0) return res.json([]);

    const students: any[] = [];
    let currentStudent: any = null;

    for (const row of rows) {
      const studentName = (row[0] || '').toString().trim();
      const subject = (row[1] || '').toString().trim();
      
      if (subject === 'DISCIPLINAS' || subject === 'DISCIPLINA' || (!studentName && !subject)) continue;

      if (studentName) {
        currentStudent = {
          name: studentName,
          grades: []
        };
        students.push(currentStudent);
      }

      if (currentStudent && subject) {
        const parseRawValue = (val: any) => {
          if (val === undefined || val === null) return null;
          const str = val.toString().trim();
          if (str === '' || str === '-' || str.toUpperCase() === 'S/N' || str.toUpperCase() === 'SN') {
            return null;
          }
          return str;
        };

        const b1Raw = parseRawValue(row[2]);
        const b2Raw = parseRawValue(row[3]);
        const b3Raw = parseRawValue(row[4]);
        const b4Raw = parseRawValue(row[5]);
        const finalRaw = parseRawValue(row[6]);
        
        const parseGrade = (val: any) => {
          if (val === null) return NaN;
          const parsed = parseFloat(val.toString().replace(',', '.'));
          return !isNaN(parsed) && parsed >= 0 ? parsed : NaN;
        };

        const gradesArr = [b1Raw, b2Raw, b3Raw, b4Raw].map(parseGrade);
        const validGrades = gradesArr.filter(g => !isNaN(g));
        const gradesSum = validGrades.reduce((a, b) => a + b, 0);
        const averageValue = validGrades.length > 0 ? (gradesSum / validGrades.length) : -1;
        const annualAverageValue = validGrades.length > 0 ? (gradesSum / 4) : -1;
        const annualRounded = annualAverageValue >= 0 ? parseFloat(annualAverageValue.toFixed(1)) : -1;
        const finalExamVal = parseGrade(finalRaw);
        const finalAverageValue =
          validGrades.length === 4 && annualRounded < 6 && !isNaN(finalExamVal)
            ? parseFloat((annualRounded * 0.6 + finalExamVal * 0.4).toFixed(1))
            : null;
        
        currentStudent.grades.push({
          subject,
          b1: b1Raw === null ? '-' : b1Raw,
          b2: b2Raw === null ? '-' : b2Raw,
          b3: b3Raw === null ? '-' : b3Raw,
          b4: b4Raw === null ? '-' : b4Raw,
          finalExam: finalRaw === null ? '-' : finalRaw,
          average: validGrades.length > 0 ? parseFloat(averageValue.toFixed(1)) : -1,
          annualAverage: annualRounded,
          finalAverage: finalAverageValue,
          validBimesters: validGrades.length,
          gradesSum: parseFloat(gradesSum.toFixed(2)),
          isPartial: validGrades.length > 0 && validGrades.length < 4
        });
      }
    }

    res.json(students);
  } catch (error: any) {
    console.error('Fetch class grades error:', error);
    res.status(500).json({ error: 'Erro ao buscar notas da turma' });
  }
});

// Substitution AI Assistant Endpoints
app.post("/api/gemini/suggest", async (req, res) => {
  try {
    const { absentTeacher, subject, classGroup, period, availableCandidates, date, reason } = req.body;
    const apiKey = process.env.MY_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(200).json({
        success: false,
        fallback: true,
        message: "Chave de API Gemini não configurada no servidor. Usando heurística interna do sistema.",
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Você é um Coordenador Pedagógico e especialista em gestão de horários e substituição de professores em escolas de Educação Básica (Brasil).
Analise os dados abaixo e forneça uma recomendação pedagógica estruturada para a substituição:

Dados da Falta:
- Professor Ausente: ${absentTeacher?.name || "Não informado"}
- Disciplina: ${subject}
- Turma: ${classGroup}
- Horário/Aula: ${period}
- Data: ${date}
- Motivo: ${reason || "Ausência justificada"}

Candidatos Disponíveis (com janela livre no horário):
${JSON.stringify(availableCandidates, null, 2)}

Por favor, responda com uma análise concisa em formato JSON com a seguinte estrutura:
{
  "recommendedTeacherId": "id do professor mais adequado",
  "recommendedTeacherName": "nome do professor recomendado",
  "pedagogicalReasoning": "Justificativa pedagógica em 2-3 frases (ex: continuidade do conteúdo, afinidade curricular ou equilíbrio de carga)",
  "suggestedActivity": "Sugestão prática de atividade de 50 minutos para a turma caso o professor ausente não tenha deixado planejamento pronto",
  "whatsappMessage": "Mensagem educada e pronta para enviar ao professor substituto pelo WhatsApp com data, aula, turma e orientações"
}
Retorne apenas o objeto JSON válido, sem blocos markdown adicionais.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text || "{}";
    try {
      const parsed = JSON.parse(text);
      return res.json({ success: true, data: parsed });
    } catch {
      return res.json({
        success: true,
        data: {
          pedagogicalReasoning: text,
        },
      });
    }
  } catch (error: any) {
    console.error("Erro na API Gemini:", error);
    return res.status(200).json({
      success: true,
      fallback: true,
      data: {
        pedagogicalReasoning: "Utilizando recomendação padrão por disponibilidade de horário.",
        suggestedActivity: "Revisão dos conteúdos abordados recentemente na disciplina e resolução de exercícios em grupo.",
        whatsappMessage: `Olá! Precisamos da sua colaboração para uma substituição de aula. Poderia nos apoiar?`
      }
    });
  }
});

app.post("/api/gemini/emergency-plan", async (req, res) => {
  try {
    const { subject, classGroup, topic, durationMinutes } = req.body;
    const apiKey = process.env.MY_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(200).json({
        success: false,
        fallback: true,
        message: "Chave Gemini não disponível. Exibindo plano base de emergência.",
        data: {
          title: `Plano Prático de Emergência - ${subject || "Geral"}`,
          objective: "Garantir o engajamento produtivo e pedagógico dos alunos durante a aula vaga.",
          materials: ["Lousa", "Caderno dos alunos"],
          steps: [
            "Introdução e acolhimento da turma (5 min)",
            "Leitura orientada ou revisão de capítulo recente (20 min)",
            "Exercícios práticos individuais ou em duplas (20 min)",
            "Encerramento e recolhimento das atividades (5 min)"
          ]
        }
      });
    }

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Como Coordenador Pedagógico, elabore um plano de aula de emergência pronto para aplicação de 50 minutos na disciplina ${subject || "Geral"} para a turma ${classGroup || "Ensino Fundamental/Médio"}.
Tópico/Tema principal (se houver): ${topic || "Revisão geral de fixação de conteúdos"}.

Responda estritamente em JSON com esta estrutura:
{
  "title": "Título do plano",
  "objective": "Objetivo pedagógico claro",
  "materials": ["item 1", "item 2"],
  "steps": ["Etapa 1 (10 min)", "Etapa 2 (25 min)", "Etapa 3 (15 min)"]
}`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const text = response.text || "{}";
    try {
      const parsed = JSON.parse(text);
      return res.json({ success: true, data: parsed });
    } catch {
      return res.json({
        success: true,
        data: {
          title: `Atividade Orientada - ${subject || "Geral"}`,
          objective: "Manter o ritmo de estudos através de exercícios dinâmicos.",
          materials: ["Cadernos", "Livro didático"],
          steps: ["Introdução ao tema", "Resolução de exercícios", "Debate e revisão final"]
        }
      });
    }
  } catch (error: any) {
    console.error("Erro na API Gemini Emergency Plan:", error);
    return res.status(200).json({
      success: true,
      fallback: true,
      data: {
        title: "Atividade de Emergência Padrão",
        objective: "Manter os estudantes focados com atividades práticas de revisão.",
        materials: ["Quadro e cadernos"],
        steps: ["Apresentação das orientações", "Exercícios em duplas", "Discussão dos resultados"]
      }
    });
  }
});

function getSheetsClient() {
  try {
    const auth = googleSheetsService.getAuth();
    if (!auth) return null;
    return google.sheets({ version: 'v4', auth });
  } catch (err) {
    console.error("Error getting sheets client:", err);
    return null;
  }
}

async function ensureSheetsExist(sheets: any, spreadsheetId: string, sheetNames: string[]) {
  try {
    const meta = await sheets.spreadsheets.get({ spreadsheetId });
    const existingTitles = new Set(meta.data.sheets.map((s: any) => s.properties.title));
    const requests = [];
    for (const name of sheetNames) {
      if (!existingTitles.has(name)) {
        requests.push({
          addSheet: {
            properties: { title: name },
          },
        });
      }
    }
    if (requests.length > 0) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: { requests },
      });
    }
  } catch (e) {
    console.error("Erro ao verificar/criar abas na planilha:", e);
  }
}

function serializeToRows(items: any[]): any[][] {
  if (!items || !items.length) return [];
  const headers = Array.from(new Set(items.flatMap((item) => (item && typeof item === "object") ? Object.keys(item) : [])));
  if (!headers.length) return [];
  const rows = items.map((item) =>
    headers.map((header) => {
      const val = item ? item[header] : undefined;
      if (val === undefined || val === null) return "";
      return typeof val === "object" ? JSON.stringify(val) : String(val);
    })
  );
  return [headers, ...rows];
}

function deserializeFromRows(rows: any[][]): any[] {
  if (!rows || rows.length <= 1) return [];
  const headers = rows[0];
  return rows.slice(1).map((row) => {
    const obj: any = {};
    headers.forEach((h: string, i: number) => {
      let val = row[i];
      if (val !== undefined && val !== "") {
        if (typeof val === "string" && (val.startsWith("{") || val.startsWith("["))) {
          try { val = JSON.parse(val); } catch {}
        }
        obj[h] = val;
      }
    });
    return obj;
  });
}

app.post("/api/sheets/load", async (req, res) => {
  try {
    const sheets = getSheetsClient();
    const spreadsheetId = process.env.SUBSTITUICOES_SPREADSHEET_ID || process.env.SPREADSHEET_ID || "1TRLqtGadVinxgFJOAjOGWYPBPiU4OQd--ZV6KTitWkU";
    if (!sheets || !spreadsheetId) {
      return res.status(400).json({
        success: false,
        error: "Google Sheets não configurado.",
      });
    }
    await ensureSheetsExist(sheets, spreadsheetId, ["Teachers", "Classes", "Substitutions", "Absences"]);
    const readRange = async (range: string) => {
      try {
        const resp = await sheets.spreadsheets.values.get({
          spreadsheetId,
          range,
        });
        return resp.data.values || [];
      } catch {
        return [];
      }
    };
    const teacherRows = await readRange("Teachers!A:Z");
    const classRows = await readRange("Classes!A:Z");
    const subRows = await readRange("Substitutions!A:Z");
    const absenceRows = await readRange("Absences!A:Z");
    return res.json({
      success: true,
      data: {
        teachers: deserializeFromRows(teacherRows),
        classes: deserializeFromRows(classRows),
        substitutions: deserializeFromRows(subRows),
        absences: deserializeFromRows(absenceRows),
      },
    });
  } catch (error: any) {
    console.error("Error loading from Google Sheets:", error);
    return res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/sheets/sync", async (req, res) => {
  try {
    const sheets = getSheetsClient();
    const spreadsheetId = process.env.SUBSTITUICOES_SPREADSHEET_ID || process.env.SPREADSHEET_ID || "1TRLqtGadVinxgFJOAjOGWYPBPiU4OQd--ZV6KTitWkU";
    if (!sheets || !spreadsheetId) {
      return res.status(400).json({
        success: false,
        error: "Google Sheets não configurado.",
      });
    }
    const { teachers, classes, substitutions, absences } = req.body;
    await ensureSheetsExist(sheets, spreadsheetId, ["Teachers", "Classes", "Substitutions", "Absences"]);
    const updateSheet = async (sheetName: string, items: any[]) => {
      const rows = serializeToRows(items);
      await sheets.spreadsheets.values.clear({
        spreadsheetId,
        range: `${sheetName}!A:Z`,
      });
      if (rows.length > 0) {
        await sheets.spreadsheets.values.update({
          spreadsheetId,
          range: `${sheetName}!A1`,
          valueInputOption: "RAW",
          requestBody: { values: rows },
        });
      }
    };
    await updateSheet("Teachers", teachers);
    await updateSheet("Classes", classes);
    await updateSheet("Substitutions", substitutions);
    await updateSheet("Absences", absences);
    return res.json({
      success: true,
      timestamp: new Date().toISOString(),
    });
  } catch (error: any) {
    console.error("Error syncing to Google Sheets:", error);
    return res.status(500).json({ success: false, error: error.message });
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
