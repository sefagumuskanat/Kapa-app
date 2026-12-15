import type { NavigatorScreenParams } from '@react-navigation/native';

export type TabParamList = {
  Home: undefined;
  Assets: { category?: string } | undefined;
  /** Ortadaki büyük ekleme butonu — sekme yerine modal açar. */
  AddTab: undefined;
  Ranking: undefined;
  Settings: undefined;
};

/**
 * Akıllı eklemenin bir görselden çıkarıp forma taşıdığı taslak. Hepsi
 * isteğe bağlı: bulunamayan alan boş gelir, kullanıcı formda doldurur.
 */
export interface SmartPrefill {
  typeId?: string;
  name?: string;
  quantity?: number;
  quantityUnit?: 'adet' | 'gram' | 'miktar';
  /** Ödenen toplam, TL. */
  totalCost?: number;
  /** "15.03.2024" biçiminde alış tarihi. */
  dateText?: string;
  /** Alım çok yeniyse (son üç gün) bugünkü değer = ödenen; değilse boş. */
  currentValue?: number;
}

export type RootStackParamList = {
  Onboarding: undefined;
  Register: undefined;
  Tabs: NavigatorScreenParams<TabParamList>;
  AddAsset: { assetId?: string; prefill?: SmartPrefill } | undefined;
  /** Fişten / ekran görüntüsünden taslak hazırlar; kaydetmez, formu dolu açar. */
  SmartAdd: undefined;
  AssetDetail: { assetId: string };
  /** Var olan varlığa yeni alım ekler; `lotId` verilirse o alımı düzeltir. */
  AddLot: {
    assetId: string;
    lotId?: string;
    prefill?: Pick<SmartPrefill, 'quantity' | 'totalCost' | 'dateText'>;
  };
  Paywall: { source?: string } | undefined;
  Share: undefined;
};

declare global {
  // React Navigation'ın tip genişletmesi namespace ister; alternatifi yok.
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList {}
  }
}
