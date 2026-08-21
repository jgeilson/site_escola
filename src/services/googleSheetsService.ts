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

  public getAuth() {
    if (this._auth) return this._auth;

    let email = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || process.env.GOOGLE_CLIENT_EMAIL || '').trim().replace(/^["']|["']$/g, '');
    let key = (process.env.GOOGLE_PRIVATE_KEY || process.env.GOOGLE_CREDENTIALS_JSON || '').trim();
    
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
        scopes: ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive'],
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
    return this.getAllValues(spreadsheetId, range);
  }

  async getRowValues(spreadsheetId: string, range: string) {
    const cleanSpreadsheetId = this.cleanId(spreadsheetId);
    if (!cleanSpreadsheetId) throw new Error('Spreadsheet ID is missing');

    try {
      const auth = this.getAuth();
      const sheets = google.sheets({ version: 'v4', auth });
      
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: cleanSpreadsheetId,
        range,
      });
      return response.data.values?.[0] || [];
    } catch (error: any) {
      console.error('Error fetching row from Google Sheets:', error.message);
      throw error;
    }
  }

  async getAllValues(spreadsheetId: string, range: string) {
    const cleanSpreadsheetId = this.cleanId(spreadsheetId);
    if (!cleanSpreadsheetId) throw new Error('Spreadsheet ID is missing');

    try {
      const auth = this.getAuth();
      const sheets = google.sheets({ version: 'v4', auth });
      
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId: cleanSpreadsheetId,
        range,
      });
      return response.data.values || [];
    } catch (error: any) {
      console.error('Error fetching all values from Google Sheets:', error.message);
      throw error;
    }
  }

  async batchGet(spreadsheetId: string, ranges: string[]) {
    const cleanSpreadsheetId = this.cleanId(spreadsheetId);
    if (!cleanSpreadsheetId) throw new Error('Spreadsheet ID is missing');
    if (!ranges || ranges.length === 0) return [];

    try {
      const auth = this.getAuth();
      const sheets = google.sheets({ version: 'v4', auth });
      
      const response = await sheets.spreadsheets.values.batchGet({
        spreadsheetId: cleanSpreadsheetId,
        ranges,
      });
      
      return response.data.valueRanges || [];
    } catch (error: any) {
      console.error('Error batch fetching values from Google Sheets:', error.message);
      throw error;
    }
  }

  async getSheetInfo(spreadsheetId: string, title: string) {
    const cleanSpreadsheetId = this.cleanId(spreadsheetId);
    if (!cleanSpreadsheetId) throw new Error('Spreadsheet ID is missing');

    try {
      const auth = this.getAuth();
      const sheets = google.sheets({ version: 'v4', auth });
      
      const response = await sheets.spreadsheets.get({
        spreadsheetId: cleanSpreadsheetId,
      });
      
      const sheet = response.data.sheets?.find(s => s.properties?.title === title);
      return sheet?.properties;
    } catch (error: any) {
      console.error('Error fetching sheet info:', error.message);
      throw error;
    }
  }

  async createSheet(spreadsheetId: string, title: string) {
    const cleanSpreadsheetId = this.cleanId(spreadsheetId);
    try {
      const auth = this.getAuth();
      const sheets = google.sheets({ version: 'v4', auth });
      
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: cleanSpreadsheetId,
        requestBody: {
          requests: [
            {
              addSheet: {
                properties: {
                  title: title,
                },
              },
            },
          ],
        },
      });
      console.log(`Created sheet: ${title}`);
    } catch (error: any) {
      // If error is because sheet already exists, ignore it
      if (error.message?.includes('already exists')) {
        return;
      }
      console.error('Error creating sheet:', error.message);
      throw error;
    }
  }

  async ensureDimensions(spreadsheetId: string, title: string, requiredRows: number, requiredCols: number) {
    const cleanSpreadsheetId = this.cleanId(spreadsheetId);
    let props = await this.getSheetInfo(cleanSpreadsheetId, title);
    
    if (!props) {
      await this.createSheet(cleanSpreadsheetId, title);
      props = await this.getSheetInfo(cleanSpreadsheetId, title);
    }
    
    if (!props || !props.gridProperties) return;

    const currentRows = props.gridProperties.rowCount || 0;
    const currentCols = props.gridProperties.columnCount || 0;
    
    const requests = [];

    if (currentRows < requiredRows) {
      requests.push({
        appendDimension: {
          sheetId: props.sheetId,
          dimension: 'ROWS',
          length: requiredRows - currentRows,
        },
      });
    }

    if (currentCols < requiredCols) {
      requests.push({
        appendDimension: {
          sheetId: props.sheetId,
          dimension: 'COLUMNS',
          length: requiredCols - currentCols,
        },
      });
    }

    if (requests.length > 0) {
      const auth = this.getAuth();
      const sheets = google.sheets({ version: 'v4', auth });
      
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId: cleanSpreadsheetId,
        requestBody: {
          requests: requests,
        },
      });
      console.log(`Updated dimensions for sheet ${title}: +${requiredRows - currentRows} rows, +${requiredCols - currentCols} columns`);
    }
  }

  /**
   * Internal method to update values without locking.
   * Use this inside lock() or runExclusive().
   */
  private async _updateValues(spreadsheetId: string, range: string, values: any[][]) {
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
      console.error('Error updating Google Sheets values:', error.message);
      throw error;
    }
  }

  async updateCell(spreadsheetId: string, range: string, value: string) {
    return this.lock(() => this._updateValues(spreadsheetId, range, [[value]]));
  }

  async updateColumn(spreadsheetId: string, range: string, values: any[][]) {
    return this.lock(() => this._updateValues(spreadsheetId, range, values));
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
    return this.lock(() => this._updateValues(spreadsheetId, range, [values]));
  }

  /**
   * Runs a block of code exclusively, ensuring no other write operations
   * or exclusive blocks run at the same time.
   * 
   * IMPORTANT: Inside the operation, use the service instance methods 
   * that support being called within a lock.
   */
  async runExclusive<T>(operation: (service: GoogleSheetsService) => Promise<T>): Promise<T> {
    return this.lock(() => operation(this));
  }

  /**
   * Version of updateCell that can be called inside runExclusive without deadlocking
   */
  async updateCellInternal(spreadsheetId: string, range: string, value: string) {
    return this._updateValues(spreadsheetId, range, [[value]]);
  }

  /**
   * Version of updateColumn that can be called inside runExclusive without deadlocking
   */
  async updateColumnInternal(spreadsheetId: string, range: string, values: any[][]) {
    return this._updateValues(spreadsheetId, range, values);
  }

  /**
   * Version of updateRow that can be called inside runExclusive without deadlocking
   */
  async updateRowInternal(spreadsheetId: string, range: string, values: any[]) {
    return this._updateValues(spreadsheetId, range, [values]);
  }

  /**
   * Version of appendRow that can be called inside runExclusive without deadlocking
   */
  async appendRowInternal(spreadsheetId: string, range: string, values: any[]) {
    const cleanSpreadsheetId = this.cleanId(spreadsheetId);
    if (!cleanSpreadsheetId) throw new Error('Spreadsheet ID is missing');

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
  }
}

export const googleSheetsService = new GoogleSheetsService();
