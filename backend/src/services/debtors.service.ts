import { round2 } from '../utils/validation';
import { ApartmentSummary, listAllApartments } from './apartments.service';

export interface DebtorItem extends ApartmentSummary {
  debt: number;
}

export interface DebtorsSummary {
  debtors: DebtorItem[];
  count: number;
  totalDebt: number;
}

export const listDebtors = async (): Promise<DebtorsSummary> => {
  const apartments = await listAllApartments();

  const debtors: DebtorItem[] = apartments
    .filter((apartment) => apartment.balance < 0)
    .sort((a, b) => a.balance - b.balance)
    .map((apartment) => ({
      ...apartment,
      debt: round2(-apartment.balance),
    }));

  const totalDebt = round2(
    debtors.reduce((sum, debtor) => sum + debtor.debt, 0),
  );

  return {
    debtors,
    count: debtors.length,
    totalDebt,
  };
};

