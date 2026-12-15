export { valuationService, LIQUIDITY_PROFILES, describeValuationSources } from './ValuationService';
export type { IValuationService } from './ValuationService';

export {
  metalPriceService,
  HttpMetalPriceService,
  computePureWeight,
  parseAttributeNumber,
} from './MetalPriceService';
export type { IMetalPriceService } from './MetalPriceService';

export { authService } from './AuthService';
export type { IAuthService, RegistrationInput } from './AuthService';

export {
  reminderService,
  primeNotifications,
  FREQUENCY_DAYS,
  FREQUENCY_LABEL,
  DEFAULT_REMINDER,
  pickNudge,
} from './ReminderService';
export type { IReminderService } from './ReminderService';

export { rankService, COHORT_LABEL, DEFAULT_RANK_CONSENT } from './RankService';
export type { IRankService } from './RankService';

export {
  subscriptionService,
  PRODUCTS,
  PREMIUM_FEATURES,
  FREE_ENTITLEMENT,
} from './SubscriptionService';
export type {
  ISubscriptionService,
  StoreKind,
  StoreStatus,
  SubscriptionProduct,
} from './SubscriptionService';

export { privacyService, DEFAULT_PREFERENCES } from './PrivacyService';
export type { IPrivacyService, PrivacyPreferences, DataInventoryEntry } from './PrivacyService';

export { adService } from './AdService';
export type { IAdService, AdSlot, AdCreative, AdRequest } from './AdService';

export { inflationService, tufeIndexAt } from './InflationService';
export type { IInflationService, InflationFactor } from './InflationService';

export {
  estimateRetention,
  depreciationCurve,
  conditionLabel,
  formatYears,
  formatMultiplier,
  formatRetention,
  ESTIMATE_RELIABILITY,
  DEPRECIATION_CURVES,
  CONDITION_MULTIPLIERS,
} from './DepreciationModel';
export type { DepreciationCurve, DepreciationResult } from './DepreciationModel';
export { computeLotGains, lotCost, summarizeGains } from './gains';
export {
  effectiveQuantity,
  moneyToInput,
  quantityKey,
  quantityToInput,
  repairLegacyLots,
  sumLotQuantity,
  withLots,
  withQuantity,
} from './lots';
