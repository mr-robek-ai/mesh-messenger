package expo.modules.meshnative

/**
 * Diagnostic-only bridge to the isolated Rust MLS feasibility library.
 *
 * The library is injected into debug builds by the MLS workflow and is absent
 * from ordinary/release builds. Only scalar status values cross JNI.
 */
internal object MlsSpikeBridge {
  private const val LIBRARY_NAME = "mesh_mls_android_spike"
  private const val EXPECTED_ABI_VERSION = 1
  private const val STATUS_OK = 0
  private const val STATUS_PROTOCOL_ERROR = 1
  private const val STATUS_PANIC = 2

  @Volatile private var loadAttempted = false
  @Volatile private var loaded = false

  @JvmStatic private external fun nativeAbiVersion(): Int
  @JvmStatic private external fun nativeSelfTest(): Int

  @Synchronized
  private fun ensureLoaded(): Boolean {
    if (!loadAttempted) {
      loaded = try {
        System.loadLibrary(LIBRARY_NAME)
        true
      } catch (_: UnsatisfiedLinkError) {
        false
      } catch (_: SecurityException) {
        false
      }
      loadAttempted = true
    }
    return loaded
  }

  fun status(): Map<String, Any> {
    if (!ensureLoaded()) {
      return mapOf(
        "experimental" to true,
        "libraryAvailable" to false,
        "selfTest" to "not-packaged"
      )
    }

    return try {
      val abiVersion = nativeAbiVersion()
      val selfTest = when {
        abiVersion != EXPECTED_ABI_VERSION -> "abi-mismatch"
        else -> when (nativeSelfTest()) {
          STATUS_OK -> "passed"
          STATUS_PROTOCOL_ERROR -> "protocol-error"
          STATUS_PANIC -> "panic"
          else -> "native-error"
        }
      }
      mapOf(
        "experimental" to true,
        "libraryAvailable" to true,
        "abiVersion" to abiVersion,
        "selfTest" to selfTest
      )
    } catch (_: LinkageError) {
      mapOf(
        "experimental" to true,
        "libraryAvailable" to false,
        "selfTest" to "native-error"
      )
    } catch (_: RuntimeException) {
      mapOf(
        "experimental" to true,
        "libraryAvailable" to false,
        "selfTest" to "native-error"
      )
    }
  }
}
