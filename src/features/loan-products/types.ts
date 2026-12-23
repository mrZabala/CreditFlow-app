export interface CreateLoanProductDto {
  name: string;
  defaultInterestRate: number;
  lateFeeRate: number;
  minTermMonths: number;
  maxTermMonths: number;
}

export interface UpdateLoanProductDto extends CreateLoanProductDto {
  active: boolean;
}

export interface LoanProductDto extends CreateLoanProductDto {
  id: number;
  active: boolean;
  creationDate: string;
}
