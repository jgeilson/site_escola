import Papa from 'papaparse';

export interface InstagramEmbed {
  id: string | number;
  html: string;
}

/**
 * Fetches Instagram embed codes from our server-side proxy.
 * This avoids CORS issues with Google Sheets.
 */
export async function fetchEmbedsFromSheet(): Promise<InstagramEmbed[]> {
  try {
    const response = await fetch('/api/instagram-feed');
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      if (response.status === 404) throw new Error('SHEET_NOT_FOUND');
      throw new Error(errorData.error || 'FETCH_ERROR');
    }

    const data = await response.json();
    
    // The server already returns the formatted embeds
    return data.map((item: any) => ({
      id: item.id,
      html: item.html
    }));
  } catch (error: any) {
    console.error('Error fetching Instagram embeds:', error);
    // Re-throw specific errors for UI feedback
    if (error.message === 'Failed to fetch') {
      throw new Error('CORS_OR_NETWORK_ERROR');
    }
    throw error;
  }
}
