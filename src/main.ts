import './style.css';
import logoUrl from './workshop.svg';
import type { Booking, BookingInput } from '../shared/booking.ts';
import { isBookingSlot } from '../shared/booking.ts';
import { getFreeSeats } from '../shared/availability.ts';
import { MAX_SEATS_PER_BOOKING, SLOT_CAPACITY } from '../shared/slots.ts';
import { ApiError, cancelBooking, createBooking, getBookings } from './api.ts';
import { BookingCard } from './components/booking-card.ts';

function find<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Проверьте index.html: не найден ${selector}`);
  return element;
}

const logo = find<HTMLImageElement>('#logo');
const form = find<HTMLFormElement>('#form');
const submit = find<HTMLButtonElement>('#submit');
const refresh = find<HTMLButtonElement>('#refresh');
const message = find<HTMLParagraphElement>('#message');
const list = find<HTMLDivElement>('#list');
const freeMorning = find<HTMLSpanElement>('#free-morning');
const freeEvening = find<HTMLSpanElement>('#free-evening');
logo.src = logoUrl;
find<HTMLSpanElement>('#capacity-morning').textContent = String(SLOT_CAPACITY.morning);
find<HTMLSpanElement>('#capacity-evening').textContent = String(SLOT_CAPACITY.evening);

// Последние полученные данные сервера. При отказе они остаются на странице.
let bookings: Booking[] = [];
let busy = false;

function reason(error: unknown): string {
  return error instanceof Error ? error.message : 'Неизвестная ошибка.';
}

function show(text: string, isError = false): void {
  message.textContent = text;
  message.classList.toggle('error', isError);
}

function render(): void {
  list.replaceChildren();
  for (const booking of bookings) {
    const card = new BookingCard();
    card.booking = booking;
    list.append(card);
  }
  freeMorning.textContent = String(getFreeSeats(bookings, 'morning'));
  freeEvening.textContent = String(getFreeSeats(bookings, 'evening'));
}

function setBusy(value: boolean): void {
  busy = value;
  refresh.disabled = value;
  submit.disabled = value;
}

async function loadBookings(): Promise<void> {
  if (busy) return;
  setBusy(true);
  show('Загружаем заявки…');
  try {
    bookings = await getBookings();
    render();
    show(`Заявок: ${bookings.length}.`);
  } catch (error) {
    show(`Не удалось обновить список. ${reason(error)} Показаны последние полученные данные.`, true);
  } finally {
    setBusy(false);
  }
}

function readBookingInput(): BookingInput {
  const data = new FormData(form);
  const name = data.get('name');
  const rawSeats = data.get('seats');
  const slot = data.get('slot');
  if (typeof name !== 'string' || name.trim().length === 0) {
    throw new Error('Введите имя участника.');
  }
  if (typeof rawSeats !== 'string' || rawSeats.trim().length === 0) {
    throw new Error('Укажите число участников.');
  }
  const seats = Number(rawSeats);
  if (!Number.isInteger(seats) || seats < 1 || seats > MAX_SEATS_PER_BOOKING) {
    throw new Error(`Число участников должно быть целым от 1 до ${MAX_SEATS_PER_BOOKING}.`);
  }
  if (!isBookingSlot(slot)) throw new Error('Выберите утро или вечер.');
  return { name: name.trim(), seats, slot };
}

async function submitBooking(): Promise<void> {
  if (busy) return;
  let input: BookingInput;
  try {
    input = readBookingInput();
    const free = getFreeSeats(bookings, input.slot);
    if (input.seats > free) {
      throw new Error(`В выбранном сеансе осталось мест: ${free}. Уменьшите число участников или выберите другой сеанс.`);
    }
  } catch (error) {
    show(reason(error), true);
    return;
  }
  setBusy(true);
  show('Сохраняем заявку…');
  try {
    const booking = await createBooking(input);
    bookings.push(booking);
    render();
    form.reset();
    show('Заявка создана.');
  } catch (error) {
    let text = `Не удалось создать заявку. ${reason(error)}`;
    if (error instanceof ApiError && error.status === 409 && error.code === 'NOT_ENOUGH_SEATS') {
      try {
        bookings = await getBookings();
        render();
      } catch (refreshError) {
        text += ` Не удалось обновить список. ${reason(refreshError)}`;
      }
    }
    show(text, true);
  } finally {
    setBusy(false);
  }
}

async function cancel(id: string): Promise<void> {
  if (busy) return;
  const booking = bookings.find((row) => row.id === id);
  if (!booking || booking.status === 'cancelled') return;
  setBusy(true);
  show('Отменяем заявку…');
  try {
    const cancelled = await cancelBooking(id);
    bookings = bookings.map((row) => row.id === id ? cancelled : row);
    render();
    show('Заявка отменена.');
  } catch (error) {
    show(`Не удалось отменить заявку. ${reason(error)}`, true);
  } finally {
    setBusy(false);
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (!busy) void submitBooking();
});
list.addEventListener('booking-refresh', () => { void loadBookings(); });
list.addEventListener('booking-cancel', (event) => {
  if (!(event instanceof CustomEvent)) return;
  const detail: unknown = event.detail;
  if (typeof detail === 'object' && detail !== null && 'id' in detail && typeof detail.id === 'string') {
    void cancel(detail.id);
  }
});
refresh.addEventListener('click', () => { void loadBookings(); });
void loadBookings();
