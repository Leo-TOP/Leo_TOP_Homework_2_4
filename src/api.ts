import type { Booking, BookingInput } from '../shared/booking.ts';
import { isBooking, parseBookings } from '../shared/booking.ts';

// Ошибка ответа API: статус и код из тела { error: { code, message } }.
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Готовый транспорт. Возвращает тело успешного ответа как unknown.
// При отказе сети выбрасывает Error, при HTTP-ошибке — ApiError.
export async function request(path: string, options?: RequestInit): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(path, options);
  } catch {
    throw new Error('Нет связи с сервером. Проверьте API и повторите действие вручную.');
  }
  const text = await response.text();
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { /* Прокси может вернуть ответ не в формате JSON. */ }
  if (!response.ok) {
    const error = typeof body === 'object' && body !== null && 'error' in body ? body.error : null;
    const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
      ? error.code : 'HTTP';
    const message = typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message : `Ошибка HTTP ${response.status}. Проверьте терминал API.`;
    throw new ApiError(response.status, code, message);
  }
  return body;
}

export async function getBookings(): Promise<Booking[]> {
  return parseBookings(await request('/api/bookings'));
}

function parseBooking(value: unknown): Booking {
  if (!isBooking(value)) throw new Error('В ответе сервера неверная заявка.');
  return value;
}

export async function createBooking(input: BookingInput): Promise<Booking> {
  return parseBooking(await request('/api/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  }));
}

export async function cancelBooking(id: string): Promise<Booking> {
  return parseBooking(await request(`/api/bookings/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'cancelled' }),
  }));
}
