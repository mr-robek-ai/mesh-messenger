package expo.modules.meshnative

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.AdvertisingOptions
import com.google.android.gms.nearby.connection.ConnectionInfo
import com.google.android.gms.nearby.connection.ConnectionLifecycleCallback
import com.google.android.gms.nearby.connection.ConnectionResolution
import com.google.android.gms.nearby.connection.DiscoveredEndpointInfo
import com.google.android.gms.nearby.connection.DiscoveryOptions
import com.google.android.gms.nearby.connection.EndpointDiscoveryCallback
import com.google.android.gms.nearby.connection.Payload
import com.google.android.gms.nearby.connection.PayloadCallback
import com.google.android.gms.nearby.connection.PayloadTransferUpdate
import com.google.android.gms.nearby.connection.Strategy
import com.google.android.gms.tasks.Task
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.charset.StandardCharsets

/**
 * Experimental Nearby Connections adapter for synthetic PoC traffic only.
 * Connection acceptance stays explicit so the UI can compare authentication digits.
 */
class MeshNativeModule : Module() {
  companion object {
    private const val ACCESS_LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK"
    private const val MAX_DISPLAY_NAME_CHARS = 64
    private const val MAX_ENDPOINT_ID_CHARS = 128
    private const val MAX_SERVICE_ID_CHARS = 128
    private const val MAX_BYTES_PAYLOAD = 32 * 1024
  }

  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val client
    get() = Nearby.getConnectionsClient(context)

  private fun requiredRuntimePermissions(): List<String> = buildList {
    when {
      Build.VERSION.SDK_INT >= 33 -> {
        add(Manifest.permission.BLUETOOTH_ADVERTISE)
        add(Manifest.permission.BLUETOOTH_CONNECT)
        add(Manifest.permission.BLUETOOTH_SCAN)
        add(Manifest.permission.NEARBY_WIFI_DEVICES)
        if (Build.VERSION.SDK_INT >= 37) add(ACCESS_LOCAL_NETWORK)
      }
      Build.VERSION.SDK_INT >= 31 -> {
        add(Manifest.permission.ACCESS_COARSE_LOCATION)
        add(Manifest.permission.ACCESS_FINE_LOCATION)
        add(Manifest.permission.BLUETOOTH_ADVERTISE)
        add(Manifest.permission.BLUETOOTH_CONNECT)
        add(Manifest.permission.BLUETOOTH_SCAN)
      }
      Build.VERSION.SDK_INT >= 29 -> {
        add(Manifest.permission.ACCESS_COARSE_LOCATION)
        add(Manifest.permission.ACCESS_FINE_LOCATION)
      }
      Build.VERSION.SDK_INT >= 23 -> add(Manifest.permission.ACCESS_COARSE_LOCATION)
    }
  }

  private fun permissionStatus(): Map<String, Any> {
    val required = requiredRuntimePermissions()
    val missing = required.filter {
      ContextCompat.checkSelfPermission(context, it) != PackageManager.PERMISSION_GRANTED
    }
    return mapOf(
      "granted" to missing.isEmpty(),
      "required" to required,
      "missing" to missing
    )
  }

  private fun ensurePermissions(promise: Promise): Boolean {
    val missing = permissionStatus()["missing"] as List<*>
    if (missing.isEmpty()) return true
    promise.reject(
      "E_PERMISSION",
      "Missing required Nearby permissions: ${missing.joinToString()}",
      null
    )
    return false
  }

  private fun rejectOperation(promise: Promise, code: String, error: Exception) {
    if (error is SecurityException) {
      promise.reject("E_PERMISSION", "Android denied a required Nearby permission", error)
      return
    }
    promise.reject(code, error.message ?: "Nearby operation failed", error)
  }

  private fun runNearbyTask(promise: Promise, code: String, action: () -> Task<Void>) {
    if (!ensurePermissions(promise)) return
    try {
      action()
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { error -> rejectOperation(promise, code, error) }
    } catch (error: Exception) {
      rejectOperation(promise, code, error)
    }
  }

  private fun validDisplayName(value: String): Boolean =
    value.isNotBlank() && value.length <= MAX_DISPLAY_NAME_CHARS

  private fun validServiceId(value: String): Boolean =
    value.isNotBlank() && value.length <= MAX_SERVICE_ID_CHARS

  private fun validEndpointId(value: String): Boolean =
    value.isNotBlank() && value.length <= MAX_ENDPOINT_ID_CHARS

  private val payloadCallback = object : PayloadCallback() {
    override fun onPayloadReceived(endpointId: String, payload: Payload) {
      if (payload.type != Payload.Type.BYTES) return
      val bytes = payload.asBytes() ?: return
      sendEvent(
        "onMeshEvent",
        mapOf(
          "type" to "textReceived",
          "endpointId" to endpointId,
          "text" to String(bytes, StandardCharsets.UTF_8)
        )
      )
    }

    override fun onPayloadTransferUpdate(endpointId: String, update: PayloadTransferUpdate) {
      sendEvent(
        "onTransferUpdate",
        mapOf(
          "endpointId" to endpointId,
          "payloadId" to update.payloadId.toString(),
          "status" to update.status,
          "bytesTransferred" to update.bytesTransferred,
          "totalBytes" to update.totalBytes
        )
      )
    }
  }

  private val connectionCallback = object : ConnectionLifecycleCallback() {
    override fun onConnectionInitiated(endpointId: String, info: ConnectionInfo) {
      sendEvent(
        "onMeshEvent",
        mapOf(
          "type" to "connectionInitiated",
          "endpointId" to endpointId,
          "displayName" to info.endpointName.take(MAX_DISPLAY_NAME_CHARS),
          "authenticationDigits" to info.authenticationDigits
        )
      )
    }

    override fun onConnectionResult(endpointId: String, resolution: ConnectionResolution) {
      val event = mutableMapOf<String, Any>(
        "type" to "connectionState",
        "endpointId" to endpointId
      )
      if (resolution.status.isSuccess) {
        event["state"] = "connected"
      } else {
        event["state"] = "failed"
        event["statusCode"] = resolution.status.statusCode
      }
      sendEvent(
        "onMeshEvent",
        event
      )
    }

    override fun onDisconnected(endpointId: String) {
      sendEvent(
        "onMeshEvent",
        mapOf("type" to "connectionState", "endpointId" to endpointId, "state" to "disconnected")
      )
    }
  }

  override fun definition() = ModuleDefinition {
    Name("MeshNative")
    Events("onMeshEvent", "onTransferUpdate")

    Function("platformStatus") {
      "experimental-nearby-connections"
    }

    Function("getPermissionStatus") {
      permissionStatus()
    }

    AsyncFunction("getMlsSpikeStatus") { promise: Promise ->
      promise.resolve(MlsSpikeBridge.status())
    }

    AsyncFunction("startAdvertising") { displayName: String, serviceId: String, promise: Promise ->
      if (!validDisplayName(displayName)) {
        promise.reject("E_INVALID_NAME", "Display name must contain 1-64 characters", null)
        return@AsyncFunction
      }
      if (!validServiceId(serviceId)) {
        promise.reject("E_INVALID_SERVICE", "Service ID must contain 1-128 characters", null)
        return@AsyncFunction
      }
      val options = AdvertisingOptions.Builder().setStrategy(Strategy.P2P_CLUSTER).build()
      runNearbyTask(promise, "E_ADVERTISE") {
        client.startAdvertising(displayName, serviceId, connectionCallback, options)
      }
    }

    AsyncFunction("stopAdvertising") { promise: Promise ->
      try {
        client.stopAdvertising()
        promise.resolve(null)
      } catch (error: Exception) {
        rejectOperation(promise, "E_ADVERTISE_STOP", error)
      }
    }

    AsyncFunction("startDiscovery") { serviceId: String, promise: Promise ->
      if (!validServiceId(serviceId)) {
        promise.reject("E_INVALID_SERVICE", "Service ID must contain 1-128 characters", null)
        return@AsyncFunction
      }
      val callback = object : EndpointDiscoveryCallback() {
        override fun onEndpointFound(endpointId: String, info: DiscoveredEndpointInfo) {
          sendEvent(
            "onMeshEvent",
            mapOf(
              "type" to "peerFound",
              "endpointId" to endpointId,
              "displayName" to info.endpointName.take(MAX_DISPLAY_NAME_CHARS)
            )
          )
        }

        override fun onEndpointLost(endpointId: String) {
          sendEvent("onMeshEvent", mapOf("type" to "peerLost", "endpointId" to endpointId))
        }
      }
      val options = DiscoveryOptions.Builder().setStrategy(Strategy.P2P_CLUSTER).build()
      runNearbyTask(promise, "E_DISCOVERY") {
        client.startDiscovery(serviceId, callback, options)
      }
    }

    AsyncFunction("stopDiscovery") { promise: Promise ->
      try {
        client.stopDiscovery()
        promise.resolve(null)
      } catch (error: Exception) {
        rejectOperation(promise, "E_DISCOVERY_STOP", error)
      }
    }

    AsyncFunction("stopAll") { promise: Promise ->
      try {
        client.stopAllEndpoints()
        client.stopAdvertising()
        client.stopDiscovery()
        promise.resolve(null)
      } catch (error: Exception) {
        rejectOperation(promise, "E_STOP_ALL", error)
      }
    }

    AsyncFunction("requestConnection") { endpointId: String, displayName: String, promise: Promise ->
      if (!validEndpointId(endpointId) || !validDisplayName(displayName)) {
        promise.reject("E_INVALID_CONNECTION", "Endpoint and display name are required", null)
        return@AsyncFunction
      }
      runNearbyTask(promise, "E_CONNECT") {
        client.requestConnection(displayName, endpointId, connectionCallback)
      }
    }

    AsyncFunction("acceptConnection") { endpointId: String, promise: Promise ->
      if (!validEndpointId(endpointId)) {
        promise.reject("E_INVALID_ENDPOINT", "Endpoint ID is required", null)
        return@AsyncFunction
      }
      runNearbyTask(promise, "E_ACCEPT") {
        client.acceptConnection(endpointId, payloadCallback)
      }
    }

    AsyncFunction("rejectConnection") { endpointId: String, promise: Promise ->
      if (!validEndpointId(endpointId)) {
        promise.reject("E_INVALID_ENDPOINT", "Endpoint ID is required", null)
        return@AsyncFunction
      }
      runNearbyTask(promise, "E_REJECT") {
        client.rejectConnection(endpointId)
      }
    }

    AsyncFunction("disconnect") { endpointId: String, promise: Promise ->
      if (!validEndpointId(endpointId)) {
        promise.reject("E_INVALID_ENDPOINT", "Endpoint ID is required", null)
        return@AsyncFunction
      }
      try {
        client.disconnectFromEndpoint(endpointId)
        promise.resolve(null)
      } catch (error: Exception) {
        rejectOperation(promise, "E_DISCONNECT", error)
      }
    }

    AsyncFunction("sendText") { endpointId: String, text: String, promise: Promise ->
      if (!validEndpointId(endpointId)) {
        promise.reject("E_INVALID_ENDPOINT", "Endpoint ID is required", null)
        return@AsyncFunction
      }
      val bytes = text.toByteArray(StandardCharsets.UTF_8)
      if (bytes.isEmpty() || bytes.size > MAX_BYTES_PAYLOAD) {
        promise.reject("E_PAYLOAD_SIZE", "Text payload must contain 1-32768 UTF-8 bytes", null)
        return@AsyncFunction
      }
      runNearbyTask(promise, "E_SEND") {
        client.sendPayload(endpointId, Payload.fromBytes(bytes))
      }
    }

    OnDestroy {
      client.stopAllEndpoints()
      client.stopAdvertising()
      client.stopDiscovery()
    }
  }
}
