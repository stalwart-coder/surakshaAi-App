export interface OCRBoundingBox {
  id: string;
  text: string;
  confidence: number;
  box: { x: number; y: number; width: number; height: number };
  isFlagged: boolean;
}

export interface OCRResult {
  rawText: string;
  extractedLines: string[];
  boxes: OCRBoundingBox[];
  confidenceAvg: number;
  detectedSender?: string;
  timestamp: string;
}

export const PRESET_SCREENSHOTS = [
  {
    id: 'shot-sbi-sms',
    title: 'SBI YONO SMS Alert Screenshot',
    category: 'Bank KYC Phishing',
    previewUrl: 'sms-sbi-screenshot',
    extractedText: 'SBI ALERT: Dear Customer your SBI YONO account has been suspended today. Click http://sbi-yono-kyc-verify.top/login to update PAN card immediately.',
    sender: 'VM-SBIPNB (Spoofed)',
    confidence: 97
  },
  {
    id: 'shot-police-skype',
    title: 'Cyber Police Skype Video Call Screen',
    category: 'Digital Arrest',
    previewUrl: 'police-skype-screenshot',
    extractedText: 'MUMBAI CYBER CRIME INVESTIGATION WING\nSuspect: Arvind Kumar\nOffense: Narcotics & Money Laundering Section 420/66C\nDIGITAL ARREST NOTICE: DO NOT DISCONNECT CALL UNDER PENALTY OF IMMEDIATE POLICE DISPATCH.\nTransfer ₹80,000 security bail.',
    sender: 'DCP Cyber Branch (Fake)',
    confidence: 94
  },
  {
    id: 'shot-guj-whatsapp',
    title: 'Gujarati Torrent Power SMS',
    category: 'Electricity Fraud',
    previewUrl: 'guj-power-screenshot',
    extractedText: 'Torrent Power: તમારું કનેક્શન આજે રાત્રે 9:30 વાગ્યે કપાઈ જશે. તમારું પાછલું બિલ પેન્ડિંગ છે. તાત્કાલિક અમારા અધિકારી 9825441122 પર કૉલ કરો.',
    sender: '+91 98254 41122',
    confidence: 96
  }
];

export async function processScreenshotOCR(imageUrlOrBase64: string, presetId?: string): Promise<OCRResult> {
  // Simulate OCR processing with delay
  await new Promise((resolve) => setTimeout(resolve, 600));

  if (presetId) {
    const preset = PRESET_SCREENSHOTS.find((p) => p.id === presetId);
    if (preset) {
      const lines = preset.extractedText.split('\n');
      return {
        rawText: preset.extractedText,
        extractedLines: lines,
        boxes: lines.map((l, i) => ({
          id: `box-${i}`,
          text: l,
          confidence: preset.confidence - i * 2,
          box: { x: 5, y: 15 + i * 20, width: 90, height: 16 },
          isFlagged: /arrest|kyc|block|disconnect|કપાઈ/i.test(l)
        })),
        confidenceAvg: preset.confidence,
        detectedSender: preset.sender,
        timestamp: new Date().toLocaleTimeString()
      };
    }
  }

  // Generic fallback if user uploads custom image
  return {
    rawText: 'Dear Customer, your bank account will be blocked today due to pending verification. Click link to update KYC immediately.',
    extractedLines: [
      'Dear Customer, your bank account will be blocked today',
      'due to pending verification.',
      'Click link to update KYC immediately.'
    ],
    boxes: [
      { id: 'b-1', text: 'Dear Customer, your bank account will be blocked today', confidence: 95, box: { x: 5, y: 15, width: 90, height: 20 }, isFlagged: true },
      { id: 'b-2', text: 'due to pending verification.', confidence: 98, box: { x: 5, y: 40, width: 75, height: 18 }, isFlagged: false },
      { id: 'b-3', text: 'Click link to update KYC immediately.', confidence: 92, box: { x: 5, y: 62, width: 85, height: 20 }, isFlagged: true }
    ],
    confidenceAvg: 95,
    detectedSender: 'Unknown Sender',
    timestamp: new Date().toLocaleTimeString()
  };
}
