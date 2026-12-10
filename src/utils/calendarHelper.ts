/**
 * Utilitários para integração com Google Agenda e geração de eventos de calendário
 */

export interface CalendarEventPayload {
  title: string;
  description?: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location?: string;
}

/**
 * Gera a URL oficial de redirecionamento (Web Intent) para o Google Calendar.
 * Preenche título, horários de início e término, detalhes e abre em nova aba.
 */
export function generateGoogleCalendarUrl(payload: CalendarEventPayload): string {
  const { title, description = '', date, startTime, endTime, location = 'Online / CIn-UFPE' } = payload;

  // Sanitiza formato da data: YYYYMMDD
  const cleanDate = date.replace(/-/g, '');
  // Sanitiza horários: HHMM
  const cleanStart = startTime.replace(':', '') + '00';
  const cleanEnd = endTime.replace(':', '') + '00';

  const datesParam = `${cleanDate}T${cleanStart}/${cleanDate}T${cleanEnd}`;

  const baseUrl = 'https://calendar.google.com/calendar/render';
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: datesParam,
    details: description,
    location: location,
  });

  return `${baseUrl}?${params.toString()}`;
}

/**
 * Abre o Google Calendar diretamente em uma nova aba com o evento pré-preenchido
 * Utiliza fallback via elemento <a> para evitar bloqueios de popup em iframes
 */
export function openGoogleCalendarEvent(payload: CalendarEventPayload): string {
  const url = generateGoogleCalendarUrl(payload);
  try {
    const newWindow = window.open(url, '_blank', 'noopener,noreferrer');
    if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
      // Fallback via elemento <a> para contornar bloqueio de popup de iframe
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  } catch {
    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
  return url;
}

/**
 * Gera e faz o download de um arquivo .ics (iCalendar) para importar em qualquer calendário
 */
export function downloadIcsFile(payload: CalendarEventPayload): void {
  const { title, description = '', date, startTime, endTime, location = 'Online' } = payload;
  const cleanDate = date.replace(/-/g, '');
  const cleanStart = startTime.replace(':', '') + '00';
  const cleanEnd = endTime.replace(':', '') + '00';

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mentor-Core//CIn UFPE Deep Learning//PT-BR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `SUMMARY:${title.replace(/\n/g, ' ')}`,
    `DESCRIPTION:${description.replace(/\n/g, '\\n')}`,
    `LOCATION:${location}`,
    `DTSTART:${cleanDate}T${cleanStart}`,
    `DTEND:${cleanDate}T${cleanEnd}`,
    `STATUS:CONFIRMED`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${title.slice(0, 30).replace(/[^a-z0-9]/gi, '_')}.ics`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
