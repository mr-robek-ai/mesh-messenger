//! Isolated MLS Android feasibility spike.
//!
//! This crate is not linked into the mobile application. Its C ABI intentionally
//! exposes only a version and a self-test status: no key, credential, plaintext,
//! serialized group state, or provider object can cross the boundary.

use std::panic::{catch_unwind, AssertUnwindSafe};
use std::ffi::c_void;

use mls_rs::{
    client_builder::MlsConfig,
    error::MlsError,
    group::ReceivedMessage,
    identity::{
        basic::{BasicCredential, BasicIdentityProvider},
        SigningIdentity,
    },
    CipherSuite, CipherSuiteProvider, Client, CryptoProvider,
};
use mls_rs_crypto_rustcrypto::RustCryptoProvider;

const CIPHER_SUITE: CipherSuite = CipherSuite::CURVE25519_AES128;
const ABI_VERSION: u32 = 1;
const STATUS_OK: i32 = 0;
const STATUS_PROTOCOL_ERROR: i32 = 1;
const STATUS_PANIC: i32 = 2;

#[derive(Debug)]
enum SpikeError {
    Mls(MlsError),
    UnexpectedMessage,
    PayloadMismatch,
}

impl From<MlsError> for SpikeError {
    fn from(value: MlsError) -> Self {
        Self::Mls(value)
    }
}

fn make_client(name: &str) -> Result<Client<impl MlsConfig>, SpikeError> {
    let crypto_provider = RustCryptoProvider::default();
    let cipher_suite = crypto_provider
        .cipher_suite_provider(CIPHER_SUITE)
        .ok_or(SpikeError::UnexpectedMessage)?;
    let (secret, public) = cipher_suite
        .signature_key_generate()
        .map_err(|_| SpikeError::UnexpectedMessage)?;
    let credential = BasicCredential::new(name.as_bytes().to_vec());
    let signing_identity = SigningIdentity::new(credential.into_credential(), public);

    Ok(Client::builder()
        .identity_provider(BasicIdentityProvider)
        .crypto_provider(crypto_provider)
        .signing_identity(signing_identity, secret, CIPHER_SUITE)
        .build())
}

fn expect_application_message(
    received: ReceivedMessage,
    expected: &[u8],
) -> Result<(), SpikeError> {
    match received {
        ReceivedMessage::ApplicationMessage(message) if message.data() == expected => Ok(()),
        ReceivedMessage::ApplicationMessage(_) => Err(SpikeError::PayloadMismatch),
        _ => Err(SpikeError::UnexpectedMessage),
    }
}

fn run_protocol_probe() -> Result<(), SpikeError> {
    let alice = make_client("alice-spike")?;
    let bob = make_client("bob-spike")?;

    let mut alice_group = alice.group_builder()?.build()?;
    let bob_key_package =
        bob.generate_key_package_message(Default::default(), Default::default(), None)?;
    let commit = alice_group
        .commit_builder()
        .add_member(bob_key_package)?
        .build()?;

    alice_group.apply_pending_commit()?;
    let (mut bob_group, _) = bob.join_group(None, &commit.welcome_messages[0], None)?;

    let first = alice_group.encrypt_application_message(b"first", Default::default())?;
    let second = alice_group.encrypt_application_message(b"second", Default::default())?;

    expect_application_message(bob_group.process_incoming_message(second)?, b"second")?;
    expect_application_message(bob_group.process_incoming_message(first)?, b"first")?;

    let bob_group_id = bob_group.group_id().to_vec();
    bob_group.write_to_storage()?;
    drop(bob_group);

    let mut restored_bob_group = bob.load_group(&bob_group_id)?;
    let after_restore =
        alice_group.encrypt_application_message(b"after-restore", Default::default())?;
    expect_application_message(
        restored_bob_group.process_incoming_message(after_restore)?,
        b"after-restore",
    )?;

    Ok(())
}

/// Returns the deliberately tiny experimental C ABI version.
#[no_mangle]
pub extern "C" fn mesh_mls_spike_abi_version() -> u32 {
    ABI_VERSION
}

/// Runs a transient MLS group probe and returns a stable status code.
///
/// This is diagnostic-only and must never be described as a security test or
/// called with user content. Panics are contained before reaching foreign code.
#[no_mangle]
pub extern "C" fn mesh_mls_spike_self_test() -> i32 {
    match catch_unwind(AssertUnwindSafe(run_protocol_probe)) {
        Ok(Ok(())) => STATUS_OK,
        Ok(Err(error)) => {
            // Read the wrapped error in native memory without logging secrets.
            if let SpikeError::Mls(inner) = error {
                drop(inner);
            }
            STATUS_PROTOCOL_ERROR
        }
        Err(_) => STATUS_PANIC,
    }
}

/// JNI alias used only by the debug Android diagnostics bridge.
#[allow(non_snake_case)]
#[no_mangle]
pub extern "system" fn Java_expo_modules_meshnative_MlsSpikeBridge_nativeAbiVersion(
    _environment: *mut c_void,
    _class: *mut c_void,
) -> i32 {
    mesh_mls_spike_abi_version() as i32
}

/// JNI alias used only by the debug Android diagnostics bridge.
#[allow(non_snake_case)]
#[no_mangle]
pub extern "system" fn Java_expo_modules_meshnative_MlsSpikeBridge_nativeSelfTest(
    _environment: *mut c_void,
    _class: *mut c_void,
) -> i32 {
    mesh_mls_spike_self_test()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn performs_group_round_trip_out_of_order_and_after_restore() {
        run_protocol_probe().expect("the isolated MLS protocol probe should complete");
    }

    #[test]
    fn exported_boundary_returns_only_stable_scalar_values() {
        assert_eq!(mesh_mls_spike_abi_version(), 1);
        assert_eq!(mesh_mls_spike_self_test(), STATUS_OK);
        assert_eq!(
            Java_expo_modules_meshnative_MlsSpikeBridge_nativeAbiVersion(
                std::ptr::null_mut(),
                std::ptr::null_mut(),
            ),
            1,
        );
        assert_eq!(
            Java_expo_modules_meshnative_MlsSpikeBridge_nativeSelfTest(
                std::ptr::null_mut(),
                std::ptr::null_mut(),
            ),
            STATUS_OK,
        );
    }
}
