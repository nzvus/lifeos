/**
 * core/food/pack-name.ts — what a confezione may be called (W-201, the user's 14 Dec «semplicemente
 * impedisci di mettere nomi e lettere ma solo numeri in quei campi»): its weight, a number and a
 * unit («500 g», «1,5 l»), never a word; two things of one maker are two marche. Asked of a new
 * name only: a word stored before stays until its size is typed again. Pure.
 */
const WEIGHT = /^(?=.*[1-9])\d+(?:[.,]\d+)*\s?(?:g|kg|ml|cl|l)$/i;

export const isPackName = (name: string): boolean => WEIGHT.test(name.trim());
