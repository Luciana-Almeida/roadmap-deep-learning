import { googleApiFetch } from './googleApiClient';
import { ScheduleSession } from '../types/study';

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  htmlLink?: string;
  recurrence?: string[];
  start: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
    timeZone?: string;
  };
}

export const googleCalendarService = {
  /**
   * List upcoming events from user's primary calendar
   */
  async listUpcomingEvents(maxResults = 25): Promise<GoogleCalendarEvent[]> {
    const now = new Date().toISOString();
    const params = new URLSearchParams({
      timeMin: now,
      maxResults: maxResults.toString(),
      singleEvents: 'true',
      orderBy: 'startTime',
    });

    const res = await googleApiFetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`,
      {},
      'Erro ao obter eventos da Google Agenda'
    );

    const data = await res.json();
    return data.items || [];
  },

  /**
   * Create an event in user's primary Google Calendar
   */
  async createEvent(eventData: {
    summary: string;
    description?: string;
    location?: string;
    date: string; // YYYY-MM-DD
    startTime: string; // HH:mm
    endTime: string; // HH:mm
    recurrence?: string[]; // e.g. ['RRULE:FREQ=WEEKLY;BYDAY=TU,TH;COUNT=2']
  }): Promise<GoogleCalendarEvent> {
    const startIso = `${eventData.date}T${eventData.startTime}:00`;
    const endIso = `${eventData.date}T${eventData.endTime}:00`;

    // Local timezone
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Recife';

    const payload = {
      summary: eventData.summary,
      description: eventData.description,
      location: eventData.location || 'CIn/UFPE · Deep Learning',
      recurrence: eventData.recurrence,
      start: {
        dateTime: new Date(startIso).toISOString(),
        timeZone,
      },
      end: {
        dateTime: new Date(endIso).toISOString(),
        timeZone,
      },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 15 },
          { method: 'popup', minutes: 60 },
        ],
      },
    };

    const res = await googleApiFetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      'Erro ao agendar sessão na Google Agenda'
    );

    return await res.json();
  },

  /**
   * Sync a study session into Google Calendar
   */
  async syncStudySession(session: ScheduleSession): Promise<GoogleCalendarEvent> {
    const startTime = session.startTime || session.time || '19:00';
    let endTime = session.endTime;

    if (!endTime) {
      const [h, m] = startTime.split(':').map(Number);
      const duration = session.durationMinutes || 90;
      const endMinutes = Math.min(h * 60 + (m || 0) + duration, 23 * 60 + 59);
      const endH = Math.floor(endMinutes / 60).toString().padStart(2, '0');
      const endM = (endMinutes % 60).toString().padStart(2, '0');
      endTime = `${endH}:${endM}`;
    }

    const summary = `[Estudo DL] ${session.title}`;
    const description = [
      session.topic ? `📌 Tópico(s) de foco: ${session.topic}` : '',
      session.notes || 'Sessão de estudos focada da Especialização em Deep Learning (CIn/UFPE).',
      '',
      '🎯 Metodologia Ciclo de 4 Passos:',
      '1. Entender o que as peças fazem',
      '2. Identificar onde pode quebrar (olhar crítico)',
      '3. Escrever e rodar código linha a linha (regra física)',
      '4. Explicar o conceito por escrito',
    ]
      .filter(Boolean)
      .join('\n');

    return await this.createEvent({
      summary,
      description,
      date: session.date,
      startTime,
      endTime,
      location: 'CIn/UFPE · Deep Learning',
    });
  },

  /**
   * Delete event from Google Calendar (MUST be preceded by user confirmation)
   */
  async deleteEvent(eventId: string): Promise<void> {
    await googleApiFetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${eventId}`,
      { method: 'DELETE' },
      'Erro ao remover evento da Google Agenda'
    );
  },
};
