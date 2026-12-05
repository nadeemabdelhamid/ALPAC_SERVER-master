/**
 * Shipping & discount rules. Keep in sync with client/src/utils/siteConfig.ts
 */
export const SHIPPING_FEE = 50; // EGP, flat fee below the free-shipping threshold
export const FREE_SHIPPING_THRESHOLD = 499; // EGP, orders at or above this ship free
export const FIRST_ORDER_DISCOUNT_RATE = 0.1; // 10% for a registered user's first order

export const calculateShipping = (itemsPrice: number): number =>
  itemsPrice >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;

export const EGYPT_GOVERNORATES = [
  'Cairo',
  'Giza',
  'Alexandria',
  'Qalyubia',
  'Port Said',
  'Suez',
  'Damietta',
  'Dakahlia',
  'Sharqia',
  'Gharbia',
  'Monufia',
  'Kafr El Sheikh',
  'Beheira',
  'Ismailia',
  'Faiyum',
  'Beni Suef',
  'Minya',
  'Assiut',
  'Sohag',
  'Qena',
  'Luxor',
  'Aswan',
  'Red Sea',
  'New Valley',
  'Matrouh',
  'North Sinai',
  'South Sinai',
] as const;
