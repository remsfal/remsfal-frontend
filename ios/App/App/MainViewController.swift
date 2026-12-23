import UIKit
import Capacitor

/**
 * Capacitor bridge view controller of the REMSFAL app.
 * Registers plugins that live in the app itself (not in an npm package) -
 * the iOS counterpart of registerPlugin(...) in MainActivity.java (Android).
 */
class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(NativeGoogleAuthPlugin())
    }
}
