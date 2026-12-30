export const PAYMENT_TYPES = [
  'Tarjeta de crédito',
  'Tarjeta de débito',
  'Tarjeta recargable',
  'Tarjeta de tercero',
  'Efectivo',
  'Mercado Pago',
  'Otro',
] as const;

export type PaymentType = typeof PAYMENT_TYPES[number];

export interface CreditCard {
  id: string;
  bank: string;
  name: string;
  gradient: string;
  budget: number;
  limit?: number;
  lastDigits?: string;
  tipo?: PaymentType;
  titularNombre?: string;
  periodicidad?: 'Semanal' | 'Quincenal' | 'Mensual';
}

export interface Expense {
  id: string | number;
  cardId?: string;
  desc: string;
  total: number;
  installments: number;
  current: number;
  date: string;
  category: string;
  installmentAmount: number;
  periodicidad?: 'semanal' | 'quincenal' | 'mensual';
  modificaciones_cuotas?: Record<number, { monto?: number; fecha?: string; nota?: string; eliminada?: boolean; pagada?: boolean; pagado_parcial?: number }>;
  tasa_interes?: number;
}

/** Cuotas que todavía no están pagadas ni eliminadas. */
export function getPendingInstallmentNumbers(expense: Expense): number[] {
  // Compatibilidad con gastos antiguos: en compras de varias cuotas, `current`
  // queda en la última cuota cuando ya se terminó (por ejemplo, 5/5).
  // Los gastos de una sola cuota sí usan 1/1 como pendiente.
  if (expense.installments > 1 && expense.current >= expense.installments) return [];

  return Array.from({ length: expense.installments }, (_, index) => index + 1)
    .filter(numero => {
      const modificacion = expense.modificaciones_cuotas?.[numero];
      return !modificacion?.eliminada && !modificacion?.pagada && numero >= expense.current;
    });
}

export type AppView = 'dashboard' | 'cards' | 'card-detail' | 'new-expense' | 'import' | 'settings';

export const CATEGORIES = [
  'Tecnología', 'Alimentos', 'Viajes', 'Salud', 'Ropa', 'Hogar', 'Servicios', 'Entretenimiento', 'Educación', 'Transporte', 'Otros'
] as const;

export const INITIAL_CARDS: CreditCard[] = [];
export const INITIAL_EXPENSES: Expense[] = [];

export interface Subscription {
  id: string;
  user_id?: string;
  tarjeta_id: string | null;
  nombre: string;
  monto: number;
  periodicidad: 'Semanal' | 'Quincenal' | 'Mensual' | 'Anual';
  fecha_proximo_cobro: string;
  estado: 'Activa' | 'Pausada' | 'Cancelada';
  notas?: string | null;
  dias_alerta?: number;
  created_at?: string;
}

export const INITIAL_SUBSCRIPTIONS: Subscription[] = [];

/** Cuánto pesa por mes una suscripción según su periodicidad */
export const toMonthlyFactor = (periodicidad: string) => {
  if (periodicidad === 'Semanal') return 365 / 12 / 7;
  if (periodicidad === 'Quincenal') return 2;
  if (periodicidad === 'Anual') return 1 / 12;
  return 1; // Mensual
};

export const formatCurrency = (val: number) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(val);
