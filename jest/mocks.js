/**
 * Native code that can't run under Jest.
 */

// The local ML Kit module (modules/receipt-scanner) runs on the device only; it looks up its
// native side as soon as it's imported. Tests set the functions' return values themselves.
jest.mock('@/modules/receipt-scanner', () => ({
  ReceiptScanner: { recognizeText: jest.fn(), scanDocument: jest.fn() },
}));

// The slider's JS wraps its events in native ones (`onRNCSliderValueChange`, …). Stand in a plain
// host element that carries the props as given, so tests can read `value` and fire `valueChange`
// / `slidingComplete` on it.
jest.mock('@react-native-community/slider', () => ({
  __esModule: true,
  default: (props) => require('react').createElement('Slider', props),
}));
