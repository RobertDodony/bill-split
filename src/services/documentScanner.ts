import { ReceiptScanner } from '@/modules/receipt-scanner';

/**
 * Lets the user scan a receipt with ML Kit's document scanner: the camera with edge detection,
 * cropping and deskewing, or a photo imported from the gallery. Returns the cropped image's
 * temporary URI, or `null` if the user backed out. Fails when the scanner can't start (no Google
 * Play services, or too little RAM).
 */
export const scanDocument = (): Promise<string | null> => ReceiptScanner.scanDocument();
