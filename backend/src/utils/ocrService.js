const Tesseract = require('tesseract.js');

/**
 * Extracts raw text from an image file.
 * @param {string} filePath - Local path to the image file
 * @returns {Promise<string>} The extracted text
 */
const extractTextFromImage = async (filePath) => {
  try {
    const { data: { text } } = await Tesseract.recognize(
      filePath,
      'eng', // English is standard for most Indian IDs (PAN, DL, Aadhar usually have English text)
      {
        // Add logger if we want to see progress: logger: m => console.log(m)
      }
    );
    return text;
  } catch (err) {
    console.error('OCR Extraction Error:', err);
    return '';
  }
};

/**
 * Parses raw text to extract meaningful patterns based on document type.
 * @param {string} rawText
 * @param {string} docType
 * @returns {Object} Extracted data key-value pairs
 */
const parseExtractedText = (rawText, docType) => {
  const data = { rawText };
  
  if (!rawText) return data;

  // Basic cleanup
  const cleanText = rawText.replace(/\n/g, ' ').replace(/\s+/g, ' ');

  switch (docType) {
    case 'driving_license':
      // Look for standard DL pattern e.g., MH14 20110062821 or MH-14-20110062821
      // Match 2 letters, 2 digits, optional space/dash, 11-13 digits
      const dlMatch = cleanText.match(/[A-Z]{2}[-\s]?[0-9]{2}[-\s]?[0-9]{11,13}/i);
      if (dlMatch) data.idNumber = dlMatch[0].toUpperCase();
      break;

    case 'rc':
      // Vehicle Registration pattern e.g., MH 12 AB 1234 or MH12AB1234
      const rcMatch = cleanText.match(/[A-Z]{2}[-\s]?[0-9]{1,2}[-\s]?[A-Z]{1,3}[-\s]?[0-9]{4}/i);
      if (rcMatch) data.idNumber = rcMatch[0].toUpperCase();
      break;

    // We can add logic for 'aadhar' or 'pan' if they are standard proofs for 'selfie' or 'identity'
    default:
      // Generic fallback: Try to find any PAN-like or Aadhar-like number if present
      const panMatch = cleanText.match(/[A-Z]{5}[0-9]{4}[A-Z]{1}/i);
      if (panMatch) data.idNumber = panMatch[0].toUpperCase();
      break;
  }

  return data;
};

module.exports = {
  extractTextFromImage,
  parseExtractedText
};
