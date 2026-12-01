package expo.modules.receiptscanner

import android.app.Activity
import android.content.IntentSender
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import kotlinx.coroutines.tasks.await

// Any code that fits in 16 bits: FragmentActivity rejects larger ones.
private const val SCAN_REQUEST_CODE = 0x5CA7

/** A line's bounding box in pixels of the upright image. */
class FrameRecord(
  @Field val left: Int,
  @Field val top: Int,
  @Field val right: Int,
  @Field val bottom: Int
) : Record

/** One recognized line. `frame` is null when ML Kit couldn't place the line. */
class TextLineRecord(
  @Field val text: String,
  @Field val frame: FrameRecord?
) : Record

class ScanInProgressException : CodedException("A scan is already in progress")

class ScannerUnavailableException(cause: Throwable) :
  CodedException("The document scanner couldn't start: ${cause.message}", cause)

class ReceiptScannerModule : Module() {
  // The scan the user is in, resolved when the scanner activity returns. Only touched on the
  // main thread: `scanDocument` runs there, and so do the Task listeners and OnActivityResult.
  private var pendingScan: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("ReceiptScanner")

    // Reads every line of text in the image at `uri` (a local file:// or content:// URI).
    // `fromFilePath` applies the EXIF rotation, so boxes are in the upright image's pixels.
    AsyncFunction("recognizeText") Coroutine { uri: String ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      val image = InputImage.fromFilePath(context, Uri.parse(uri))
      // A recognizer per call: a receipt is read once, and `use` closes it (and frees the
      // model) even when recognition fails.
      TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS).use { recognizer ->
        val text = recognizer.process(image).await()
        text.textBlocks.flatMap { block ->
          block.lines.map { line ->
            TextLineRecord(
              text = line.text,
              frame = line.boundingBox?.let { FrameRecord(it.left, it.top, it.right, it.bottom) }
            )
          }
        }
      }
    }

    // Opens Google's document scanner (camera with edge detection, crop and deskew, or import
    // from the gallery) for one page. Resolves with the cropped JPEG's URI, or null when the user
    // backs out. The scanner UI comes from Google Play services, so no camera permission is needed.
    AsyncFunction("scanDocument") { promise: Promise ->
      if (pendingScan != null) {
        promise.reject(ScanInProgressException())
        return@AsyncFunction
      }
      val activity = appContext.throwingActivity
      val options = GmsDocumentScannerOptions.Builder()
        .setGalleryImportAllowed(true)
        .setPageLimit(1)
        .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_JPEG)
        .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
        .build()
      // Set before the scanner starts, so a second tap while it's loading is refused.
      pendingScan = promise
      GmsDocumentScanning.getClient(options)
        .getStartScanIntent(activity)
        .addOnSuccessListener { intentSender ->
          try {
            activity.startIntentSenderForResult(intentSender, SCAN_REQUEST_CODE, null, 0, 0, 0)
          } catch (e: IntentSender.SendIntentException) {
            pendingScan = null
            promise.reject(ScannerUnavailableException(e))
          }
        }
        .addOnFailureListener { e ->
          // E.g. Play services missing, or a device under the scanner's 1.7 GB RAM minimum.
          pendingScan = null
          promise.reject(ScannerUnavailableException(e))
        }
    }.runOnQueue(Queues.MAIN)

    OnActivityResult { _, (requestCode, resultCode, data) ->
      if (requestCode != SCAN_REQUEST_CODE) {
        return@OnActivityResult
      }
      val promise = pendingScan ?: return@OnActivityResult
      pendingScan = null
      if (resultCode != Activity.RESULT_OK) {
        promise.resolve(null)
        return@OnActivityResult
      }
      val page = GmsDocumentScanningResult.fromActivityResultIntent(data)?.pages?.firstOrNull()
      promise.resolve(page?.imageUri?.toString())
    }
  }
}
