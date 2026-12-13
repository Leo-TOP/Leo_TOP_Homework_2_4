import { randomUUID } from 'node:crypto';
import type { Booking } from '../shared/booking.ts';
import { isBookingSlot } from '../shared/booking.ts';
import { getFreeSeats } from '../shared/availability.ts';
import { MAX_SEATS_PER_BOOKING } from '../shared/slots.ts';
import { store } from './store.ts';
import { HttpError } from './http.ts';

export async function listBookings(url: URL): Promise<Booking[]> {
  const slots = url.searchParams.getAll('slot');
  if (slots.length === 0) return store.list();
  const slot = slots[0];
  if (slots.length !== 1 || !isBookingSlot(slot)) {
    throw new HttpError(400, 'INVALID_FILTER', 'Укажите один сеанс: morning или evening.');
  }
  return (await store.list()).filter((booking) => booking.slot === slot);
}

export async function createBooking(body: unknown): Promise<Booking> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)
    || !('name' in body) || typeof body.name !== 'string' || body.name.trim().length === 0
    || !('seats' in body) || typeof body.seats !== 'number' || !Number.isInteger(body.seats)
    || body.seats < 1 || body.seats > MAX_SEATS_PER_BOOKING
    || !('slot' in body) || !isBookingSlot(body.slot)) {
    throw new HttpError(400, 'INVALID_INPUT', 'Укажите имя, целое число участников от 1 до 4 и сеанс.');
  }
  const { name, seats, slot } = body;
  return store.edit((draft) => {
    // Проверка и запись идут в одной очереди: параллельные POST не займут одни места.
    const free = getFreeSeats(draft, slot);
    if (seats > free) {
      throw new HttpError(409, 'NOT_ENOUGH_SEATS', `В выбранном сеансе осталось мест: ${free}.`);
    }
    const booking: Booking = {
      id: randomUUID(), name: name.trim(), seats, slot, status: 'new', source: 'web',
    };
    draft.push(booking);
    return booking;
  });
}

export async function cancelBooking(id: string, body: unknown): Promise<Booking> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)
    || !('status' in body) || body.status !== 'cancelled') {
    throw new HttpError(400, 'INVALID_CANCEL', 'Для отмены передайте status: cancelled.');
  }
  return store.edit((draft) => {
    const booking = draft.find((row) => row.id === id);
    if (!booking) throw new HttpError(404, 'NOT_FOUND', 'Заявка не найдена.');
    booking.status = 'cancelled';
    return booking;
  });
}
