import { google } from 'googleapis';
import { googleSheetsService } from './googleSheetsService';
import stream from 'stream';

export class GoogleDriveService {
  async uploadFile(fileName: string, mimeType: string, fileBuffer: Buffer, folderId: string) {
    if (!folderId) throw new Error('Drive Folder ID is missing');

    const auth = googleSheetsService.getAuth();
    const drive = google.drive({ version: 'v3', auth });

    const bufferStream = new stream.PassThrough();
    bufferStream.end(fileBuffer);

    try {
      const response = await drive.files.create({
        requestBody: {
          name: fileName,
          parents: [folderId],
        },
        media: {
          mimeType: mimeType,
          body: bufferStream,
        },
        fields: 'id, webViewLink, webContentLink',
      });
      
      // Make the file publicly accessible so the web app can display it
      await drive.permissions.create({
        fileId: response.data.id!,
        requestBody: {
          role: 'reader',
          type: 'anyone',
        },
      });

      return response.data;
    } catch (error: any) {
      console.error('Error uploading file to Google Drive:', error.message);
      throw error;
    }
  }
}

export const googleDriveService = new GoogleDriveService();
