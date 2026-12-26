import {
  Baby, BadgeDollarSign, Banknote, BookOpen, Briefcase, Building2, Bus, Camera, Car, CircleEllipsis, CirclePlus, Clapperboard, Coffee, CreditCard, Dumbbell,
  Fuel, Gamepad2, Gift, GraduationCap, Heart, HeartPulse, House, KeyRound, Landmark, Laptop, Leaf, type LucideIcon, Music, PawPrint, Phone, PiggyBank, Plane,
  Repeat, Scissors, ShieldCheck, Shirt, ShoppingBag, ShoppingCart, Smartphone, Stethoscope, Store, Tag, Ticket, TrendingUp, Umbrella, Utensils, Wallet, Wifi,
  Wrench, Zap,
} from 'lucide-react';
import type { AccountType } from './types';

/** Icons are stored by name. The list is fixed so that only these end up in the bundle. */
export const ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase, laptop: Laptop, store: Store, 'trending-up': TrendingUp, 'key-round': KeyRound, 'circle-plus': CirclePlus, banknote: Banknote,
  'badge-dollar-sign': BadgeDollarSign, landmark: Landmark, 'piggy-bank': PiggyBank, wallet: Wallet, 'shield-check': ShieldCheck, utensils: Utensils,
  coffee: Coffee, 'shopping-bag': ShoppingBag, 'shopping-cart': ShoppingCart, shirt: Shirt, car: Car, bus: Bus, fuel: Fuel, plane: Plane, house: House,
  'building-2': Building2, zap: Zap, wifi: Wifi, phone: Phone, wrench: Wrench, 'heart-pulse': HeartPulse, stethoscope: Stethoscope, dumbbell: Dumbbell,
  scissors: Scissors, 'graduation-cap': GraduationCap, 'book-open': BookOpen, clapperboard: Clapperboard, music: Music, 'gamepad-2': Gamepad2, ticket: Ticket,
  camera: Camera, repeat: Repeat, gift: Gift, heart: Heart, baby: Baby, 'paw-print': PawPrint, umbrella: Umbrella, leaf: Leaf, tag: Tag,
  'circle-ellipsis': CircleEllipsis,
};
export const iconFor = (name: string) => ICONS[name] ?? Tag;

export const ACCOUNT_ICONS: Record<AccountType, LucideIcon> = {
  CASH: Banknote,
  BANK: Landmark,
  CREDIT_CARD: CreditCard,
  DEBIT_CARD: CreditCard,
  DIGITAL_WALLET: Smartphone,
};
