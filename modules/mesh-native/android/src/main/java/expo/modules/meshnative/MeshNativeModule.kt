package expo.modules.meshnative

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
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val client
    get() = Nearby.getConnectionsClient(context)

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
          "displayName" to info.endpointName,
          "authenticationDigits" to info.authenticationDigits
        )
      )
    }

    override fun onConnectionResult(endpointId: String, resolution: ConnectionResolution) {
      sendEvent(
        "onMeshEvent",
        mapOf(
          "type" to "connectionState",
          "endpointId" to endpointId,
          "state" to if (resolution.status.isSuccess) "connected" else "failed:${resolution.status.statusCode}"
        )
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

    AsyncFunction("startAdvertising") { displayName: String, serviceId: String, promise: Promise ->
      if (displayName.isBlank() || displayName.length > 64) {
        promise.reject("E_INVALID_NAME", "Display name must contain 1-64 characters", null)
        return@AsyncFunction
      }
      val options = AdvertisingOptions.Builder().setStrategy(Strategy.P2P_CLUSTER).build()
      client.startAdvertising(displayName, serviceId, connectionCallback, options)
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { error -> promise.reject("E_ADVERTISE", error.message, error) }
    }

    AsyncFunction("stopAdvertising") { promise: Promise ->
      client.stopAdvertising()
      promise.resolve(null)
    }

    AsyncFunction("startDiscovery") { serviceId: String, promise: Promise ->
      val callback = object : EndpointDiscoveryCallback() {
        override fun onEndpointFound(endpointId: String, info: DiscoveredEndpointInfo) {
          sendEvent(
            "onMeshEvent",
            mapOf("type" to "peerFound", "endpointId" to endpointId, "displayName" to info.endpointName)
          )
        }

        override fun onEndpointLost(endpointId: String) {
          sendEvent("onMeshEvent", mapOf("type" to "peerLost", "endpointId" to endpointId))
        }
      }
      val options = DiscoveryOptions.Builder().setStrategy(Strategy.P2P_CLUSTER).build()
      client.startDiscovery(serviceId, callback, options)
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { error -> promise.reject("E_DISCOVERY", error.message, error) }
    }

    AsyncFunction("stopDiscovery") { promise: Promise ->
      client.stopDiscovery()
      promise.resolve(null)
    }

    AsyncFunction("requestConnection") { endpointId: String, displayName: String, promise: Promise ->
      client.requestConnection(displayName, endpointId, connectionCallback)
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { error -> promise.reject("E_CONNECT", error.message, error) }
    }

    AsyncFunction("acceptConnection") { endpointId: String, promise: Promise ->
      client.acceptConnection(endpointId, payloadCallback)
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { error -> promise.reject("E_ACCEPT", error.message, error) }
    }

    AsyncFunction("rejectConnection") { endpointId: String, promise: Promise ->
      client.rejectConnection(endpointId)
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { error -> promise.reject("E_REJECT", error.message, error) }
    }

    AsyncFunction("disconnect") { endpointId: String, promise: Promise ->
      client.disconnectFromEndpoint(endpointId)
      promise.resolve(null)
    }

    AsyncFunction("sendText") { endpointId: String, text: String, promise: Promise ->
      val bytes = text.toByteArray(StandardCharsets.UTF_8)
      if (bytes.isEmpty() || bytes.size > 32 * 1024) {
        promise.reject("E_PAYLOAD_SIZE", "Text payload must contain 1-32768 UTF-8 bytes", null)
        return@AsyncFunction
      }
      client.sendPayload(endpointId, Payload.fromBytes(bytes))
        .addOnSuccessListener { promise.resolve(null) }
        .addOnFailureListener { error -> promise.reject("E_SEND", error.message, error) }
    }

    OnDestroy {
      client.stopAllEndpoints()
      client.stopAdvertising()
      client.stopDiscovery()
    }
  }
}
