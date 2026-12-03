import type { Room, Booking } from '@/types';

export const rooms: Room[] = [
  { id: 'r1', name: 'Athena Hall', building: 'Building A', capacity: 40, blocked: false },
  { id: 'r2', name: 'Tesla Lab', building: 'Building B', capacity: 25, blocked: false },
  { id: 'r3', name: 'Curie Room', building: 'Building C', capacity: 12, blocked: true },
  { id: 'r4', name: 'Da Vinci Studio', building: 'Building A', capacity: 30, blocked: false },
  { id: 'r5', name: 'Newton Lecture', building: 'Building D', capacity: 80, blocked: false },
];

export const bookings: Booking[] = [
  { id: 'b1', roomId: 'r1', start: 540, end: 600, bookedBy: 'Prof. Abbot' },   // 09:00–10:00
  { id: 'b2', roomId: 'r1', start: 720, end: 810, bookedBy: 'Prof. Bell' },     // 12:00–13:30
  { id: 'b3', roomId: 'r2', start: 600, end: 660, bookedBy: 'Dr. Chen' },       // 10:00–11:00
  { id: 'b4', roomId: 'r4', start: 900, end: 960, bookedBy: 'Prof. Diaz' },     // 15:00–16:00
  { id: 'b5', roomId: 'r5', start: 480, end: 540, bookedBy: 'Dr. Edwards' },    // 08:00–09:00
];

export const MAX_BOOKING_MINUTES = 120;
export const MINUTES_IN_DAY = 1440;
