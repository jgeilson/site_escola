import { google } from 'googleapis';

// This service will run on the server side
export class GoogleSheetsService {
  private _auth: any = null;
  private _writeLock: Promise<any> = Promise.resolve();

  /**
   * Simple locking mechanism to ensure write operations are executed sequentially
   * to prevent race conditions when multiple users write to the same sheet simultaneously.
   */
  private async lock<T>(operation: () => Promise<T>): Promise<T> {
    const next = this._writeLock.then(operation);
    this._writeLock = next.catch(() => {}); // Ensure the chain continues even on error
    return next;
  }

  /**
   * Runs a block of code exclusively, ensuring no other write operations
   * or exclusive blocks run at the same time.
   */
  async runExclusive<T>(operation: () => Promise<T>): Promise<T> {
    return this.lock(operation);
  }

  private getAuth() {
    if (this._auth) return this._auth;

    let email = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim().replace(/^["']|["']$/g, '');
    let key = (process.env.GOOGLE_PRIVATE_KEY || '').trim();
    
    // 1. Remove surrounding quotes (common when pasting from some editors)
    key = key.replace(/^["']|["']$/g, '');
    
    // 2. Handle the case where the key is the entire JSON string
    if (key.startsWith('{')) {
      try {
        const json = JSON.parse(key);
        if (json.private_key) key = json.private_key;
        if (json.client_email && !email) email = json.client_email;
      } catch (e) {
        console.error('Failed to parse GOOGLE_PRIVATE_KEY as JSON');
      }
    }

    // 3. Fix escaped newlines (literal \n characters)
    key = key.replace(/\\n/g, '\n');

    // 4. Ensure the key has the correct PEM headers and footers with actual newlines
    // If it's a single line without headers, wrap it
    if (!key.includes('-----BEGIN PRIVATE KEY-----')) {
      key = `-----BEGIN PRIVATE KEY-----\n${key}\n-----END PRIVATE KEY-----`;
    } else {
      // If it has headers but maybe lost newlines between them and the body
      // We ensure there is a newline after the header and before the footer
      key = key.replace('-----BEGIN PRIVATE KEY-----', '-----BEGIN PRIVATE KEY-----\n')
               .replace('-----END PRIVATE KEY-----', '\n-----END PRIVATE KEY-----');
      
      // Remove any double newlines we might have created
      key = key.replace(/\n\n+/g, '\n');
    }

    try {
      if (!email || !key) {
        throw new Error('Credenciais do Google (Email ou Private Key) não configuradas no ambiente Vercel.');
      }

      this._auth = new google.auth.GoogleAuth({
        credentials: {
          client_email: email,
          private_key: key,
        },
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
      });
      
      console.log('Google Auth initialized successfully for:', email);
      return this._auth;
    } catch (err: any) {
      console.error('Failed to initialize Google Auth:', err.message);
      throw err;
    }
  }

  constructor() {}

  private cleanId(id: string | undefined): string {
    if (!id) return '';
    return id.trim().replace(/^["']|["']$/g, '');
  }

  async getSheets(spreadsheetId: string) {
    const cleanSpreadsheetId = this.cleanId(spreadsheetId);
    if (!cleanSpreadsheetId) throw new Error('Spreadsheet ID is missing');

    try {
      const auth = this.getAuth();
      const sheets = google.sheets({ version: 'v4', auth });
      
      const response = await sheets.spreadsheets.get({
        spreadsheetId: cleanSpreadsheetId,
      });
      
      return response.data.sheets?.map(sheet => sheet.properties?.title) || [];
    } catch (error: any) {
      console.error('Error fetching sheets from Google Sheets:', error.message);
      throw error;
    }
  }

  async getRows(spreadsheetId: string, range: string) {
    const cleanSpreadsheetId = this.cleanId(spreadsheetId);
    if (!cleanSpreadsheetId) throw new Error('Spreadsheet ID is missing');

    try {
      const auth = this.getAuth();
      const sheets = google.sheets({ version: 'v4', auth });
      
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: cleanSpreadsheetId,
        range,
      });
      return response.data.values;
    } catch (error: any) {
      console.error('Error fetching from Google Sheets:', error.message);
      if (error.message.includes('unregistered callers')) {
        throw new Error('Erro de Autenticação: O servidor não enviou credenciais válidas para o Google. Verifique as variáveis GOOGLE_SERVICE_ACCOUNT_EMAIL e GOOGLE_PRIVATE_KEY.');
      }
      throw error;
    }
  }

  async appendRow(spreadsheetId: string, range: string, values: any[]) {
    return this.lock(async () => {
      const cleanSpreadsheetId = this.cleanId(spreadsheetId);
      if (!cleanSpreadsheetId) throw new Error('Spreadsheet ID is missing');

      try {
        const auth = this.getAuth();
        const sheets = google.sheets({ version: 'v4', auth });

        await sheets.spreadsheets.values.append({
          spreadsheetId: cleanSpreadsheetId,
          range,
          valueInputOption: 'USER_ENTERED',
          requestBody: {
            values: [values],
          },
        });
      } catch (error: any) {
        console.error('Error appending to Google Sheets:', error.message);
        throw error;
      }
    });
  }

  async updateRow(spreadsheetId: string, range: string, values: any[]) {
    return this.lock(async () => {
      const cleanSpreadsheetId = this.cleanId(spreadsheetId);
      if (!cleanSpreadsheetId) throw new Error('Spreadsheet ID is missing');

      try {
        const auth = this.getAuth();
        const sheets = google.sheets({ version: 'v4', auth });

        await sheets.spreadsheets.values.update({
          spreadsheetId: cleanSpreadsheetId,
          range,
          valueInputOption: 'USER_ENTERED',
          requestBody: {
            values: values,
          },
        });
      } catch (error: any) {
        console.error('Error updating Google Sheets:', error.message);
        throw error;
      }
    });
  }
}

export const googleSheetsService = new GoogleSheetsService();
