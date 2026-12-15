import { describe, expect, it } from 'vitest';

import { nativeImagePath } from '@/ocr/path';

describe('nativeImagePath', () => {
  it("Android'de file:// önekini atar", () => {
    expect(nativeImagePath('file:///data/user/0/app/cache/ImagePicker/a.png', 'android')).toBe(
      '/data/user/0/app/cache/ImagePicker/a.png',
    );
  });

  it('yoldaki kodlanmış karakterleri çözer', () => {
    expect(nativeImagePath('file:///sdcard/Fi%C5%9F%20foto.jpg', 'android')).toBe(
      '/sdcard/Fiş foto.jpg',
    );
  });

  it('content:// adresine dokunmaz', () => {
    expect(nativeImagePath('content://media/picker/0/1', 'android')).toBe(
      'content://media/picker/0/1',
    );
  });

  it("iOS'ta adresi olduğu gibi bırakır", () => {
    expect(nativeImagePath('file:///var/mobile/a.png', 'ios')).toBe('file:///var/mobile/a.png');
  });

  it('bozuk kodlamada yolu olduğu gibi verir', () => {
    expect(nativeImagePath('file:///sdcard/%E0%A4%A.png', 'android')).toBe('/sdcard/%E0%A4%A.png');
  });
});
