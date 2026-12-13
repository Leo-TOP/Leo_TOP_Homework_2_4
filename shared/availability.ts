import type { Booking, BookingSlot } from './booking.ts';
import { SLOT_CAPACITY } from './slots.ts';

export function countTakenSeats(bookings: readonly Booking[], slot: BookingSlot): number {
  return bookings.reduce((total, booking) => (
    booking.slot === slot && booking.status !== 'cancelled' ? total + booking.seats : total
  ), 0);
}

export function getFreeSeats(bookings: readonly Booking[], slot: BookingSlot): number {
  return SLOT_CAPACITY[slot] - countTakenSeats(bookings, slot);
}
