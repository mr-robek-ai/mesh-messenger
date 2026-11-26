import ExpoModulesCore

/// iOS placeholder only. Nearby Connections integration requires macOS, Xcode,
/// entitlements, Swift Package Manager, and physical cross-platform validation.
public final class MeshNativeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MeshNative")

    Function("platformStatus") {
      return "unsupported-not-implemented"
    }
  }
}
