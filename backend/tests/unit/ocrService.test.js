const { parseExtractedText } = require('../../src/utils/ocrService');

describe('OCR Service Unit Tests', () => {
  describe('parseExtractedText', () => {
    
    it('should correctly extract Driving License numbers', () => {
      const rawText = "STATE OF MAHARASHTRA DL NO: MH14 20110062821 EXPIRY: 2040";
      const result = parseExtractedText(rawText, 'driving_license');
      expect(result.idNumber).toBe('MH14 20110062821');
    });

    it('should handle Driving License numbers with dashes', () => {
      const rawText = "DL NO MH-14-20110062821";
      const result = parseExtractedText(rawText, 'driving_license');
      expect(result.idNumber).toBe('MH-14-20110062821');
    });

    it('should correctly extract Vehicle Registration (RC) numbers', () => {
      const rawText = "VEHICLE REGISTRATION MH 12 AB 1234 CHASSIS NO 987654";
      const result = parseExtractedText(rawText, 'rc');
      expect(result.idNumber).toBe('MH 12 AB 1234');
    });

    it('should handle compact Vehicle Registration (RC) numbers', () => {
      const rawText = "REG MH12AB1234";
      const result = parseExtractedText(rawText, 'rc');
      expect(result.idNumber).toBe('MH12AB1234');
    });

    it('should fallback to PAN card format if docType is generic or missing', () => {
      const rawText = "INCOME TAX DEPARTMENT GOVT OF INDIA ABCDE1234F";
      const result = parseExtractedText(rawText, 'identity');
      expect(result.idNumber).toBe('ABCDE1234F');
    });

    it('should return undefined idNumber if no pattern matches', () => {
      const rawText = "JUST SOME RANDOM TEXT WITHOUT IDS";
      const result = parseExtractedText(rawText, 'driving_license');
      expect(result.idNumber).toBeUndefined();
      expect(result.rawText).toBe(rawText);
    });

  });
});
