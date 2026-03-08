import { google } from 'googleapis';
import { JWT } from 'google-auth-library';

// This service will run on the server side
export class GoogleSheetsService {
  private auth: JWT;

  constructor() {
    const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const key = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (!email || !key) {
      console.warn('Google Sheets credentials missing. Using mock data.');
    }

    this.auth = new JWT({
      email: email,
      key: key,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
  }

  async getRows(spreadsheetId: string, range: string) {
    const sheets = google.sheets({ version: 'v4', auth: this.auth });
    try {
      const response = await sheets.spreadsheets.values.get({
        spreadsheetId,
        range,
      });
      return response.data.values;
    } catch (error) {
      console.error('Error fetching from Google Sheets:', error);
      throw error;
    }
  }

  async appendRow(spreadsheetId: string, range: string, values: any[]) {
    const sheets = google.sheets({ version: 'v4', auth: this.auth });
    try {
      await sheets.spreadsheets.values.append({
        spreadsheetId,
        range,
        valueInputOption: 'USER_ENTERED',
        requestBody: {
          values: [values],
        },
      });
    } catch (error) {
      console.error('Error appending to Google Sheets:', error);
      throw error;
    }
  }
}

export const googleSheetsService = new GoogleSheetsService();
