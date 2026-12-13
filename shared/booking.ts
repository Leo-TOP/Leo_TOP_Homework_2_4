// Общий контракт заявки: его используют браузер и сервер.
import { MAX_SEATS_PER_BOOKING } from './slots.ts';

export type BookingStatus = 'new' | 'confirmed' | 'cancelled';
export type BookingSlot = 'morning' | 'evening';

export interface Booking {
  id: string;
  name: string;
  seats: number;
  status: BookingStatus;
  source: 'web';
  slot: BookingSlot;
}

// Поля, которые пользователь отправляет в POST.
export interface BookingInput {
  name: string;
  seats: number;
  slot: BookingSlot;
}

export function isBookingSlot(value: unknown): value is BookingSlot {
  return value === 'morning' || value === 'evening';
}

// Проверка данных во время работы программы. Тип Booking сам данные не проверяет.
// isBooking используют чтение файла на сервере и разбор ответа API в браузере.
export function isBooking(value: unknown): value is Booking {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const row = value as Record<string, unknown>;
  return typeof row.id === 'string' && row.id.length > 0
    && typeof row.name === 'string' && row.name.trim().length > 0
    && typeof row.seats === 'number' && Number.isInteger(row.seats)
    && row.seats >= 1 && row.seats <= MAX_SEATS_PER_BOOKING
    && (row.status === 'new' || row.status === 'confirmed' || row.status === 'cancelled')
    && isBookingSlot(row.slot)
    && row.source === 'web';
}

export function parseBookings(value: unknown): Booking[] {
  if (!Array.isArray(value)) throw new Error('Ожидался список заявок.');
  if (!value.every(isBooking)) throw new Error('В данных есть неверная заявка.');
  return value;
}
