export type PaymentType =
  | "DEPOSIT"
  | "WITHDRAW"
  | "CHALLENGE"
  | "CERTIFICATION"
  | "COMMUNITY"
  | "PRICE"
  | "TALENT_TASK"
  | "TALENT_TIP"
  | "WORK_EXPERIENCE";

export type CurrencyType = "NGN" | "USD";

export type PaymentSource = "PAYSTACK" | "STRIPE" | "WALLET";

export type PaymentFlow = "INBOUND" | "OUTBOUND";

export type CommunityPlanType = "WEEKLY" | "MONTHLY" | "YEARLY";

export enum PAYMENT_TYPE {
  DEPOSIT = "DEPOSIT",
  WITHDRAW = "WITHDRAW",
  CHALLENGE = "CHALLENGE",
  CERTIFICATION = "CERTIFICATION",
  COMMUNITY = "COMMUNITY",
  PRICE = "PRICE",
  TALENT_TASK = "TALENT_TASK",
  TALENT_TIP = "TALENT_TIP",
  WORK_EXPERIENCE = "WORK_EXPERIENCE",
}

export enum PAYMENT_STATUS {
  PENDING = "PENDING",
  SUCCESS = "SUCCESS",
  FAILED = "FAILED",
}

export enum WALLET_TYPE {
  NGN = "NGN",
  USD = "USD",
}

export enum PAYMENT_SOURCE {
  PAYSTACK = "PAYSTACK",
  STRIPE = "STRIPE",
  WALLET = "WALLET",
}

export enum PAYMENT_FLOW {
  INBOUND = "INBOUND",
  OUTBOUND = "OUTBOUND",
}

export interface CreatePaymentDto {
  type: PaymentType;
  typeId: string;
  userId: string;
  organizationId?: string;
  creatorType: string;
  amount: number;
  currencyType: CurrencyType;
  source: PaymentSource;
  flow: PaymentFlow;
  planType?: CommunityPlanType;
  couponId?: string;
}

export interface ICreateOrderDto {
  type: PAYMENT_TYPE;
  typeId: string;
  userId: string;
  organizationId?: string;
  creatorType: "USER" | "ORGANIZATION";
  amount: number;
  currencyType: WALLET_TYPE;
  source: PAYMENT_SOURCE;
  flow: PAYMENT_FLOW;
  planType?: CommunityPlanType;
  couponId?: string;
}
