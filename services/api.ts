import { Announcement, DashboardData } from '../types';

const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwzLoxoCyasiwLQm5Jr2DgTluNVPghIu0Sn5w3pnIpemmFZzCYKyt1PjYDCNkUvEFAeyA/exec';

// Simple in-memory cache to prevent spamming the API on re-renders
let cache: { data: Announcement[]; timestamp: number } | null = null;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

export const fetchAnnouncements = async (): Promise<Announcement[]> => {
  // Check in-memory cache first
  if (cache && (Date.now() - cache.timestamp < CACHE_DURATION)) {
    return cache.data;
  }

  try {
    const response = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'action=getAvisos',
    });

    const result = await response.json();

    if (result.success && result.data) {
      // Update cache
      cache = {
        data: result.data,
        timestamp: Date.now()
      };
      return result.data;
    }
    return [];
  } catch (error) {
    console.error('API Error (Announcements):', error);
    // Return stale cache if available, otherwise empty
    return cache ? cache.data : [];
  }
};

export const fetchDashboardData = async (): Promise<DashboardData | null> => {
  try {
    // Note: This calls the same script URL, but with action='getDashboard'
    // You must update your Google Apps Script to handle this action.
    const response = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'action=getDashboard',
    });

    const result = await response.json();

    if (result.success && result.data) {
      return result.data;
    }
    return null;
  } catch (error) {
    console.error('API Error (Dashboard):', error);
    return null;
  }
};
