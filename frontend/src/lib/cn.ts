import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Łączy klasy Tailwinda; późniejsze nadpisują wcześniejsze (np. w-full → w-auto). */
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
